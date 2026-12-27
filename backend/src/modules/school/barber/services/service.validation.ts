import { z } from "zod";

export const createServiceSchema = z.object({
  name: z.string().min(2, "Service name must be at least 2 characters").trim(),
  durationMinutes: z.number().int().min(5, "Duration must be at least 5 minutes"),
  priceInPaisas: z.number().int().min(0, "Price must be zero or greater"),
});

export const updateServiceSchema = z.object({
  name: z.string().min(2).trim().optional(),
  durationMinutes: z.number().int().min(5).optional(),
  priceInPaisas: z.number().int().min(0).optional(),
});
