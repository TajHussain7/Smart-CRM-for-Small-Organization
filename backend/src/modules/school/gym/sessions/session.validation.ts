
import { z } from "zod";
import { AppointmentStatus } from "../../../../common/constants/appointmentStatus";

export const createSessionSchema = z.object({
  studentId: z
    .string()
    .regex(/^[0-9a-fA-F]{24}$/, "Invalid student ID"),

  staffName: z.string().optional(),

  scheduledAt: z.string().datetime("Invalid date format, use ISO format"),

  notes: z.string().optional(),
});

export const updateStatusSchema = z.object({
  status: z.nativeEnum(AppointmentStatus),
});
