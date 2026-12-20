import { z } from "zod";
import { AppointmentStatus } from "../../../../common/constants/appointmentStatus";

export const createAppointmentSchema = z.object({
  studentId: z.string().min(1, "Student ID is required"),
  staffName: z.string().optional(),
  scheduledAt: z.string().datetime("Invalid date format, use ISO format"),
  notes: z.string().optional(),
});

export const updateStatusSchema = z.object({
  status: z.nativeEnum(AppointmentStatus),
});