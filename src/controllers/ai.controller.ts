import { Request, Response, NextFunction } from "express";
import { ChatPromptTemplate } from "@langchain/core/prompts";
import { JsonOutputParser, StringOutputParser } from "@langchain/core/output_parsers";
import { InMemoryChatMessageHistory } from "@langchain/core/chat_history";
import { RunnableWithMessageHistory } from "@langchain/core/runnables";
import { HumanMessage } from "@langchain/core/messages";
import prisma from "../config/prisma.js";
import llm from "../config/ai.js";
import { AuthRequest } from "../middlewares/auth.middleware.js";
import { getCache, setCache, cache } from "../config/cache.js";

// ── Helpers ──────────────────────────────────────────────────────────────────

function extractJson(text: string): string {
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) throw new Error("No JSON object found in AI response");
  return match[0];
}

function aiContent(content: unknown): string {
  return typeof content === "string" ? content : JSON.stringify(content);
}

function handleAiError(error: unknown, res: Response, next: NextFunction) {
  if (error instanceof Error) {
    const msg = error.message;
    if (msg.includes("429") || msg.toLowerCase().includes("rate limit")) {
      return res.status(429).json({ error: "AI service is busy, please try again in a moment" });
    }
    if (
      msg.includes("401") ||
      msg.toLowerCase().includes("invalid api key") ||
      msg.toLowerCase().includes("authentication")
    ) {
      return res.status(500).json({ error: "AI service configuration error" });
    }
  }
  next(error);
}

// ── Feature 1: Natural Language Listing Search ───────────────────────────────
// POST /ai/search

const searchPrompt = ChatPromptTemplate.fromTemplate([
  "You are a search assistant for an Airbnb-like platform.",
  "Extract search filters from the user's natural language query.",
  "",
  "User query: {query}",
  "",
  "Return a JSON object with these optional fields:",
  "- location: string (city or area mentioned)",
  "- type: one of APARTMENT, HOUSE, VILLA, CABIN (if mentioned)",
  "- guests: number (max guests needed)",
  "- maxPrice: number (maximum price per night in USD)",
  "",
  "Return ONLY valid JSON. No explanation. No markdown. Example:",
  '{"location": "Miami", "type": "VILLA", "guests": 4, "maxPrice": 300}',
  "",
  "If a field is not mentioned, omit it from the JSON.",
].join("\n"));

const searchChain = searchPrompt.pipe(llm).pipe(new JsonOutputParser());

export async function naturalLanguageSearch(req: Request, res: Response, next: NextFunction) {
  try {
    const { query } = req.body as { query?: string };
    if (!query?.trim()) {
      return res.status(400).json({ error: "query is required" });
    }

    const filters = (await searchChain.invoke({ query })) as {
      location?: string;
      type?: string;
      guests?: number;
      maxPrice?: number;
    };

    const where: Record<string, unknown> = { status: "APPROVED" };
    if (filters.location) where["location"] = { contains: filters.location, mode: "insensitive" };
    if (filters.type)     where["type"]     = filters.type.toUpperCase();
    if (filters.maxPrice) where["pricePerNight"] = { lte: filters.maxPrice };
    if (filters.guests)   where["guests"]   = { gte: filters.guests };

    const listings = await prisma.listing.findMany({
      where,
      include: {
        user:          { select: { name: true, avatar: true } },
        Listingphotos: { take: 1 },
      },
      take: 10,
    });

    const results = listings.map((l) => ({
      id:            l.id,
      title:         l.title,
      location:      l.location,
      pricePerNight: l.pricePerNight,
      guests:        l.guests,
      type:          l.type,
      rating:        l.rating,
      img:           l.Listingphotos[0]?.url ?? "",
      hostName:      l.user.name,
      hostAvatar:    l.user.avatar,
    }));

    res.json({ query, extractedFilters: filters, results, count: results.length });
  } catch (error) {
    handleAiError(error, res, next);
  }
}

// ── Feature 2: Listing Description Generator ─────────────────────────────────
// POST /ai/generate-description  (auth required)

const descriptionPrompt = ChatPromptTemplate.fromTemplate([
  "You are a professional copywriter for an Airbnb-like platform.",
  "Write an engaging, warm, and descriptive listing description.",
  "",
  "Listing details:",
  "- Title: {title}",
  "- Location: {location}",
  "- Type: {type}",
  "- Max guests: {guests}",
  "- Amenities: {amenities}",
  "- Price per night: ${price} USD",
  "",
  "Write a 3-paragraph description:",
  "1. Opening hook — what makes this place special",
  "2. The space — describe the property and its features",
  "3. The location — what guests can do nearby",
  "",
  "Keep it between 150-200 words. Be specific and inviting. Do not use generic phrases like 'perfect getaway'.",
].join("\n"));

const descriptionChain = descriptionPrompt.pipe(llm).pipe(new StringOutputParser());

export async function generateListingDescription(req: Request, res: Response, next: NextFunction) {
  try {
    const { title, location, type, guests, amenities, price } = req.body as {
      title?: string;
      location?: string;
      type?: string;
      guests?: number;
      amenities?: string | string[];
      price?: number;
    };

    if (!title || !location || !type || !guests || !amenities || !price) {
      return res.status(400).json({
        error: "title, location, type, guests, amenities, and price are required",
      });
    }

    const description = await descriptionChain.invoke({
      title,
      location,
      type,
      guests,
      amenities: Array.isArray(amenities) ? amenities.join(", ") : amenities,
      price,
    });

    res.json({ description });
  } catch (error) {
    handleAiError(error, res, next);
  }
}

// ── Feature 3: Airbnb Chatbot with Memory ────────────────────────────────────
// POST /ai/chat

const sessionHistories = new Map<string, InMemoryChatMessageHistory>();

function getSessionHistory(sessionId: string): InMemoryChatMessageHistory {
  if (!sessionHistories.has(sessionId)) {
    sessionHistories.set(sessionId, new InMemoryChatMessageHistory());
  }
  return sessionHistories.get(sessionId)!;
}

const chatPrompt = ChatPromptTemplate.fromMessages([
  [
    "system",
    [
      "You are a helpful assistant for a short-term rental platform (similar to Airbnb).",
      "You help users navigate the platform, understand features, and get answers about listings and bookings.",
      "",
      "=== PLATFORM FEATURES ===",
      "Guest features: browse and search listings (by location, type, price, guests), book properties,",
      "cancel bookings, write reviews after stays, save listings to wishlists, message hosts,",
      "view booking history, and upgrade to become a host.",
      "",
      "Host features: create listings (submitted for admin review before going live), edit/delete listings,",
      "manage listing availability and blocked dates, set minimum/maximum stay, enable instant booking,",
      "view and manage bookings (confirm or cancel), view earnings dashboard, track performance metrics",
      "(occupancy rate, response rate, average rating, superhost tier), write reviews for guests.",
      "",
      "Listing approval workflow: new listings start as PENDING and must be approved by a moderator/admin.",
      "Once approved they become AVAILABLE (APPROVED status). Listings can also be REJECTED with a reason.",
      "Hosts can withdraw pending submissions or dismiss rejected listings from their dashboard.",
      "",
      "Becoming a host: any guest can click 'Become a Host' to instantly upgrade their account.",
      "After upgrading they are redirected to the host dashboard where they can create their first listing.",
      "",
      "Listing types: APARTMENT, HOUSE, VILLA, CABIN.",
      "Property categories: beach, mountain, city, countryside.",
      "",
      "AI features on this platform:",
      "- Natural language search (describe what you want in plain English)",
      "- AI listing description generator (for hosts creating listings)",
      "- Personalized recommendations based on booking history",
      "- AI review summaries for listings with 3+ reviews",
      "- This chat assistant (you!)",
      "",
      "=== USER CONTEXT ===",
      "User role: {roleContext}",
      "",
      "=== LISTINGS CONTEXT ===",
      "{listingsContext}",
      "",
      "=== INSTRUCTIONS ===",
      "Be friendly, concise, and helpful. Tailor your response to the user's role.",
      "If asked about a specific listing, refer to the listing context above.",
      "If you don't know something, say so honestly rather than guessing.",
      "For booking or payment questions, be accurate — never invent prices or availability.",
    ].join("\n"),
  ],
  ["placeholder", "{chat_history}"],
  ["human", "{input}"],
]);

const chatChain = chatPrompt.pipe(llm).pipe(new StringOutputParser());

const chainWithHistory = new RunnableWithMessageHistory({
  runnable: chatChain,
  getMessageHistory: getSessionHistory,
  inputMessagesKey: "input",
  historyMessagesKey: "chat_history",
});

export async function chat(req: Request, res: Response, next: NextFunction) {
  try {
    const { message, sessionId, listingId, role } = req.body as {
      message?: string;
      sessionId?: string;
      listingId?: string;
      role?: "guest" | "host" | "unknown";
    };

    if (!message?.trim()) return res.status(400).json({ error: "message is required" });
    if (!sessionId?.trim()) return res.status(400).json({ error: "sessionId is required" });

    // Role context injected into system prompt
    const roleContext =
      role === "host"
        ? "HOST — they manage listings and bookings. Focus on host dashboard features, listing management, bookings, and earnings."
        : role === "guest"
        ? "GUEST — they browse and book properties. Focus on search, bookings, reviews, and wishlists. Mention the 'Become a Host' option if relevant."
        : "UNKNOWN (not logged in or unrecognised). Suggest logging in for full access. Focus on browsing and searching listings.";

    // Fetch specific listing details when user is on a listing page
    let listingsContext: string;
    if (listingId) {
      const listing = await prisma.listing.findUnique({
        where: { id: listingId },
        include: {
          user:          { select: { name: true } },
          Listingphotos: { take: 1 },
        },
      });
      if (listing) {
        listingsContext = [
          "The user is currently viewing this specific listing:",
          `- Title: ${listing.title}`,
          `- Location: ${listing.location}`,
          `- Type: ${listing.type}`,
          `- Price: $${listing.pricePerNight}/night`,
          `- Max guests: ${listing.guests}`,
          `- Rating: ${listing.rating ?? "No rating yet"}`,
          `- Amenities: ${listing.amenities.join(", ")}`,
          `- Host: ${listing.user.name}`,
          listing.description ? `- Description: ${listing.description}` : null,
          listing.houseRules?.length ? `- House rules: ${listing.houseRules.join("; ")}` : null,
          listing.instantBook ? "- Instant book: Yes (book without waiting for host approval)" : "- Instant book: No (host must confirm the booking)",
          listing.checkInMethod ? `- Check-in method: ${listing.checkInMethod}` : null,
          listing.checkInInstructions ? `- Check-in instructions: ${listing.checkInInstructions}` : null,
          listing.minStay > 1 ? `- Minimum stay: ${listing.minStay} nights` : null,
          listing.maxStay ? `- Maximum stay: ${listing.maxStay} nights` : null,
        ].filter(Boolean).join("\n");
      } else {
        listingsContext = "The requested listing was not found.";
      }
    } else {
      const listings = await prisma.listing.findMany({
        where:  { status: "APPROVED" },
        take:   6,
        select: {
          title:         true,
          location:      true,
          pricePerNight: true,
          type:          true,
          guests:        true,
          amenities:     true,
          rating:        true,
        },
        orderBy: { rating: "desc" },
      });
      listingsContext = listings.length
        ? "Sample of currently available listings:\n" + listings
            .map(
              (l) =>
                `- ${l.title} in ${l.location}: $${l.pricePerNight}/night, ${l.type}, ` +
                `up to ${l.guests} guests, rating: ${l.rating ?? "unrated"}, amenities: ${l.amenities.join(", ")}`,
            )
            .join("\n")
        : "No listings are currently available.";
    }

    const reply = await chainWithHistory.invoke(
      { input: message, listingsContext, roleContext },
      { configurable: { sessionId } },
    );

    res.json({ reply, sessionId });
  } catch (error) {
    handleAiError(error, res, next);
  }
}

// ── Feature 4: AI Booking Recommendation ─────────────────────────────────────
// POST /ai/recommend  (auth required)

export async function getRecommendations(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const userId = req.userId!;

    const bookings = await prisma.booking.findMany({
      where: { userId },
      take: 5,
      orderBy: { createdAt: "desc" },
      include: {
        listing: {
          select: {
            id: true,
            title: true,
            location: true,
            type: true,
            pricePerNight: true,
            guests: true,
          },
        },
      },
    });

    if (bookings.length === 0) {
      return res.status(400).json({
        error: "No booking history found. Make some bookings first to get recommendations.",
      });
    }

    const historySummary = bookings
      .map(
        (b, i) =>
          `${i + 1}. "${b.listing.title}" in ${b.listing.location} — ` +
          `${b.listing.type}, $${b.listing.pricePerNight}/night, ${b.guests} guests booked`,
      )
      .join("\n");

    const prompt = `Based on this user's booking history, analyze their preferences and suggest search filters for new listings.

Booking history:
${historySummary}

Return ONLY a JSON object in this exact format (use null for fields you cannot determine):
{
  "preferences": "string describing what the user likes",
  "searchFilters": {
    "location": "string or null",
    "type": "one of APARTMENT, HOUSE, VILLA, CABIN or null",
    "maxPrice": number or null,
    "guests": number or null
  },
  "reason": "short string explaining the recommendation"
}`;

    const aiResponse = await llm.invoke([new HumanMessage(prompt)]);

    let result: {
      preferences: string;
      searchFilters: {
        location: string | null;
        type: string | null;
        maxPrice: number | null;
        guests: number | null;
      };
      reason: string;
    };

    try {
      result = JSON.parse(extractJson(aiContent(aiResponse.content)));
    } catch {
      return res.status(500).json({ error: "AI service returned an unexpected response" });
    }

    const bookedIds = bookings.map((b) => b.listingId);
    const { location, type, maxPrice, guests } = result.searchFilters;

    const where: Record<string, unknown> = { id: { notIn: bookedIds }, status: "APPROVED" };
    if (location) where["location"] = { contains: location, mode: "insensitive" };
    if (type)     where["type"]     = type.toUpperCase();
    if (maxPrice) where["pricePerNight"] = { lte: maxPrice };
    if (guests)   where["guests"]   = { gte: guests };

    const rawRecs = await prisma.listing.findMany({
      where,
      take: 10,
      include: {
        user:          { select: { name: true } },
        Listingphotos: { take: 1 },
      },
      orderBy: { rating: "desc" },
    });

    const recommendations = rawRecs.map((l) => ({
      id:            l.id,
      title:         l.title,
      location:      l.location,
      pricePerNight: l.pricePerNight,
      guests:        l.guests,
      type:          l.type,
      rating:        l.rating,
      img:           l.Listingphotos[0]?.url ?? "",
      hostName:      l.user.name,
    }));

    res.json({
      preferences:   result.preferences,
      reason:        result.reason,
      searchFilters: result.searchFilters,
      recommendations,
    });
  } catch (error) {
    handleAiError(error, res, next);
  }
}

// ── Feature 5: Review Summarizer ─────────────────────────────────────────────
// GET /ai/listings/:id/review-summary

const REVIEW_SUMMARY_TTL = 600;

export function aiReviewSummaryCacheKey(listingId: string) {
  return `ai:review-summary:${listingId}`;
}

export async function getReviewSummary(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = req.params as { id: string };

    const cacheKey = aiReviewSummaryCacheKey(id);
    const cached = getCache<object>(cacheKey);
    if (cached) return res.json(cached);

    const listing = await prisma.listing.findUnique({ where: { id } });
    if (!listing) return res.status(404).json({ error: "Listing not found" });

    const reviews = await prisma.review.findMany({
      where: { listingId: id },
      include: { user: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
    });

    if (reviews.length < 3) {
      return res.status(400).json({
        error: "Not enough reviews to generate a summary (minimum 3 required)",
      });
    }

    const averageRating =
      Math.round((reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length) * 10) / 10;
    const totalReviews = reviews.length;

    const reviewsText = reviews
      .map((r, i) => `${i + 1}. ${r.user.name} (${r.rating}/5): ${r.comment}`)
      .join("\n");

    const prompt = `Analyze these guest reviews for a property listing and return a structured JSON summary.

Reviews:
${reviewsText}

Return ONLY a JSON object in this exact format:
{
  "summary": "2-3 sentence overall summary of the guest experience",
  "positives": ["thing guests praised 1", "thing guests praised 2", "thing guests praised 3"],
  "negatives": ["complaint 1"]
}

If there are no complaints, return an empty array for negatives.
Return only the JSON object, no explanation.`;

    const aiResponse = await llm.invoke([new HumanMessage(prompt)]);

    let aiResult: { summary: string; positives: string[]; negatives: string[] };
    try {
      aiResult = JSON.parse(extractJson(aiContent(aiResponse.content)));
    } catch {
      return res.status(500).json({ error: "AI service returned an unexpected response" });
    }

    const response = {
      summary:       aiResult.summary,
      positives:     aiResult.positives ?? [],
      negatives:     aiResult.negatives ?? [],
      averageRating,
      totalReviews,
    };

    setCache(cacheKey, response, REVIEW_SUMMARY_TTL);
    res.json(response);
  } catch (error) {
    handleAiError(error, res, next);
  }
}

export { cache as aiCache };
