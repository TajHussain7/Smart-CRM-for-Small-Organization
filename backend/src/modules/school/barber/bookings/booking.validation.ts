import { z } from "zod";
import { AppointmentStatus } from "../../../../common/constants/appointmentStatus";

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid ID format");

export const createBarberAppointmentSchema = z.object({
  clientId: objectId,
  serviceId: objectId,
  barberId: objectId,
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be in YYYY-MM-DD format"),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Time must be in HH:MM format"),
  notes: z.string().trim().optional(),
});

export const updateBarberAppointmentStatusSchema = z.object({
  status: z.nativeEnum(AppointmentStatus),
});
