import { z } from "zod";

export const createClientSchema = z.object({
  name: z.string().min(2, "Client name must be at least 2 characters").trim(),
  phone: z.string().min(7, "Please enter a valid phone number").trim(),
  email: z.string().email("Please enter a valid email address").trim().optional(),
  loyaltyMember: z.boolean().optional(),
  style: z.string().trim().optional(),
  preferences: z.array(z.string()).optional(),
  notes: z.string().trim().optional(),
});

export const updateClientSchema = z.object({
  name: z.string().min(2, "Client name must be at least 2 characters").trim().optional(),
  phone: z.string().min(7, "Please enter a valid phone number").trim().optional(),
  email: z.string().email("Please enter a valid email address").trim().optional(),
  loyaltyMember: z.boolean().optional(),
  loyaltyPoints: z.number().int().min(0).optional(),
  style: z.string().trim().optional(),
  preferences: z.array(z.string()).optional(),
  notes: z.string().trim().optional(),
});
