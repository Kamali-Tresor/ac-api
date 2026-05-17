import { z } from "zod";

export const createProfileSchema = z.object({
  bio: z.string().max(300, "Bio must be at most 300 characters").optional(),
  website: z.string().url("Invalid URL format").optional(),
  country: z.string().optional(),
});

export const updateProfileSchema = createProfileSchema;
