import { TrainingSession } from "./session.model";
import { assertFacilityAccess } from "../../facilities/facilityAccess.service";
import { AppointmentStatus } from "../../../../common/constants/appointmentStatus";
import { ConflictError, NotFoundError, BadRequestError } from "../../../../common/errors";
import { cancelPendingNotifications } from "../../../notifications/notificationQueue.service";

const SLOT_BUFFER_MINUTES = 45; // gym session barber se lambi hoti hai
const STUDENT_FIELDS = "name studentId classLevel section guardianName guardianPhone";
const ACTIVE = [AppointmentStatus.CONFIRMED, AppointmentStatus.IN_PROGRESS];

interface CreateSessionInput {
  workspaceId: string;
  studentId: string;
  staffName?: string;
  scheduledAt: string;
  notes?: string;
}

export const createSession = async (input: CreateSessionInput) => {
  const requestedTime = new Date(input.scheduledAt);

  // Student isi school ka + is mahine ki fee PAID
  await assertFacilityAccess(input.workspaceId, input.studentId, requestedTime);

  const bufferStart = new Date(requestedTime.getTime() - SLOT_BUFFER_MINUTES * 60000);
  const bufferEnd = new Date(requestedTime.getTime() + SLOT_BUFFER_MINUTES * 60000);
  const window = { $gte: bufferStart, $lte: bufferEnd };

  const studentConflict = await TrainingSession.findOne({
    workspaceId: input.workspaceId,
    studentId: input.studentId,
    status: { $in: ACTIVE },
    scheduledAt: window,
  });
  if (studentConflict) {
    throw new ConflictError("Student already has a gym session at this time");
  }

  if (input.staffName) {
    const staffConflict = await TrainingSession.findOne({
      workspaceId: input.workspaceId,
      staffName: input.staffName,
      status: { $in: ACTIVE },
      scheduledAt: window,
    });
    if (staffConflict) {
      throw new ConflictError(
        `${input.staffName} already has a session within ${SLOT_BUFFER_MINUTES} minutes of this time`
      );
    }
  }

  return TrainingSession.create({
    workspaceId: input.workspaceId,
    studentId: input.studentId,
    staffName: input.staffName,
    scheduledAt: requestedTime,
    notes: input.notes,
  });
};

export const getSessions = async (workspaceId: string) => {
  return TrainingSession.find({ workspaceId })
    .populate("studentId", STUDENT_FIELDS)
    .sort({ scheduledAt: 1 });
};

const VALID_TRANSITIONS: Record<AppointmentStatus, AppointmentStatus[]> = {
  [AppointmentStatus.CONFIRMED]: [AppointmentStatus.IN_PROGRESS, AppointmentStatus.NO_SHOW, AppointmentStatus.CANCELLED],
  [AppointmentStatus.IN_PROGRESS]: [AppointmentStatus.COMPLETED, AppointmentStatus.CANCELLED],
  [AppointmentStatus.COMPLETED]: [],
  [AppointmentStatus.NO_SHOW]: [],
  [AppointmentStatus.CANCELLED]: [],
};

export const updateSessionStatus = async (
  workspaceId: string,
  sessionId: string,
  newStatus: AppointmentStatus
) => {
  const session = await TrainingSession.findOne({ _id: sessionId, workspaceId });
  if (!session) throw new NotFoundError("Session not found");

  if (!VALID_TRANSITIONS[session.status].includes(newStatus)) {
    throw new BadRequestError(`Cannot change status from ${session.status} to ${newStatus}`);
  }

  session.status = newStatus;
  await session.save();

  if (
    newStatus === AppointmentStatus.CANCELLED ||
    newStatus === AppointmentStatus.COMPLETED ||
    newStatus === AppointmentStatus.NO_SHOW
  ) {
    await cancelPendingNotifications(
      workspaceId,
      "gym_session",
      session._id,
      `Cancelled: session marked ${newStatus}`
    );
  }

  return session;
};