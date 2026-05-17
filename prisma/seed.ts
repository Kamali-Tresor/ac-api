import "dotenv/config";
import { PrismaClient } from "../generated/prisma/client.js";
import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";
import bcrypt from "bcrypt";

const pool = new pg.Pool({ connectionString: process.env["DATABASE_URL"] as string });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

function d(days: number): Date {
  const dt = new Date();
  dt.setDate(dt.getDate() + days);
  return dt;
}

function p(seed: string): string {
  return `https://picsum.photos/seed/${seed}/800/600`;
}

async function main() {
  console.log("🌱 Seeding database…\n");

  // ── Clear in full reverse-dependency order ────────────────────────────────
  await prisma.message.deleteMany();
  await prisma.conversation.deleteMany();
  await prisma.guestReview.deleteMany();
  await prisma.review.deleteMany();
  await prisma.damageClaim.deleteMany();
  await prisma.booking.deleteMany();
  await prisma.wishlist.deleteMany();
  await prisma.listingPhoto.deleteMany();
  await prisma.listing.deleteMany();
  await prisma.notificationPreference.deleteMany();
  await prisma.auditLog.deleteMany();
  await prisma.report.deleteMany();
  await prisma.profile.deleteMany();
  await prisma.user.deleteMany();
  console.log("  ✓ Database cleared\n");

  const pw = await bcrypt.hash("password", 10);

  // ══════════════════════════════════════════════════════════════════════════
  // ADMIN
  // ══════════════════════════════════════════════════════════════════════════
  await prisma.user.create({
    data: {
      name: "Admin User", email: "admin@example.com", username: "admin",
      password: pw, phone: "+1-555-000-0000", role: "ADMIN",
      avatar: "https://i.pravatar.cc/150?img=68",
      profile: { create: { bio: "Platform administrator", country: "United States" } },
    },
  });

  // ══════════════════════════════════════════════════════════════════════════
  // HOSTS (10)
  // ══════════════════════════════════════════════════════════════════════════
  const sofia = await prisma.user.create({
    data: {
      name: "Sofia Papadopoulos", email: "sofia@example.com", username: "sofia_host",
      password: pw, phone: "+30-694-000-0001", role: "HOST", superhost: true,
      bio: "Greek island specialist — 8 years hosting across the Cyclades",
      avatar: "https://i.pravatar.cc/150?img=47",
      profile: { create: { bio: "Beautiful homes across the Greek islands.", website: "https://sofia-greece.example.com", country: "Greece" } },
      notificationPreference: { create: {} },
    },
  });
  const james = await prisma.user.create({
    data: {
      name: "James Mitchell", email: "james@example.com", username: "james_host",
      password: pw, phone: "+44-7700-000002", role: "HOST", superhost: true,
      bio: "British homes curator — Glencoe to Covent Garden",
      avatar: "https://i.pravatar.cc/150?img=11",
      profile: { create: { bio: "Best of British architecture for travellers.", country: "United Kingdom" } },
      notificationPreference: { create: {} },
    },
  });
  const yuki = await prisma.user.create({
    data: {
      name: "Yuki Tanaka", email: "yuki@example.com", username: "yuki_host",
      password: pw, phone: "+81-90-0000-0003", role: "HOST", superhost: true,
      bio: "Authentic Japanese experience host based in Kyoto",
      avatar: "https://i.pravatar.cc/150?img=48",
      profile: { create: { bio: "Sharing the beauty of Japan with the world.", website: "https://yuki-japan.example.com", country: "Japan" } },
      notificationPreference: { create: {} },
    },
  });
  const carlos = await prisma.user.create({
    data: {
      name: "Carlos Mendoza", email: "carlos@example.com", username: "carlos_host",
      password: pw, phone: "+51-9-0000-0004", role: "HOST",
      bio: "South American hospitality from Cusco to Buenos Aires",
      avatar: "https://i.pravatar.cc/150?img=12",
      profile: { create: { bio: "Explore the wonders of South America.", country: "Peru" } },
      notificationPreference: { create: {} },
    },
  });
  const amara = await prisma.user.create({
    data: {
      name: "Amara Diallo", email: "amara@example.com", username: "amara_host",
      password: pw, phone: "+27-82-000-0005", role: "HOST", superhost: true,
      bio: "African luxury lodge and urban home host across three countries",
      avatar: "https://i.pravatar.cc/150?img=49",
      profile: { create: { bio: "Africa's finest homes for every kind of traveller.", country: "South Africa" } },
      notificationPreference: { create: {} },
    },
  });
  const emma = await prisma.user.create({
    data: {
      name: "Emma Larsson", email: "emma@example.com", username: "emma_host",
      password: pw, phone: "+46-70-000-0006", role: "HOST",
      bio: "Scandinavian minimalist design homes",
      avatar: "https://i.pravatar.cc/150?img=44",
      profile: { create: { bio: "Clean Nordic design meets cosy cabin living.", country: "Sweden" } },
      notificationPreference: { create: {} },
    },
  });
  const raj = await prisma.user.create({
    data: {
      name: "Raj Patel", email: "raj@example.com", username: "raj_host",
      password: pw, phone: "+91-98-0000-0007", role: "HOST", superhost: true,
      bio: "Royal Indian haveli and Goa beach house host",
      avatar: "https://i.pravatar.cc/150?img=13",
      profile: { create: { bio: "Experience India's rich culture through its finest homes.", country: "India" } },
      notificationPreference: { create: {} },
    },
  });
  const isabella = await prisma.user.create({
    data: {
      name: "Isabella Ferrari", email: "isabella@example.com", username: "isabella_host",
      password: pw, phone: "+39-335-000-0008", role: "HOST",
      bio: "Italian villa, farmhouse and city apartment specialist",
      avatar: "https://i.pravatar.cc/150?img=50",
      profile: { create: { bio: "La dolce vita awaits in my Italian properties.", country: "Italy" } },
      notificationPreference: { create: {} },
    },
  });
  const liam = await prisma.user.create({
    data: {
      name: "Liam O'Brien", email: "liam@example.com", username: "liam_host",
      password: pw, phone: "+353-87-000-0009", role: "HOST",
      bio: "Irish countryside cottages and Dublin city homes",
      avatar: "https://i.pravatar.cc/150?img=14",
      profile: { create: { bio: "Céad míle fáilte — a hundred thousand welcomes.", country: "Ireland" } },
      notificationPreference: { create: {} },
    },
  });
  const mei = await prisma.user.create({
    data: {
      name: "Mei Chen", email: "mei@example.com", username: "mei_host",
      password: pw, phone: "+86-138-0000-0010", role: "HOST", superhost: true,
      bio: "Asia-Pacific homes from Shanghai to Bali and Chiang Mai",
      avatar: "https://i.pravatar.cc/150?img=51",
      profile: { create: { bio: "Curated Asian stays with authentic local charm.", country: "China" } },
      notificationPreference: { create: {} },
    },
  });
  console.log("  ✓ Created 10 hosts");

  // ══════════════════════════════════════════════════════════════════════════
  // LISTINGS helper
  // ══════════════════════════════════════════════════════════════════════════
  async function mkListing(hostId: string, data: {
    title: string; description: string; location: string;
    pricePerNight: number; guests: number; type: string;
    amenities: string[]; houseRules: string[]; rating: number;
    instantBook: boolean; minStay: number;
    photos: [string, string, string];
  }) {
    const listing = await prisma.listing.create({
      data: {
        title: data.title, description: data.description, location: data.location,
        pricePerNight: data.pricePerNight, guests: data.guests, type: data.type,
        amenities: data.amenities, houseRules: data.houseRules, rating: data.rating,
        instantBook: data.instantBook, minStay: data.minStay, userId: hostId,
      },
    });
    const slug = listing.id.slice(0, 8);
    for (let i = 0; i < data.photos.length; i++) {
      await prisma.listingPhoto.create({
        data: { url: data.photos[i], publicId: `seed/${slug}/${i}`, listingId: listing.id },
      });
    }
    return listing;
  }

  // ══════════════════════════════════════════════════════════════════════════
  // LISTINGS — 3 per host, 3 photos each (30 total)
  // ══════════════════════════════════════════════════════════════════════════

  // ── Sofia — Greece ────────────────────────────────────────────────────────
  const lSantorini = await mkListing(sofia.id, {
    title: "Santorini Caldera View Cave Suite",
    description: "Perched above the caldera in Oia, this cave suite offers the most iconic view in Greece. Whitewashed walls, a private plunge pool, and sunsets that will leave you speechless. Breakfast delivered to your terrace every morning.",
    location: "Oia, Santorini, Greece",
    pricePerNight: 480, guests: 2, type: "VILLA", rating: 4.98,
    instantBook: false, minStay: 3,
    amenities: ["WiFi", "Private plunge pool", "Breakfast included", "Air conditioning", "Concierge", "Sea view", "Terrace"],
    houseRules: ["No smoking", "No parties", "Check-in after 15:00", "Check-out before 11:00"],
    photos: [p("santorini-1"), p("santorini-2"), p("santorini-3")],
  });
  const lMykonos = await mkListing(sofia.id, {
    title: "Mykonos Windmill Cycladic Villa",
    description: "Iconic villa steps from the famous Mykonos windmills. Private pool, rooftop terrace with panoramic Aegean views, and five beautifully appointed rooms. Walk to the best beach clubs on the island.",
    location: "Mykonos Town, Mykonos, Greece",
    pricePerNight: 620, guests: 6, type: "VILLA", rating: 4.94,
    instantBook: false, minStay: 4,
    amenities: ["WiFi", "Private pool", "BBQ grill", "Air conditioning", "Rooftop terrace", "Sea view", "Free parking"],
    houseRules: ["No smoking indoors", "No parties", "Quiet hours after 23:00"],
    photos: [p("mykonos-1"), p("mykonos-2"), p("mykonos-3")],
  });
  const lAthens = await mkListing(sofia.id, {
    title: "Athens Acropolis View Apartment",
    description: "Elegant apartment in Monastiraki with a rooftop terrace gazing straight at the Acropolis. The perfect base for ancient ruins, vibrant nightlife, and world-class Greek cuisine.",
    location: "Monastiraki, Athens, Greece",
    pricePerNight: 220, guests: 3, type: "APARTMENT", rating: 4.87,
    instantBook: true, minStay: 2,
    amenities: ["WiFi", "Kitchen", "Air conditioning", "Rooftop terrace", "Acropolis view", "Washer"],
    houseRules: ["No smoking", "No pets", "Check-in 14:00–20:00"],
    photos: [p("athens-1"), p("athens-2"), p("athens-3")],
  });

  // ── James — UK ────────────────────────────────────────────────────────────
  const lHighlands = await mkListing(james.id, {
    title: "Scottish Highlands Stone Cottage",
    description: "Remote 19th-century stone cottage surrounded by heather moorland and dramatic peaks. A roaring log fire, a copper bathtub, and zero light pollution for stargazing. Deer come to the door at dawn.",
    location: "Glencoe, Scottish Highlands, Scotland",
    pricePerNight: 310, guests: 4, type: "CABIN", rating: 4.96,
    instantBook: false, minStay: 3,
    amenities: ["WiFi", "Log fireplace", "Hot tub", "Kitchen", "Free parking", "Pet friendly"],
    houseRules: ["Pets allowed with prior notice", "No smoking", "No stag/hen parties"],
    photos: [p("highlands-1"), p("highlands-2"), p("highlands-3")],
  });
  const lLondon = await mkListing(james.id, {
    title: "London Covent Garden Georgian Flat",
    description: "Beautifully restored Georgian flat in the heart of Covent Garden. Original cornicing and sash windows with a sleek modern interior. Theatre, restaurants, and the Tube all within two minutes walk.",
    location: "Covent Garden, London, England",
    pricePerNight: 390, guests: 4, type: "APARTMENT", rating: 4.89,
    instantBook: true, minStay: 2,
    amenities: ["WiFi", "Kitchen", "Washer", "Air conditioning", "Workspace", "Smart TV"],
    houseRules: ["No smoking", "No parties", "Check-out by 11:00"],
    photos: [p("london-1"), p("london-2"), p("london-3")],
  });
  const lEdinburgh = await mkListing(james.id, {
    title: "Edinburgh Royal Mile Townhouse",
    description: "Magnificent Georgian townhouse on the Royal Mile with views of Edinburgh Castle. Lovingly restored period features, a turret reading room, and a walled garden. Perfect for Festival season.",
    location: "Royal Mile, Edinburgh, Scotland",
    pricePerNight: 450, guests: 8, type: "HOUSE", rating: 4.92,
    instantBook: false, minStay: 3,
    amenities: ["WiFi", "Kitchen", "Washer", "Fireplace", "Walled garden", "Free parking"],
    houseRules: ["No smoking", "No events", "Quiet hours 22:00–08:00"],
    photos: [p("edinburgh-1"), p("edinburgh-2"), p("edinburgh-3")],
  });

  // ── Yuki — Japan ──────────────────────────────────────────────────────────
  const lTokyo = await mkListing(yuki.id, {
    title: "Tokyo Shinjuku Designer Studio",
    description: "Ultra-modern micro studio in Shinjuku by a local architect. Smart home controls, a hinoki-wood soaking tub, and floor-to-ceiling city views. Five minutes walk from the world's busiest station.",
    location: "Shinjuku, Tokyo, Japan",
    pricePerNight: 195, guests: 2, type: "APARTMENT", rating: 4.93,
    instantBook: true, minStay: 1,
    amenities: ["WiFi", "Air conditioning", "Soaking tub", "Workspace", "City view", "Smart home"],
    houseRules: ["No smoking", "No shoes indoors", "Quiet hours after 22:00"],
    photos: [p("tokyo-1"), p("tokyo-2"), p("tokyo-3")],
  });
  const lKyoto = await mkListing(yuki.id, {
    title: "Kyoto Higashiyama Machiya",
    description: "Restored 100-year-old wooden townhouse in the preserved Higashiyama district. Traditional engawa veranda, a meditation garden, and tatami rooms with futon bedding. Wake to temple bells.",
    location: "Higashiyama, Kyoto, Japan",
    pricePerNight: 340, guests: 4, type: "HOUSE", rating: 4.99,
    instantBook: false, minStay: 2,
    amenities: ["WiFi", "Japanese garden", "Tatami rooms", "Kitchen", "Bicycle rental", "Tea ceremony"],
    houseRules: ["No shoes indoors", "No smoking", "No loud music", "Air futons daily"],
    photos: [p("kyoto-1"), p("kyoto-2"), p("kyoto-3")],
  });
  const lHakone = await mkListing(yuki.id, {
    title: "Hakone Mountain Onsen Ryokan Suite",
    description: "Private suite in a traditional ryokan with an outdoor onsen overlooking Mt Fuji. Multi-course kaiseki dinner and breakfast included. Total serenity only reachable by mountain train.",
    location: "Hakone, Kanagawa, Japan",
    pricePerNight: 520, guests: 2, type: "CABIN", rating: 4.97,
    instantBook: false, minStay: 2,
    amenities: ["WiFi", "Private onsen", "Kaiseki meals included", "Yukata robes", "Mt Fuji view", "Garden"],
    houseRules: ["No tattoos in shared onsen", "No smoking", "Dinner served at 18:00 sharp"],
    photos: [p("hakone-1"), p("hakone-2"), p("hakone-3")],
  });

  // ── Carlos — South America ────────────────────────────────────────────────
  const lCusco = await mkListing(carlos.id, {
    title: "Cusco Colonial Mansion",
    description: "Grand 16th-century colonial mansion in the historic centre of Cusco. Stone archways, an Andean courtyard fountain, and antique furnishings. The perfect base for Machu Picchu expeditions.",
    location: "Plaza de Armas, Cusco, Peru",
    pricePerNight: 275, guests: 6, type: "HOUSE", rating: 4.88,
    instantBook: true, minStay: 2,
    amenities: ["WiFi", "Kitchen", "Courtyard", "Fireplace", "Airport transfer", "Tour desk"],
    houseRules: ["No smoking", "No parties", "Altitude medication available on request"],
    photos: [p("cusco-1"), p("cusco-2"), p("cusco-3")],
  });
  const lBuenosAires = await mkListing(carlos.id, {
    title: "Buenos Aires Palermo Soho Loft",
    description: "Industrial-chic loft in Buenos Aires' hippest neighbourhood. Exposed brick, 4m ceilings, and a rooftop terrace with BBQ. Surrounded by the best steak restaurants and wine bars in South America.",
    location: "Palermo Soho, Buenos Aires, Argentina",
    pricePerNight: 185, guests: 3, type: "APARTMENT", rating: 4.82,
    instantBook: true, minStay: 2,
    amenities: ["WiFi", "Kitchen", "Washer", "Rooftop BBQ", "Air conditioning", "Workspace"],
    houseRules: ["No smoking indoors", "Guests must recycle", "Quiet after midnight"],
    photos: [p("buenosaires-1"), p("buenosaires-2"), p("buenosaires-3")],
  });
  const lRio = await mkListing(carlos.id, {
    title: "Rio Ipanema Penthouse with Pool",
    description: "Sun-drenched penthouse above Ipanema beach with a private pool and 270-degree views of the ocean, Dois Irmãos peaks, and city. Watch the sun dip behind the mountains while listening to the waves.",
    location: "Ipanema, Rio de Janeiro, Brazil",
    pricePerNight: 540, guests: 5, type: "APARTMENT", rating: 4.91,
    instantBook: false, minStay: 3,
    amenities: ["WiFi", "Private pool", "Air conditioning", "Beach access", "BBQ grill", "Concierge"],
    houseRules: ["No smoking", "No shoes on terrace", "Pool hours 08:00–22:00"],
    photos: [p("rio-1"), p("rio-2"), p("rio-3")],
  });

  // ── Amara — Africa ────────────────────────────────────────────────────────
  const lCapeTown = await mkListing(amara.id, {
    title: "Cape Town Clifton Infinity Villa",
    description: "Dramatic contemporary villa above Clifton's fourth beach. An infinity pool merging with the Atlantic, a Stellenbosch wine cellar, and a private funicular to the beach.",
    location: "Clifton, Cape Town, South Africa",
    pricePerNight: 890, guests: 8, type: "VILLA", rating: 4.97,
    instantBook: false, minStay: 4,
    amenities: ["WiFi", "Infinity pool", "Wine cellar", "Private beach access", "Concierge", "Chef on request"],
    houseRules: ["No smoking indoors", "Children supervised at pool", "No glass at pool edge"],
    photos: [p("capetown-1"), p("capetown-2"), p("capetown-3")],
  });
  const lMarrakech = await mkListing(amara.id, {
    title: "Marrakech Medina Riad",
    description: "Exquisite 18th-century riad behind an unmarked door in the ancient medina. Three courtyards, hand-painted zellij tiles, a rooftop plunge pool, and a private hammam. Breakfast of Moroccan pastries served daily.",
    location: "Medina, Marrakech, Morocco",
    pricePerNight: 320, guests: 6, type: "HOUSE", rating: 4.95,
    instantBook: false, minStay: 2,
    amenities: ["WiFi", "Plunge pool", "Hammam", "Breakfast included", "Rooftop terrace", "Courtyard"],
    houseRules: ["Respect local dress codes outside", "No alcohol in common areas", "No smoking"],
    photos: [p("marrakech-1"), p("marrakech-2"), p("marrakech-3")],
  });
  const lNairobi = await mkListing(amara.id, {
    title: "Nairobi Karen Colonial Farmstead",
    description: "Romantic colonial farmstead in Karen. Sprawling verandas, a fireplace, and direct Ngong Hills views. Horses in the paddock, resident peacocks, and Nairobi National Park 20 minutes away.",
    location: "Karen, Nairobi, Kenya",
    pricePerNight: 380, guests: 5, type: "HOUSE", rating: 4.90,
    instantBook: true, minStay: 2,
    amenities: ["WiFi", "Fireplace", "Garden", "Horse riding", "Kitchen", "Free parking"],
    houseRules: ["No smoking indoors", "Horses supervised only", "Quiet after 22:00"],
    photos: [p("nairobi-1"), p("nairobi-2"), p("nairobi-3")],
  });

  // ── Emma — Scandinavia ────────────────────────────────────────────────────
  const lStockholm = await mkListing(emma.id, {
    title: "Stockholm Gamla Stan Medieval Studio",
    description: "Charming studio in a medieval building in Stockholm's old town. Original 17th-century timber beams, a wood-burning stove, and a picture window over a cobblestone alley.",
    location: "Gamla Stan, Stockholm, Sweden",
    pricePerNight: 230, guests: 2, type: "APARTMENT", rating: 4.86,
    instantBook: true, minStay: 2,
    amenities: ["WiFi", "Kitchen", "Wood-burning stove", "Workspace", "Smart TV"],
    houseRules: ["No smoking", "No pets", "Quiet hours after 22:00"],
    photos: [p("stockholm-1"), p("stockholm-2"), p("stockholm-3")],
  });
  const lFjord = await mkListing(emma.id, {
    title: "Norwegian Nærøyfjord Glass Cabin",
    description: "Architect-designed glass cabin suspended over a UNESCO World Heritage fjord. An entire glass wall frames the fjord. Kayaks and a private rowing boat are included.",
    location: "Nærøyfjord, Vestland, Norway",
    pricePerNight: 560, guests: 4, type: "CABIN", rating: 4.99,
    instantBook: false, minStay: 3,
    amenities: ["WiFi", "Kayaks included", "Rowing boat", "Fireplace", "Hot tub", "Fjord view"],
    houseRules: ["No smoking", "Life jackets mandatory on water", "No loud music outdoors"],
    photos: [p("fjord-1"), p("fjord-2"), p("fjord-3")],
  });
  const lCopenhagen = await mkListing(emma.id, {
    title: "Copenhagen Nørreport Design Apartment",
    description: "Museum-quality Danish design flat curated with Arne Jacobsen and Hans Wegner originals. Overlooks the Copenhagen lakes. Cycling distance to Tivoli, the Little Mermaid, and Noma.",
    location: "Nørreport, Copenhagen, Denmark",
    pricePerNight: 295, guests: 3, type: "APARTMENT", rating: 4.88,
    instantBook: true, minStay: 2,
    amenities: ["WiFi", "Kitchen", "Designer furniture", "Bicycles included", "Workspace", "Lake view"],
    houseRules: ["No shoes on designer furniture", "No smoking", "Bikes locked when not in use"],
    photos: [p("copenhagen-1"), p("copenhagen-2"), p("copenhagen-3")],
  });

  // ── Raj — India ───────────────────────────────────────────────────────────
  const lJaipur = await mkListing(raj.id, {
    title: "Jaipur Pink City Royal Haveli",
    description: "Suite inside a working 200-year-old haveli. Frescoed walls, Amber Fort rooftop views, and a courtyard rose-water fountain. Included: royal Rajasthani dinner cooked on open wood fire.",
    location: "Old City, Jaipur, Rajasthan, India",
    pricePerNight: 260, guests: 4, type: "VILLA", rating: 4.96,
    instantBook: false, minStay: 2,
    amenities: ["WiFi", "Air conditioning", "Dinner included", "Rooftop terrace", "Courtyard", "Airport pickup"],
    houseRules: ["Remove shoes at entrance", "No smoking", "Dress modestly in shared areas"],
    photos: [p("jaipur-1"), p("jaipur-2"), p("jaipur-3")],
  });
  const lGoa = await mkListing(raj.id, {
    title: "Goa Anjuna Bougainvillea Beach House",
    description: "Portuguese-era colonial bungalow 200m from Anjuna beach. Private pool under a 300-year-old banyan tree, and a chef who cooks fresh catch from the morning market.",
    location: "Anjuna, North Goa, India",
    pricePerNight: 310, guests: 6, type: "HOUSE", rating: 4.91,
    instantBook: true, minStay: 3,
    amenities: ["WiFi", "Private pool", "Chef included", "Beach access", "Garden", "Air conditioning"],
    houseRules: ["No smoking indoors", "Pool hours 07:00–22:00", "Quiet after midnight"],
    photos: [p("goa-1"), p("goa-2"), p("goa-3")],
  });
  const lUdaipur = await mkListing(raj.id, {
    title: "Udaipur Lake Palace View Apartment",
    description: "Romantic apartment in a heritage building directly facing the floating Lake Palace. Watch the palace glow gold at sunset from your private terrace. A boat whisks you to lakeside restaurants on request.",
    location: "Gangaur Ghat, Udaipur, Rajasthan, India",
    pricePerNight: 195, guests: 2, type: "APARTMENT", rating: 4.94,
    instantBook: true, minStay: 2,
    amenities: ["WiFi", "Air conditioning", "Lake view", "Private terrace", "Boat access", "Breakfast"],
    houseRules: ["No smoking", "No loud music after sunset", "Remove shoes at entrance"],
    photos: [p("udaipur-1"), p("udaipur-2"), p("udaipur-3")],
  });

  // ── Isabella — Italy ──────────────────────────────────────────────────────
  const lAmalfi = await mkListing(isabella.id, {
    title: "Positano Clifftop Terrace Villa",
    description: "Dazzling villa carved into the Positano cliffside. Cascading lemon terraces, an infinity pool toward the Tyrrhenian Sea, and a private boat for island day-trips.",
    location: "Positano, Amalfi Coast, Italy",
    pricePerNight: 760, guests: 6, type: "VILLA", rating: 4.98,
    instantBook: false, minStay: 4,
    amenities: ["WiFi", "Infinity pool", "Private boat", "Air conditioning", "Chef on request", "Sea view"],
    houseRules: ["No smoking indoors", "Pool shoes on steps", "No glass at pool edge"],
    photos: [p("amalfi-1"), p("amalfi-2"), p("amalfi-3")],
  });
  const lFlorence = await mkListing(isabella.id, {
    title: "Florence Oltrarno Artisan Studio",
    description: "Studio above a working leather workshop in the artisan quarter of Oltrarno. Terracotta floors, iron balcony with geraniums, and a morning market outside your window. Ten minutes walk from the Uffizi.",
    location: "Oltrarno, Florence, Italy",
    pricePerNight: 210, guests: 2, type: "APARTMENT", rating: 4.84,
    instantBook: true, minStay: 2,
    amenities: ["WiFi", "Kitchen", "Air conditioning", "Balcony", "Washer", "Workspace"],
    houseRules: ["No smoking", "No pets", "Market noise begins at 07:00"],
    photos: [p("florence-1"), p("florence-2"), p("florence-3")],
  });
  const lTuscany = await mkListing(isabella.id, {
    title: "Chianti Vineyard Stone Farmhouse",
    description: "Stone farmhouse in the Chianti hills surrounded by 12 hectares of Sangiovese vines. Wine tastings from the estate cellar, outdoor pizza oven, and a pool overlooking rolling vine rows.",
    location: "Greve in Chianti, Tuscany, Italy",
    pricePerNight: 490, guests: 8, type: "HOUSE", rating: 4.93,
    instantBook: false, minStay: 3,
    amenities: ["WiFi", "Pool", "Wine tasting", "Pizza oven", "Kitchen", "Free parking", "Pet friendly"],
    houseRules: ["Pets welcome with notice", "No smoking indoors", "Respect the vineyard"],
    photos: [p("tuscany-1"), p("tuscany-2"), p("tuscany-3")],
  });

  // ── Liam — Ireland ────────────────────────────────────────────────────────
  const lConnemara = await mkListing(liam.id, {
    title: "Connemara Lakeside Whitewashed Cottage",
    description: "19th-century whitewashed cottage on the shore of Lough Corrib. A turf fire, a currach boat for lake fishing, and views of the Twelve Bens mountains from every window.",
    location: "Oughterard, Connemara, Ireland",
    pricePerNight: 220, guests: 4, type: "CABIN", rating: 4.92,
    instantBook: true, minStay: 2,
    amenities: ["WiFi", "Turf fireplace", "Rowing boat", "Kitchen", "Garden", "Pet friendly"],
    houseRules: ["Pets allowed", "No smoking indoors", "Life jackets provided"],
    photos: [p("connemara-1"), p("connemara-2"), p("connemara-3")],
  });
  const lDublin = await mkListing(liam.id, {
    title: "Dublin Merrion Square Georgian Townhouse",
    description: "Magnificent red-brick Georgian townhouse on Merrion Square. High ceilings, a grand staircase, original fireplaces, and a walled garden. Oscar Wilde's childhood home is across the street.",
    location: "Merrion Square, Dublin, Ireland",
    pricePerNight: 480, guests: 8, type: "HOUSE", rating: 4.90,
    instantBook: false, minStay: 2,
    amenities: ["WiFi", "Kitchen", "Washer", "Fireplace", "Walled garden", "Free parking"],
    houseRules: ["No smoking", "No hen/stag parties", "Quiet after 23:00"],
    photos: [p("dublin-1"), p("dublin-2"), p("dublin-3")],
  });
  const lCliffs = await mkListing(liam.id, {
    title: "Cliffs of Moher Atlantic Retreat",
    description: "Dramatic clifftop farmhouse three minutes walk from the Cliffs of Moher. Floor-to-ceiling glazing frames an uninterrupted Atlantic horizon from 214 metres above the waves.",
    location: "Liscannor, County Clare, Ireland",
    pricePerNight: 345, guests: 5, type: "HOUSE", rating: 4.96,
    instantBook: false, minStay: 2,
    amenities: ["WiFi", "Kitchen", "Fireplace", "Ocean view", "Free parking", "Garden"],
    houseRules: ["No smoking", "Stay clear of cliff edge", "No open fires outside"],
    photos: [p("cliffs-1"), p("cliffs-2"), p("cliffs-3")],
  });

  // ── Mei — Asia ────────────────────────────────────────────────────────────
  const lShanghai = await mkListing(mei.id, {
    title: "Shanghai Bund Skyline Penthouse",
    description: "Jaw-dropping penthouse on the Bund with unobstructed views of Pudong's neon skyline. Designed by a Pritzker Prize-winning architect. The entire east wall is glass. Watch the light show from your private terrace.",
    location: "The Bund, Shanghai, China",
    pricePerNight: 650, guests: 4, type: "APARTMENT", rating: 4.95,
    instantBook: false, minStay: 2,
    amenities: ["WiFi", "Air conditioning", "Bund view", "Rooftop terrace", "Concierge", "Smart home"],
    houseRules: ["No smoking", "No parties", "Terrace access until 23:00 only"],
    photos: [p("shanghai-1"), p("shanghai-2"), p("shanghai-3")],
  });
  const lBali = await mkListing(mei.id, {
    title: "Ubud Jungle Rice Terrace Villa",
    description: "Intimate villa hidden in the Ubud jungle canopy. Open-sided pavilion over a koi pond, infinity pool edging the rice terrace, and a traditional Balinese healer visits every Tuesday.",
    location: "Ubud, Bali, Indonesia",
    pricePerNight: 420, guests: 4, type: "VILLA", rating: 4.98,
    instantBook: false, minStay: 3,
    amenities: ["WiFi", "Infinity pool", "Rice terrace view", "Daily breakfast", "Yoga deck", "Healer visits"],
    houseRules: ["Respect Balinese ceremonies", "No smoking on yoga deck", "Quiet after 22:00"],
    photos: [p("bali-1"), p("bali-2"), p("bali-3")],
  });
  const lChiangMai = await mkListing(mei.id, {
    title: "Chiang Mai Old City Lanna Teak House",
    description: "Traditional Lanna teak house within the ancient moated city walls. Carved wooden screens, a sala pavilion over a lotus pond, and Doi Suthep mountain rooftop views. Cooking class included on arrival.",
    location: "Old City, Chiang Mai, Thailand",
    pricePerNight: 240, guests: 4, type: "HOUSE", rating: 4.91,
    instantBook: true, minStay: 2,
    amenities: ["WiFi", "Cooking class included", "Lotus pond", "Kitchen", "Mountain view", "Bicycle rental"],
    houseRules: ["Remove shoes at entrance", "No smoking", "Respect local Buddhist customs"],
    photos: [p("chiangmai-1"), p("chiangmai-2"), p("chiangmai-3")],
  });

  console.log("  ✓ Created 30 listings with 3 photos each");

  // ══════════════════════════════════════════════════════════════════════════
  // GUESTS (30)
  // ══════════════════════════════════════════════════════════════════════════
  const guestDefs = [
    { name: "Alex Turner",       email: "alex@example.com",      username: "alex_t",      phone: "+1-555-1001",   bio: "Surf photographer chasing waves worldwide",                    img: 15 },
    { name: "Sarah Connor",      email: "sarah@example.com",     username: "sarah_c",     phone: "+1-555-1002",   bio: "Digital nomad working from coffee shops and villas",           img: 16 },
    { name: "Mike Johnson",      email: "mike@example.com",      username: "mike_j",      phone: "+1-555-1003",   bio: "History teacher on sabbatical exploring ancient cities",       img: 17 },
    { name: "Priya Sharma",      email: "priya@example.com",     username: "priya_s",     phone: "+91-98-1004",   bio: "Food blogger documenting culinary traditions across Asia",    img: 52 },
    { name: "Tom Bradley",       email: "tom@example.com",       username: "tom_b",       phone: "+44-7700-1005", bio: "Retired architect obsessed with vernacular buildings",         img: 18 },
    { name: "Lisa Anderson",     email: "lisa@example.com",      username: "lisa_a",      phone: "+1-555-1006",   bio: "Travel nurse exploring a new country each assignment",        img: 53 },
    { name: "David Kim",         email: "david@example.com",     username: "david_k",     phone: "+82-10-1007",   bio: "Jazz musician touring festivals across Europe",               img: 19 },
    { name: "Emma Wilson",       email: "emmaw@example.com",     username: "emma_w",      phone: "+44-7700-1008", bio: "Marine biologist with a love for island destinations",        img: 54 },
    { name: "Ryan Garcia",       email: "ryan@example.com",      username: "ryan_g",      phone: "+1-555-1009",   bio: "Startup founder living out of a suitcase",                   img: 20 },
    { name: "Julia Martinez",    email: "julia@example.com",     username: "julia_m",     phone: "+34-60-1010",   bio: "Flamenco dancer touring and holidaying between shows",        img: 55 },
    { name: "Noah Thompson",     email: "noah@example.com",      username: "noah_t",      phone: "+1-555-1011",   bio: "Wildlife conservationist on African research visits",         img: 21 },
    { name: "Olivia Davis",      email: "olivia@example.com",    username: "olivia_d",    phone: "+1-555-1012",   bio: "Interior designer drawing inspiration from global homes",    img: 56 },
    { name: "Ethan Brown",       email: "ethan@example.com",     username: "ethan_b",     phone: "+1-555-1013",   bio: "Landscape photographer specialising in golden-hour light",   img: 22 },
    { name: "Ava Miller",        email: "ava@example.com",       username: "ava_m",       phone: "+1-555-1014",   bio: "Literature professor on a year-long sabbatical",             img: 57 },
    { name: "Liam Walsh",        email: "liamw@example.com",     username: "liam_w",      phone: "+353-87-1015",  bio: "Whiskey sommelier discovering distilleries worldwide",        img: 23 },
    { name: "Mia Moore",         email: "mia@example.com",       username: "mia_m",       phone: "+1-555-1016",   bio: "Yoga instructor leading international retreats",             img: 58 },
    { name: "Lucas Taylor",      email: "lucas@example.com",     username: "lucas_t",     phone: "+1-555-1017",   bio: "Podcast host recording episodes in extraordinary locations", img: 24 },
    { name: "Isabella Young",    email: "isabellav@example.com", username: "isabella_y",  phone: "+39-335-1018",  bio: "Fashion buyer sourcing from artisan markets worldwide",       img: 59 },
    { name: "Mason White",       email: "mason@example.com",     username: "mason_w",     phone: "+1-555-1019",   bio: "Extreme sports athlete scouting new destinations",           img: 25 },
    { name: "Sophia Harris",     email: "sophia@example.com",    username: "sophia_h",    phone: "+1-555-1020",   bio: "Botanical artist painting flora in foreign habitats",        img: 60 },
    { name: "James Martin",      email: "jamesm@example.com",    username: "james_m",     phone: "+44-7700-1021", bio: "Antiquarian bookseller on international buying trips",        img: 26 },
    { name: "Amelia Garcia",     email: "amelia@example.com",    username: "amelia_g",    phone: "+1-555-1022",   bio: "Documentary filmmaker embedded in local communities",        img: 61 },
    { name: "Elijah Robinson",   email: "elijah@example.com",    username: "elijah_r",    phone: "+1-555-1023",   bio: "Ultramarathon runner training on extreme mountain terrain",  img: 27 },
    { name: "Charlotte Lewis",   email: "charlotte@example.com", username: "charlotte_l", phone: "+44-7700-1024", bio: "Pastry chef staging in Michelin-starred restaurants",        img: 62 },
    { name: "Benjamin Lee",      email: "ben@example.com",       username: "ben_l",       phone: "+1-555-1025",   bio: "Geologist studying volcanic formations around the globe",    img: 28 },
    { name: "Harper Walker",     email: "harper@example.com",    username: "harper_w",    phone: "+1-555-1026",   bio: "Children's author researching settings for new books",       img: 63 },
    { name: "Logan Hall",        email: "logan@example.com",     username: "logan_h",     phone: "+1-555-1027",   bio: "Craft beer importer sampling local breweries",               img: 29 },
    { name: "Evelyn Allen",      email: "evelyn@example.com",    username: "evelyn_a",    phone: "+1-555-1028",   bio: "Classical pianist performing and holidaying across Europe",  img: 64 },
    { name: "Alexander Young",   email: "alexander@example.com", username: "alex_young",  phone: "+1-555-1029",   bio: "Architectural historian visiting UNESCO heritage sites",      img: 30 },
    { name: "Abigail Hernandez", email: "abigail@example.com",   username: "abigail_h",   phone: "+1-555-1030",   bio: "Textile researcher studying traditional weaving cultures",   img: 65 },
  ];

  const guests: Awaited<ReturnType<typeof prisma.user.create>>[] = [];
  for (const g of guestDefs) {
    const user = await prisma.user.create({
      data: {
        name: g.name, email: g.email, username: g.username,
        password: pw, phone: g.phone, role: "GUEST", bio: g.bio,
        avatar: `https://i.pravatar.cc/150?img=${g.img}`,
        notificationPreference: { create: {} },
      },
    });
    guests.push(user);
  }
  console.log(`  ✓ Created ${guests.length} guests`);

  // ══════════════════════════════════════════════════════════════════════════
  // BOOKINGS
  // gi = guest index, offset = days from today for check-in, nights = length
  // ══════════════════════════════════════════════════════════════════════════
  type BDef = { gi: number; listing: typeof lSantorini; offset: number; nights: number; status: string; gc: number };
  const bookingDefs: BDef[] = [
    // Alex(0) — 2 past confirmed + 1 upcoming confirmed
    { gi: 0,  listing: lSantorini,   offset: -90,  nights: 7,  status: "confirmed", gc: 2 },
    { gi: 0,  listing: lKyoto,       offset: -40,  nights: 5,  status: "confirmed", gc: 1 },
    { gi: 0,  listing: lFjord,       offset: 20,   nights: 4,  status: "confirmed", gc: 2 },
    // Sarah(1) — 2 pending
    { gi: 1,  listing: lBali,        offset: 15,   nights: 7,  status: "pending",   gc: 1 },
    { gi: 1,  listing: lTokyo,       offset: 60,   nights: 3,  status: "pending",   gc: 1 },
    // Mike(2) — 3 past confirmed (power traveller)
    { gi: 2,  listing: lAthens,      offset: -120, nights: 6,  status: "confirmed", gc: 3 },
    { gi: 2,  listing: lCusco,       offset: -80,  nights: 7,  status: "confirmed", gc: 2 },
    { gi: 2,  listing: lFlorence,    offset: -30,  nights: 5,  status: "confirmed", gc: 2 },
    // Priya(3) — 1 past confirmed + 1 pending
    { gi: 3,  listing: lJaipur,      offset: -50,  nights: 5,  status: "confirmed", gc: 2 },
    { gi: 3,  listing: lMarrakech,   offset: 30,   nights: 4,  status: "pending",   gc: 2 },
    // Tom(4) — 2 pending (planning phase)
    { gi: 4,  listing: lHighlands,   offset: 45,   nights: 7,  status: "pending",   gc: 4 },
    { gi: 4,  listing: lEdinburgh,   offset: 90,   nights: 5,  status: "pending",   gc: 4 },
    // Lisa(5) — 1 past confirmed + 1 upcoming confirmed
    { gi: 5,  listing: lGoa,         offset: -60,  nights: 7,  status: "confirmed", gc: 1 },
    { gi: 5,  listing: lChiangMai,   offset: 10,   nights: 5,  status: "confirmed", gc: 1 },
    // David(6) — 2 past confirmed
    { gi: 6,  listing: lStockholm,   offset: -100, nights: 5,  status: "confirmed", gc: 1 },
    { gi: 6,  listing: lCopenhagen,  offset: -55,  nights: 4,  status: "confirmed", gc: 1 },
    // Emma Wilson(7) — 1 past confirmed
    { gi: 7,  listing: lBali,        offset: -70,  nights: 6,  status: "confirmed", gc: 2 },
    // Ryan(8) — 3 pending
    { gi: 8,  listing: lShanghai,    offset: 25,   nights: 5,  status: "pending",   gc: 2 },
    { gi: 8,  listing: lRio,         offset: 50,   nights: 7,  status: "pending",   gc: 2 },
    { gi: 8,  listing: lCapeTown,    offset: 80,   nights: 7,  status: "pending",   gc: 3 },
    // Julia(9) — 1 past confirmed + 1 upcoming confirmed
    { gi: 9,  listing: lMykonos,     offset: -45,  nights: 6,  status: "confirmed", gc: 2 },
    { gi: 9,  listing: lAmalfi,      offset: 35,   nights: 5,  status: "confirmed", gc: 2 },
    // Noah(10) — 1 past confirmed
    { gi: 10, listing: lNairobi,     offset: -55,  nights: 7,  status: "confirmed", gc: 2 },
    // Olivia(11) — 2 past confirmed + 1 upcoming confirmed
    { gi: 11, listing: lTuscany,     offset: -90,  nights: 7,  status: "confirmed", gc: 4 },
    { gi: 11, listing: lFlorence,    offset: -35,  nights: 4,  status: "confirmed", gc: 2 },
    { gi: 11, listing: lAmalfi,      offset: 40,   nights: 5,  status: "confirmed", gc: 3 },
    // Ethan(12) — 1 pending
    { gi: 12, listing: lHakone,      offset: 55,   nights: 3,  status: "pending",   gc: 2 },
    // Ava(13) — 3 past confirmed (most prolific reviewer)
    { gi: 13, listing: lKyoto,       offset: -150, nights: 7,  status: "confirmed", gc: 1 },
    { gi: 13, listing: lMarrakech,   offset: -100, nights: 6,  status: "confirmed", gc: 2 },
    { gi: 13, listing: lTuscany,     offset: -50,  nights: 7,  status: "confirmed", gc: 3 },
    // Liam Walsh(14) — 2 past confirmed
    { gi: 14, listing: lEdinburgh,   offset: -80,  nights: 5,  status: "confirmed", gc: 2 },
    { gi: 14, listing: lDublin,      offset: -30,  nights: 4,  status: "confirmed", gc: 2 },
    // Mia(15) — 1 past confirmed + 1 upcoming confirmed
    { gi: 15, listing: lBali,        offset: -45,  nights: 5,  status: "confirmed", gc: 1 },
    { gi: 15, listing: lUdaipur,     offset: 15,   nights: 4,  status: "confirmed", gc: 2 },
    // Lucas(16) — 2 past confirmed
    { gi: 16, listing: lRio,         offset: -110, nights: 6,  status: "confirmed", gc: 1 },
    { gi: 16, listing: lBuenosAires, offset: -60,  nights: 5,  status: "confirmed", gc: 1 },
    // Isabella Young(17) — 1 past confirmed
    { gi: 17, listing: lFlorence,    offset: -40,  nights: 5,  status: "confirmed", gc: 1 },
    // Mason(18) — 3 pending
    { gi: 18, listing: lHighlands,   offset: 20,   nights: 7,  status: "pending",   gc: 2 },
    { gi: 18, listing: lHakone,      offset: 50,   nights: 4,  status: "pending",   gc: 1 },
    { gi: 18, listing: lConnemara,   offset: 70,   nights: 5,  status: "pending",   gc: 3 },
    // Sophia(19) — 2 past confirmed
    { gi: 19, listing: lSantorini,   offset: -75,  nights: 6,  status: "confirmed", gc: 2 },
    { gi: 19, listing: lNairobi,     offset: -25,  nights: 5,  status: "confirmed", gc: 1 },
    // James Martin(20) — 1 past confirmed
    { gi: 20, listing: lLondon,      offset: -60,  nights: 5,  status: "confirmed", gc: 1 },
    // Amelia(21) — 2 past confirmed (damage claim on first)
    { gi: 21, listing: lMykonos,     offset: -90,  nights: 7,  status: "confirmed", gc: 4 },
    { gi: 21, listing: lGoa,         offset: -40,  nights: 6,  status: "confirmed", gc: 3 },
    // Elijah(22) — 1 past confirmed
    { gi: 22, listing: lHighlands,   offset: -50,  nights: 5,  status: "confirmed", gc: 1 },
    // Charlotte(23) — 3 past confirmed (chef staging)
    { gi: 23, listing: lAmalfi,      offset: -120, nights: 7,  status: "confirmed", gc: 2 },
    { gi: 23, listing: lFlorence,    offset: -70,  nights: 4,  status: "confirmed", gc: 1 },
    { gi: 23, listing: lTuscany,     offset: -20,  nights: 6,  status: "confirmed", gc: 4 },
    // Benjamin(24) — 1 pending
    { gi: 24, listing: lHakone,      offset: 30,   nights: 3,  status: "pending",   gc: 2 },
    // Harper(25) — 2 past confirmed
    { gi: 25, listing: lConnemara,   offset: -95,  nights: 5,  status: "confirmed", gc: 2 },
    { gi: 25, listing: lCliffs,      offset: -45,  nights: 4,  status: "confirmed", gc: 3 },
    // Logan(26) — 1 past confirmed
    { gi: 26, listing: lEdinburgh,   offset: -55,  nights: 4,  status: "confirmed", gc: 1 },
    // Evelyn(27) — 2 past confirmed
    { gi: 27, listing: lStockholm,   offset: -80,  nights: 5,  status: "confirmed", gc: 1 },
    { gi: 27, listing: lCopenhagen,  offset: -35,  nights: 4,  status: "confirmed", gc: 1 },
    // Alexander(28) — 2 past confirmed + 1 upcoming confirmed
    { gi: 28, listing: lAthens,      offset: -100, nights: 5,  status: "confirmed", gc: 1 },
    { gi: 28, listing: lCusco,       offset: -50,  nights: 7,  status: "confirmed", gc: 2 },
    { gi: 28, listing: lKyoto,       offset: 25,   nights: 5,  status: "confirmed", gc: 1 },
    // Abigail(29) — 1 past confirmed + 1 pending
    { gi: 29, listing: lJaipur,      offset: -30,  nights: 5,  status: "confirmed", gc: 2 },
    { gi: 29, listing: lChiangMai,   offset: 40,   nights: 6,  status: "pending",   gc: 2 },
  ];

  type CreatedBooking = {
    booking: { id: string; userId: string; listingId: string; total: number };
    isPast: boolean; gi: number; listing: typeof lSantorini; hostId: string;
  };

  const listingHostMap = new Map<string, string>([
    [lSantorini.id, sofia.id], [lMykonos.id, sofia.id],    [lAthens.id, sofia.id],
    [lHighlands.id, james.id], [lLondon.id, james.id],     [lEdinburgh.id, james.id],
    [lTokyo.id, yuki.id],      [lKyoto.id, yuki.id],       [lHakone.id, yuki.id],
    [lCusco.id, carlos.id],    [lBuenosAires.id, carlos.id],[lRio.id, carlos.id],
    [lCapeTown.id, amara.id],  [lMarrakech.id, amara.id],  [lNairobi.id, amara.id],
    [lStockholm.id, emma.id],  [lFjord.id, emma.id],       [lCopenhagen.id, emma.id],
    [lJaipur.id, raj.id],      [lGoa.id, raj.id],          [lUdaipur.id, raj.id],
    [lAmalfi.id, isabella.id], [lFlorence.id, isabella.id],[lTuscany.id, isabella.id],
    [lConnemara.id, liam.id],  [lDublin.id, liam.id],      [lCliffs.id, liam.id],
    [lShanghai.id, mei.id],    [lBali.id, mei.id],         [lChiangMai.id, mei.id],
  ]);

  const createdBookings: CreatedBooking[] = [];
  for (const def of bookingDefs) {
    const checkIn  = d(def.offset);
    const checkOut = d(def.offset + def.nights);
    const isPast   = checkOut < new Date();
    const booking  = await prisma.booking.create({
      data: {
        userId: guests[def.gi].id, listingId: def.listing.id,
        checkIn, checkOut, guests: def.gc,
        total: def.nights * def.listing.pricePerNight,
        status: def.status,
      },
    });
    createdBookings.push({ booking, isPast, gi: def.gi, listing: def.listing, hostId: listingHostMap.get(def.listing.id)! });
  }
  console.log(`  ✓ Created ${createdBookings.length} bookings`);

  // ══════════════════════════════════════════════════════════════════════════
  // LISTING REVIEWS (past confirmed bookings only)
  // ══════════════════════════════════════════════════════════════════════════
  const reviewTexts = [
    "Absolutely phenomenal. Every detail was perfect — the views, the cleanliness, the thoughtful touches. Stands apart from anything I've stayed in.",
    "One of the best travel experiences of my life. The host anticipated everything we could need. Returning next year without question.",
    "Stunning property, incredible location. Check-in instructions were crystal clear and the place was immaculate on arrival.",
    "A genuinely special place. Felt like home from the first minute. The photos don't do it justice — even more beautiful in person.",
    "Exceeded every expectation. Local tips from the host led us to hidden gems we'd never have found alone. Book it, you won't regret it.",
    "Magical. Woke up to views I'd only ever seen in magazines. Maintained to hotel standards but with the warmth of a family home.",
    "Perfect in every way. Location, amenities, host responsiveness — all faultless. Already recommended it to six friends.",
    "This is what travel is supposed to feel like. Completely immersive, beautifully appointed, the host was a wonderful presence throughout.",
    "Worth every penny. The unique character of this property is irreplaceable. You cannot get this experience in a hotel.",
    "From arrival to departure, a seamless, luxurious experience. The kind of place that makes you want to cancel your flight home.",
    "Gorgeous property with impeccable attention to detail. The neighbourhood felt authentic and safe. Would return in a heartbeat.",
    "Exactly as described, actually better. Honest listing, responsive host, beautiful space. Five stars doesn't feel like enough.",
  ];

  const pastConfirmed = createdBookings.filter(b => b.isPast);
  for (let i = 0; i < pastConfirmed.length; i++) {
    const { booking, gi, listing } = pastConfirmed[i];
    const rating = i % 5 === 0 ? 4 : 5;
    await prisma.review.create({
      data: {
        rating,
        comment: reviewTexts[i % reviewTexts.length],
        ratingCleanliness:   rating === 5 ? 5 : 4,
        ratingAccuracy:      5,
        ratingCommunication: 5,
        ratingLocation:      rating === 5 ? 5 : 4,
        ratingCheckIn:       5,
        ratingValue:         rating === 5 ? 5 : 4,
        userId:    guests[gi].id,
        listingId: listing.id,
      },
    });
  }
  console.log(`  ✓ Created ${pastConfirmed.length} listing reviews`);

  // ══════════════════════════════════════════════════════════════════════════
  // GUEST REVIEWS (hosts reviewing guests — ~2/3 of past bookings)
  // ══════════════════════════════════════════════════════════════════════════
  const grTexts = [
    "Wonderful guest — left the property spotless and communicated proactively throughout.",
    "A pleasure to host. Respectful of house rules, very tidy, and left a kind note on departure.",
    "Outstanding guest. Checked in and out seamlessly. Would welcome back without hesitation.",
    "Exceptionally considerate. Treated the home as if it were their own. Five stars.",
    "Lovely guest — no issues whatsoever. Left the space even cleaner than they found it.",
    "Great communicator who flagged a minor maintenance issue promptly. Exactly the guest every host hopes for.",
  ];

  let grIdx = 0;
  for (const { booking, gi, listing, isPast, hostId } of createdBookings) {
    if (!isPast) continue;
    if (grIdx % 3 === 2) { grIdx++; continue; } // skip every 3rd — gives variety
    await prisma.guestReview.create({
      data: {
        bookingId: booking.id, hostId, guestId: guests[gi].id,
        overallRating: 5, cleanliness: 5, communication: 5,
        respect: 5, houseRules: 5, recommend: true,
        comment: grTexts[grIdx % grTexts.length],
      },
    });
    grIdx++;
  }
  console.log("  ✓ Created guest reviews");

  // ══════════════════════════════════════════════════════════════════════════
  // WISHLISTS
  // ══════════════════════════════════════════════════════════════════════════
  const wishlistDefs: { gi: number; listing: typeof lSantorini }[] = [
    { gi: 0,  listing: lBali },      { gi: 0,  listing: lChiangMai },
    { gi: 1,  listing: lKyoto },     { gi: 1,  listing: lHakone },    { gi: 1, listing: lSantorini },
    { gi: 3,  listing: lUdaipur },   { gi: 3,  listing: lBali },
    { gi: 7,  listing: lJaipur },    { gi: 7,  listing: lGoa },
    { gi: 10, listing: lCapeTown },  { gi: 10, listing: lMarrakech },
    { gi: 12, listing: lKyoto },     { gi: 12, listing: lBali },      { gi: 12, listing: lFjord },
    { gi: 14, listing: lConnemara }, { gi: 14, listing: lCliffs },
    { gi: 17, listing: lAmalfi },    { gi: 17, listing: lTuscany },
    { gi: 19, listing: lRio },       { gi: 19, listing: lBuenosAires },
    { gi: 20, listing: lEdinburgh }, { gi: 20, listing: lHighlands },
    { gi: 22, listing: lFjord },     { gi: 22, listing: lStockholm },
    { gi: 24, listing: lBali },      { gi: 24, listing: lChiangMai },
    { gi: 26, listing: lDublin },    { gi: 26, listing: lCliffs },
    { gi: 29, listing: lMarrakech }, { gi: 29, listing: lNairobi },
  ];
  for (const { gi, listing } of wishlistDefs) {
    await prisma.wishlist.create({
      data: { userId: guests[gi].id, listingId: listing.id },
    });
  }
  console.log(`  ✓ Created ${wishlistDefs.length} wishlist entries`);

  // ══════════════════════════════════════════════════════════════════════════
  // CONVERSATIONS + MESSAGES
  // ══════════════════════════════════════════════════════════════════════════
  type ConvoDef = { gi: number; hostUser: typeof sofia; listing: typeof lSantorini; messages: { fromGuest: boolean; body: string }[] };
  const convoDefs: ConvoDef[] = [
    {
      gi: 1, hostUser: mei, listing: lBali,
      messages: [
        { fromGuest: true,  body: "Hi! I'm very interested in booking your Bali villa for two weeks in March. Is it available from the 15th?" },
        { fromGuest: false, body: "Hello Sarah! Yes, the villa is available from the 15th. It would be perfect for a two-week stay — the rice terraces are breathtaking in March." },
        { fromGuest: true,  body: "That sounds incredible. Do you offer any discount for longer stays?" },
        { fromGuest: false, body: "For stays over 10 nights I offer 10% off the nightly rate. I can apply that to your booking if you'd like to go ahead." },
        { fromGuest: true,  body: "Perfect, I'll book it now. Really looking forward to this!" },
      ],
    },
    {
      gi: 4, hostUser: james, listing: lHighlands,
      messages: [
        { fromGuest: true,  body: "Good morning! I'm a retired architect and the cottage looks extraordinary. Is the copper bathtub original to the building?" },
        { fromGuest: false, body: "Good morning Tom! The copper tub is indeed original — restored by a local craftsman. The whole cottage dates to 1847. Would love to host you." },
        { fromGuest: true,  body: "Remarkable. One question — we'd be bringing our two border collies. I see pets are allowed. Is there a fenced area for them?" },
        { fromGuest: false, body: "Absolutely — there's half an acre of enclosed garden and the cottage is right on the moorland trail. Your dogs will be in heaven." },
      ],
    },
    {
      gi: 8, hostUser: mei, listing: lShanghai,
      messages: [
        { fromGuest: true,  body: "Hey! I'm a startup founder and need somewhere with fast WiFi and a proper workspace for remote calls. Does the penthouse have a dedicated desk?" },
        { fromGuest: false, body: "Hi Ryan! Yes — there's a full home office setup with a standing desk, ultrawide monitor, and gigabit fibre. The Bund view actually makes calls memorable." },
        { fromGuest: true,  body: "Ha, sold. Does it have a printer and is the concierge available for courier pickups?" },
        { fromGuest: false, body: "Yes to both. The concierge handles couriers 24/7 and there's a laser printer and scanner in the office." },
      ],
    },
    {
      gi: 12, hostUser: yuki, listing: lHakone,
      messages: [
        { fromGuest: true,  body: "Hello! I'm a landscape photographer — would there be any issue with setting up a tripod on the balcony for dawn shots of Mt Fuji?" },
        { fromGuest: false, body: "Hello Ethan! Not at all — many photographers stay specifically for that. The balcony faces the mountain and at dawn in clear conditions the view is extraordinary." },
        { fromGuest: true,  body: "Wonderful. What time is the private onsen available in the morning?" },
        { fromGuest: false, body: "The private onsen is available from 05:00 so you can soak and then catch sunrise over Fuji. It's a magical combination." },
      ],
    },
    {
      gi: 18, hostUser: yuki, listing: lHakone,
      messages: [
        { fromGuest: true,  body: "I do ultramarathons and train in altitude environments. Is Hakone good for high-altitude runs near the property?" },
        { fromGuest: false, body: "Hi Mason! The trails around Hakone go up to around 1400m and the route through the national park is superb. Very few other runners at dawn." },
        { fromGuest: true,  body: "Perfect. I'll need to leave very early some mornings — is there a self-check-out option?" },
        { fromGuest: false, body: "Of course — I'll give you the key code so you can come and go freely. Just let me know your rough schedule and I'll arrange breakfast accordingly." },
      ],
    },
    {
      gi: 24, hostUser: yuki, listing: lHakone,
      messages: [
        { fromGuest: true,  body: "Hi! I'm a geologist and plan to visit the Owakudani volcanic zone nearby. Is there any issue with bringing rock samples back to the property?" },
        { fromGuest: false, body: "Hello Benjamin! That's perfectly fine — we have a utility room for gear. Owakudani is only 20 minutes away and absolutely fascinating geologically." },
        { fromGuest: true,  body: "Excellent. One last thing — the onsen water, is it natural volcanic?" },
        { fromGuest: false, body: "Yes, 100% natural volcanic hot spring water piped directly from the source. The mineral content is remarkable — many guests say they sleep better than anywhere." },
      ],
    },
    {
      gi: 20, hostUser: james, listing: lLondon,
      messages: [
        { fromGuest: true,  body: "Hello! I'm in London for a week of bookshop visits and auctions. Is the flat near any good antiquarian dealers?" },
        { fromGuest: false, body: "Hello James! You couldn't be better placed — Cecil Court is 4 minutes walk (entire street of antiquarian booksellers) and Sotheby's is 15 minutes on foot." },
        { fromGuest: true,  body: "Cecil Court! I know it well. Perfect. Is there secure storage for valuable acquisitions in the flat?" },
        { fromGuest: false, body: "There's a locked wardrobe in the master bedroom that's yours to use, and the building has a concierge who can accept deliveries." },
      ],
    },
    {
      gi: 29, hostUser: raj, listing: lJaipur,
      messages: [
        { fromGuest: true,  body: "Hi! I'm a textile researcher studying Rajasthani block printing and bandhani tie-dye. Is there anything near the haveli I shouldn't miss?" },
        { fromGuest: false, body: "Hello Abigail! You're staying in exactly the right place. The old city fabric quarter is five minutes walk and I know several master block printers I can introduce you to." },
        { fromGuest: true,  body: "That would be amazing! Can you arrange a visit to a printing workshop?" },
        { fromGuest: false, body: "Absolutely — I'll set it up for your second morning. My friend Ramesh runs a family workshop that's been printing for six generations. You'll love it." },
      ],
    },
  ];

  for (const { gi, hostUser, listing, messages } of convoDefs) {
    const conv = await prisma.conversation.create({
      data: { guestId: guests[gi].id, hostId: hostUser.id, listingId: listing.id },
    });
    for (const msg of messages) {
      await prisma.message.create({
        data: {
          conversationId: conv.id,
          senderId: msg.fromGuest ? guests[gi].id : hostUser.id,
          body: msg.body,
          readAt: msg.fromGuest ? new Date() : undefined,
        },
      });
    }
  }
  console.log(`  ✓ Created ${convoDefs.length} conversations with messages`);

  // ══════════════════════════════════════════════════════════════════════════
  // DAMAGE CLAIMS (2 — on past confirmed bookings)
  // ══════════════════════════════════════════════════════════════════════════
  const ameliaMykonosBooking = createdBookings.find(b => b.gi === 21 && b.listing.id === lMykonos.id);
  if (ameliaMykonosBooking) {
    await prisma.damageClaim.create({
      data: {
        bookingId:   ameliaMykonosBooking.booking.id,
        hostId:      sofia.id,
        guestId:     guests[21].id,
        amount:      380,
        description: "Broken terrace lounger and scratched marble tabletop. Replacement cost confirmed by local supplier.",
        status:      "pending",
      },
    });
  }
  const juliaMykonosBooking = createdBookings.find(b => b.gi === 9 && b.listing.id === lMykonos.id);
  if (juliaMykonosBooking) {
    await prisma.damageClaim.create({
      data: {
        bookingId:   juliaMykonosBooking.booking.id,
        hostId:      sofia.id,
        guestId:     guests[9].id,
        amount:      120,
        description: "Pool towels removed from property and wine glass set broken. Minor claim, resolved amicably.",
        status:      "resolved",
      },
    });
  }
  console.log("  ✓ Created 2 damage claims");

  // ══════════════════════════════════════════════════════════════════════════
  // REPORTS (2)
  // ══════════════════════════════════════════════════════════════════════════
  await prisma.report.create({
    data: {
      reporterId: guests[22].id, // Elijah
      targetId:   lHighlands.id,
      targetType: "listing",
      reason:     "Misleading photos",
      details:    "The hot tub shown in the listing photos was not operational during my stay. Host was aware but did not disclose this at booking.",
      status:     "pending",
    },
  });
  await prisma.report.create({
    data: {
      reporterId: guests[15].id, // Mia
      targetId:   guests[8].id,  // Ryan
      targetType: "user",
      reason:     "Suspicious account activity",
      details:    "Received an unsolicited message outside the platform requesting a direct bank transfer. Reporting for safety review.",
      status:     "pending",
    },
  });
  console.log("  ✓ Created 2 reports");

  // ══════════════════════════════════════════════════════════════════════════
  // SUMMARY TABLE
  // ══════════════════════════════════════════════════════════════════════════
  const pw_display = "password";
  console.log("\n✅ Seeding complete!\n");
  console.log("╔══════════════════════════════════════════════════════════════════════════════╗");
  console.log("║              TEST ACCOUNTS — all passwords: password                        ║");
  console.log("╠══════════════════════════╦══════════════════════════════╦═══════════════════╣");
  console.log("║ Name                     ║ Email                        ║ Role              ║");
  console.log("╠══════════════════════════╬══════════════════════════════╬═══════════════════╣");
  console.log("║ Admin User               ║ admin@example.com            ║ ADMIN             ║");
  console.log("╠══════════════════════════╬══════════════════════════════╬═══════════════════╣");
  console.log("║ Sofia Papadopoulos       ║ sofia@example.com            ║ HOST (superhost)  ║");
  console.log("║ James Mitchell           ║ james@example.com            ║ HOST (superhost)  ║");
  console.log("║ Yuki Tanaka              ║ yuki@example.com             ║ HOST (superhost)  ║");
  console.log("║ Carlos Mendoza           ║ carlos@example.com           ║ HOST              ║");
  console.log("║ Amara Diallo             ║ amara@example.com            ║ HOST (superhost)  ║");
  console.log("║ Emma Larsson             ║ emma@example.com             ║ HOST              ║");
  console.log("║ Raj Patel                ║ raj@example.com              ║ HOST (superhost)  ║");
  console.log("║ Isabella Ferrari         ║ isabella@example.com         ║ HOST              ║");
  console.log("║ Liam O'Brien             ║ liam@example.com             ║ HOST              ║");
  console.log("║ Mei Chen                 ║ mei@example.com              ║ HOST (superhost)  ║");
  console.log("╠══════════════════════════╬══════════════════════════════╬═══════════════════╣");
  console.log("║ Alex Turner              ║ alex@example.com             ║ GUEST             ║");
  console.log("║ Sarah Connor             ║ sarah@example.com            ║ GUEST             ║");
  console.log("║ Mike Johnson             ║ mike@example.com             ║ GUEST             ║");
  console.log("║ Priya Sharma             ║ priya@example.com            ║ GUEST             ║");
  console.log("║ Tom Bradley              ║ tom@example.com              ║ GUEST             ║");
  console.log("║ Lisa Anderson            ║ lisa@example.com             ║ GUEST             ║");
  console.log("║ David Kim                ║ david@example.com            ║ GUEST             ║");
  console.log("║ Emma Wilson              ║ emmaw@example.com            ║ GUEST             ║");
  console.log("║ Ryan Garcia              ║ ryan@example.com             ║ GUEST             ║");
  console.log("║ Julia Martinez           ║ julia@example.com            ║ GUEST             ║");
  console.log("║ Noah Thompson            ║ noah@example.com             ║ GUEST             ║");
  console.log("║ Olivia Davis             ║ olivia@example.com           ║ GUEST             ║");
  console.log("║ Ethan Brown              ║ ethan@example.com            ║ GUEST             ║");
  console.log("║ Ava Miller               ║ ava@example.com              ║ GUEST             ║");
  console.log("║ Liam Walsh               ║ liamw@example.com            ║ GUEST             ║");
  console.log("║ Mia Moore                ║ mia@example.com              ║ GUEST             ║");
  console.log("║ Lucas Taylor             ║ lucas@example.com            ║ GUEST             ║");
  console.log("║ Isabella Young           ║ isabellav@example.com        ║ GUEST             ║");
  console.log("║ Mason White              ║ mason@example.com            ║ GUEST             ║");
  console.log("║ Sophia Harris            ║ sophia@example.com           ║ GUEST             ║");
  console.log("║ James Martin             ║ jamesm@example.com           ║ GUEST             ║");
  console.log("║ Amelia Garcia            ║ amelia@example.com           ║ GUEST             ║");
  console.log("║ Elijah Robinson          ║ elijah@example.com           ║ GUEST             ║");
  console.log("║ Charlotte Lewis          ║ charlotte@example.com        ║ GUEST             ║");
  console.log("║ Benjamin Lee             ║ ben@example.com              ║ GUEST             ║");
  console.log("║ Harper Walker            ║ harper@example.com           ║ GUEST             ║");
  console.log("║ Logan Hall               ║ logan@example.com            ║ GUEST             ║");
  console.log("║ Evelyn Allen             ║ evelyn@example.com           ║ GUEST             ║");
  console.log("║ Alexander Young          ║ alexander@example.com        ║ GUEST             ║");
  console.log("║ Abigail Hernandez        ║ abigail@example.com          ║ GUEST             ║");
  console.log("╚══════════════════════════╩══════════════════════════════╩═══════════════════╝");
  console.log(`\n  All passwords: ${pw_display}\n`);
  void pw_display;
}

main()
  .catch((e) => { console.error("❌ Seeding failed:", e); process.exit(1); })
  .finally(() => { pool.end(); prisma.$disconnect(); });
