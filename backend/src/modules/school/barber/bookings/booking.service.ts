import mongoose from "mongoose";
import { BarberAppointment } from "./booking.model";
import { Client } from "../clients/client.model";
import { BarberService } from "../services/service.model";
import { Admin } from "../../../auth/admin.model";
import { AppointmentStatus } from "../../../../common/constants/appointmentStatus";
import { BadRequestError, ConflictError, NotFoundError } from "../../../../common/errors";
import { cancelPendingNotifications } from "../../../notifications/notificationQueue.service";

interface CreateBarberAppointmentInput {
  workspaceId: string;
  clientId: string;
  serviceId: string;
  barberId: string;
  date: string;
  time: string;
  notes?: string;
}

interface ListFilters {
  date?: string;
  barberId?: string;
  clientId?: string;
  status?: string;
}

const ACTIVE_STATUSES = [AppointmentStatus.CONFIRMED, AppointmentStatus.IN_PROGRESS];

export const createBarberAppointment = async (input: CreateBarberAppointmentInput) => {
  const [client, service, barber] = await Promise.all([
    Client.findOne({ _id: input.clientId, workspaceId: input.workspaceId }),
    BarberService.findOne({ _id: input.serviceId, workspaceId: input.workspaceId, isActive: true }),
    Admin.findOne({ _id: input.barberId, workspaceId: input.workspaceId }).select("_id name email"),
  ]);

  if (!client) throw new NotFoundError("Client not found");
  if (!service) throw new NotFoundError("Service not found");
  if (!barber) throw new NotFoundError("Assigned barber not found");

  const conflict = await BarberAppointment.findOne({
    workspaceId: input.workspaceId,
    barberId: input.barberId,
    date: input.date,
    time: input.time,
    status: { $in: ACTIVE_STATUSES },
  });
  if (conflict) {
    throw new ConflictError("This barber already has an appointment at the selected date and time");
  }

  const created = await BarberAppointment.create({
    workspaceId: input.workspaceId,
    clientId: input.clientId,
    serviceId: input.serviceId,
    barberId: input.barberId,
    date: input.date,
    time: input.time,
    notes: input.notes,
  });

  await BarberService.updateOne(
    { _id: service._id },
    { $inc: { bookingsCount: 1 } }
  );

  return BarberAppointment.findById(created._id)
    .populate("clientId", "name phone")
    .populate("serviceId", "name durationMinutes priceInPaisas")
    .populate("barberId", "name email");
};

export const getBarberAppointments = async (workspaceId: string, filters: ListFilters = {}) => {
  const query: Record<string, unknown> = { workspaceId };
  if (filters.date) query.date = filters.date;
  if (filters.barberId && mongoose.isValidObjectId(filters.barberId)) query.barberId = filters.barberId;
  if (filters.clientId && mongoose.isValidObjectId(filters.clientId)) query.clientId = filters.clientId;
  if (filters.status) query.status = filters.status;

  return BarberAppointment.find(query)
    .populate("clientId", "name phone")
    .populate("serviceId", "name durationMinutes priceInPaisas")
    .populate("barberId", "name email")
    .sort({ date: 1, time: 1 });
};

export const getBarberAppointmentById = async (workspaceId: string, id: string) => {
  if (!mongoose.isValidObjectId(id)) {
    throw new NotFoundError("Appointment not found");
  }
  const appointment = await BarberAppointment.findOne({ _id: id, workspaceId })
    .populate("clientId", "name phone")
    .populate("serviceId", "name durationMinutes priceInPaisas")
    .populate("barberId", "name email");
  if (!appointment) throw new NotFoundError("Appointment not found");
  return appointment;
};

const VALID_TRANSITIONS: Record<AppointmentStatus, AppointmentStatus[]> = {
  [AppointmentStatus.CONFIRMED]: [
    AppointmentStatus.IN_PROGRESS,
    AppointmentStatus.COMPLETED,
    AppointmentStatus.NO_SHOW,
    AppointmentStatus.CANCELLED,
  ],
  [AppointmentStatus.IN_PROGRESS]: [
    AppointmentStatus.COMPLETED,
    AppointmentStatus.CANCELLED,
  ],
  [AppointmentStatus.COMPLETED]: [],
  [AppointmentStatus.NO_SHOW]: [],
  [AppointmentStatus.CANCELLED]: [],
};

export const updateBarberAppointmentStatus = async (
  workspaceId: string,
  id: string,
  newStatus: AppointmentStatus
) => {
  if (!mongoose.isValidObjectId(id)) {
    throw new NotFoundError("Appointment not found");
  }
  const appointment = await BarberAppointment.findOne({ _id: id, workspaceId });
  if (!appointment) throw new NotFoundError("Appointment not found");

  if (!VALID_TRANSITIONS[appointment.status].includes(newStatus)) {
    throw new BadRequestError(`Cannot change status from ${appointment.status} to ${newStatus}`);
  }

  appointment.status = newStatus;
  await appointment.save();

  if (
    newStatus === AppointmentStatus.CANCELLED ||
    newStatus === AppointmentStatus.COMPLETED ||
    newStatus === AppointmentStatus.NO_SHOW
  ) {
    await cancelPendingNotifications(
      workspaceId,
      "barber_booking",
      appointment._id,
      `Cancelled: appointment marked ${newStatus}`
    );
  }

  return BarberAppointment.findById(appointment._id)
    .populate("clientId", "name phone")
    .populate("serviceId", "name durationMinutes priceInPaisas")
    .populate("barberId", "name email");
};
