import { z } from "zod";

export const createListingSchema = z.object({
  title: z.string().min(5, "Title must be at least 5 characters"),
  description: z.string().min(10, "Description must be at least 10 characters"),
  location: z.string().min(2, "Location is required"),
  price: z.preprocess(
    (val) => parseFloat(String(val)),
    z.number().positive("Price must be a positive number"),
  ),
  type: z.enum(["APARTMENT", "HOUSE", "VILLA", "CABIN"]),
  available: z.preprocess(
    (val) => val === "true" || val === true,
    z.boolean().default(true),
  ),
  availableFrom: z.string().optional(),
  superhost: z.preprocess(
    (val) => val === "true" || val === true,
    z.boolean().default(false),
  ),
  instantBook: z.preprocess(
    (val) => val === "true" || val === true,
    z.boolean().default(false),
  ),
  checkInMethod: z
    .enum(["self_checkin", "lockbox", "smartlock", "keypad", "host_greet", "building_staff"])
    .optional(),
  checkInInstructions: z.string().max(1000).optional(),
  houseRules: z.preprocess(
    (val) => {
      if (typeof val === "string") {
        try { return JSON.parse(val); } catch { return []; }
      }
      return val ?? [];
    },
    z.array(z.string()).default([]),
  ),
});

export const updateListingSchema = createListingSchema.partial();
