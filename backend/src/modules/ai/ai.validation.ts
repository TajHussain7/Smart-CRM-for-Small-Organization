import { z } from "zod";

export const assistantHistoryItemSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().trim().min(1).max(1200),
});

export const assistantSchema = z.object({
  message: z
    .string({ message: "Please enter a question for the assistant." })
    .trim()
    .min(1, "Please enter a question for the assistant.")
    .max(800, "Question must be 800 characters or fewer."),
  history: z.array(assistantHistoryItemSchema).max(6).optional().default([]),
});

export const followUpSchema = z.object({
  customerName: z.string().trim().min(1).max(120),
  module: z.enum(["school", "gym", "barber"]),
  status: z.string().trim().min(1).max(80),
  notes: z.string().trim().max(500).optional(),
});

export const summarySchema = z.object({
  moduleName: z.string().trim().min(1).max(80).optional(),
  stats: z.record(z.string(), z.unknown()).optional(),
});

export type AssistantInput = z.infer<typeof assistantSchema>;
export type AssistantHistoryItem = z.infer<typeof assistantHistoryItemSchema>;
