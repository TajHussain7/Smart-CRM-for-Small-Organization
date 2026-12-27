import { Appointment } from "./appointment.model";
import { assertFacilityAccess } from "../../facilities/facilityAccess.service";
import { AppointmentStatus } from "../../../../common/constants/appointmentStatus";
import { ConflictError, NotFoundError, BadRequestError } from "../../../../common/errors";
import { cancelPendingNotifications } from "../../../notifications/notificationQueue.service";

const SLOT_BUFFER_MINUTES = 30;
const STUDENT_FIELDS = "name studentId classLevel section guardianName guardianPhone";
const ACTIVE = [AppointmentStatus.CONFIRMED, AppointmentStatus.IN_PROGRESS];

interface CreateAppointmentInput {
  workspaceId: string;
  studentId: string;
  staffName?: string;
  scheduledAt: string;
  notes?: string;
}

export const createAppointment = async (input: CreateAppointmentInput) => {
  const requestedTime = new Date(input.scheduledAt);

  // Student isi school ka + is mahine ki fee PAID
  await assertFacilityAccess(input.workspaceId, input.studentId, requestedTime);

  const bufferStart = new Date(requestedTime.getTime() - SLOT_BUFFER_MINUTES * 60000);
  const bufferEnd = new Date(requestedTime.getTime() + SLOT_BUFFER_MINUTES * 60000);
  const window = { $gte: bufferStart, $lte: bufferEnd };

  const studentConflict = await Appointment.findOne({
    workspaceId: input.workspaceId,
    studentId: input.studentId,
    status: { $in: ACTIVE },
    scheduledAt: window,
  });
  if (studentConflict) {
    throw new ConflictError("Student already has a barber appointment at this time");
  }

  if (input.staffName) {
    const staffConflict = await Appointment.findOne({
      workspaceId: input.workspaceId,
      staffName: input.staffName,
      status: { $in: ACTIVE },
      scheduledAt: window,
    });
    if (staffConflict) {
      throw new ConflictError(
        `${input.staffName} already has an appointment within ${SLOT_BUFFER_MINUTES} minutes of this time`
      );
    }
  }

  return Appointment.create({
    workspaceId: input.workspaceId,
    studentId: input.studentId,
    staffName: input.staffName,
    scheduledAt: requestedTime,
    notes: input.notes,
  });
};

export const getAppointments = async (workspaceId: string) => {
  return Appointment.find({ workspaceId })
    .populate("studentId", STUDENT_FIELDS)
    .sort({ scheduledAt: 1 });
};

export const getAppointmentById = async (workspaceId: string, appointmentId: string) => {
  const appointment = await Appointment.findOne({ _id: appointmentId, workspaceId }).populate(
    "studentId",
    STUDENT_FIELDS
  );
  if (!appointment) throw new NotFoundError("Appointment not found");
  return appointment;
};

const VALID_TRANSITIONS: Record<AppointmentStatus, AppointmentStatus[]> = {
  [AppointmentStatus.CONFIRMED]: [AppointmentStatus.IN_PROGRESS, AppointmentStatus.NO_SHOW, AppointmentStatus.CANCELLED],
  [AppointmentStatus.IN_PROGRESS]: [AppointmentStatus.COMPLETED, AppointmentStatus.CANCELLED],
  [AppointmentStatus.COMPLETED]: [],
  [AppointmentStatus.NO_SHOW]: [],
  [AppointmentStatus.CANCELLED]: [],
};

export const updateAppointmentStatus = async (
  workspaceId: string,
  appointmentId: string,
  newStatus: AppointmentStatus
) => {
  const appointment = await Appointment.findOne({ _id: appointmentId, workspaceId });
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
      "school_appointment",
      appointment._id,
      `Cancelled: appointment marked ${newStatus}`
    );
  }

  return appointment;
};