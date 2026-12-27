import { z } from "zod";

const uniqueSortedDesc = (arr: number[]) =>
  Array.from(new Set(arr)).sort((a, b) => b - a);

export const updateNotificationSettingsSchema = z
  .object({
    attendance: z
      .object({
        whatsappEnabled: z.boolean().optional(),
        emailEnabled: z.boolean().optional(),
        delayMinutes: z
          .number()
          .int("Delay minutes must be a whole number")
          .min(0, "Delay minutes cannot be negative")
          .max(1440, "Delay minutes cannot exceed 1440 (24 hours)")
          .optional(),
      })
      .optional(),
    fees: z
      .object({
        whatsappEnabled: z.boolean().optional(),
        emailEnabled: z.boolean().optional(),
        daysBefore: z
          .array(
            z
              .number()
              .int("Days before must be whole numbers")
              .min(0, "Days before cannot be negative")
              .max(60, "Days before cannot exceed 60")
          )
          .max(10, "Maximum 10 fee reminder timings allowed")
          .transform(uniqueSortedDesc)
          .optional(),
        overdueEnabled: z.boolean().optional(),
      })
      .optional(),
    membership: z
      .object({
        whatsappEnabled: z.boolean().optional(),
        emailEnabled: z.boolean().optional(),
        daysBefore: z
          .array(
            z
              .number()
              .int("Days before must be whole numbers")
              .min(0, "Days before cannot be negative")
              .max(90, "Days before cannot exceed 90")
          )
          .max(10, "Maximum 10 membership reminder timings allowed")
          .transform(uniqueSortedDesc)
          .optional(),
        expiredEnabled: z.boolean().optional(),
      })
      .optional(),
    appointments: z
      .object({
        whatsappEnabled: z.boolean().optional(),
        emailEnabled: z.boolean().optional(),
        hoursBefore: z
          .array(
            z
              .number()
              .int("Hours before must be whole numbers")
              .min(1, "Hours before must be at least 1")
              .max(168, "Hours before cannot exceed 168 (7 days)")
          )
          .max(10, "Maximum 10 appointment reminder timings allowed")
          .transform(uniqueSortedDesc)
          .optional(),
      })
      .optional(),
  })
  .strict();

export type UpdateNotificationSettingsInput = z.infer<
  typeof updateNotificationSettingsSchema
>;
