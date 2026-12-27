import mongoose from "mongoose";
import { Attendance } from "./attendance.model";
import { Student, IStudent } from "../students/student.model";
import { Workspace } from "../../workspaces/workspace.model";
import { AttendanceStatus } from "../../../common/constants/attendanceStatus";
import { NotificationType } from "../../../common/constants/notificationType";
import { NotificationChannel } from "../../../common/constants/notificationChannel";
import {
  getEffectiveNotificationSettings,
  isChannelEnabled,
} from "../../notifications/notificationSettings.model";
import {
  enqueueNotification,
  cancelPendingNotifications,
} from "../../notifications/notificationQueue.service";
import { buildAttendanceAbsentTemplate } from "../../notifications/whatsappTemplates";
import { buildNotificationEmail } from "../../email/templates/notification.template";
import { formatDateDisplay } from "../../../common/utils/timezone";
import { NotFoundError, BadRequestError } from "../../../common/errors";

interface MarkAttendanceInput {
  workspaceId: string;
  markedById?: string;
  studentId: string;
  date: string; // "YYYY-MM-DD"
  status: AttendanceStatus;
  note?: string;
}

interface BulkMarkAttendanceInput {
  workspaceId: string;
  markedById?: string;
  date: string;
  records: Array<{
    studentId: string;
    status: AttendanceStatus;
    note?: string;
  }>;
}

interface GetAttendanceFilters {
  studentId?: string;
  date?: string;
  status?: AttendanceStatus;
}

/**
 * Schedules delayed absence notification(s) for a student's guardian,
 * respecting workspace settings (timing + per-channel switches).
 */
export const scheduleAbsenceNotifications = async (
  workspaceId: string,
  student: Pick<IStudent, "_id" | "name" | "guardianName" | "guardianPhone" | "guardianEmail">,
  attendanceId: mongoose.Types.ObjectId | string,
  date: string,
  now: Date = new Date()
) => {
  const [settings, workspace] = await Promise.all([
    getEffectiveNotificationSettings(workspaceId),
    Workspace.findById(workspaceId).select("name").lean(),
  ]);

  const organizationName = workspace?.name || "Smart CRM";
  const delayMinutes = settings.attendance.delayMinutes ?? 5;
  const scheduledFor = new Date(now.getTime() + delayMinutes * 60 * 1000);
  const displayDate = formatDateDisplay(date);

  const tpl = buildAttendanceAbsentTemplate({
    organizationName,
    guardianName: student.guardianName,
    studentName: student.name,
    date: displayDate,
  });

  if (
    isChannelEnabled(settings, NotificationType.ATTENDANCE_ALERT, NotificationChannel.WHATSAPP) &&
    student.guardianPhone
  ) {
    const eventId = `att-absent:${student._id.toString()}:${date}:${NotificationChannel.WHATSAPP}`;
    await enqueueNotification({
      workspaceId,
      module: "school",
      eventId,
      type: NotificationType.ATTENDANCE_ALERT,
      recipient: student.guardianName,
      contact: student.guardianPhone,
      message: tpl.message,
      channel: NotificationChannel.WHATSAPP,
      scheduledFor,
      templateName: tpl.templateName,
      templateParams: tpl.templateParams,
      sourceType: "attendance",
      sourceId: attendanceId,
      stageKey: "absent",
    });
  }

  if (
    isChannelEnabled(settings, NotificationType.ATTENDANCE_ALERT, NotificationChannel.EMAIL) &&
    student.guardianEmail
  ) {
    const emailContent = buildNotificationEmail({
      organizationName,
      title: `Attendance Alert — ${student.name}`,
      recipientName: student.guardianName,
      message: tpl.message,
    });
    const eventId = `att-absent:${student._id.toString()}:${date}:${NotificationChannel.EMAIL}`;
    await enqueueNotification({
      workspaceId,
      module: "school",
      eventId,
      type: NotificationType.ATTENDANCE_ALERT,
      recipient: student.guardianName,
      contact: student.guardianEmail,
      message: tpl.message,
      subject: emailContent.subject,
      htmlBody: emailContent.html,
      channel: NotificationChannel.EMAIL,
      scheduledFor,
      sourceType: "attendance",
      sourceId: attendanceId,
      stageKey: "absent",
    });
  }
};

export const markAttendance = async (input: MarkAttendanceInput) => {
  if (!mongoose.Types.ObjectId.isValid(input.studentId)) {
    throw new BadRequestError("Invalid student ID");
  }
  const student = await Student.findOne({
    _id: input.studentId,
    workspaceId: input.workspaceId,
  });
  if (!student) {
    throw new NotFoundError("Student not found");
  }

  const attendance = await Attendance.findOneAndUpdate(
    {
      workspaceId: input.workspaceId,
      studentId: input.studentId,
      date: input.date,
    },
    {
      status: input.status,
      markedById: input.markedById,
      note: input.note,
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  ).populate("studentId", "name studentId grade classLevel section");

  if (input.status === AttendanceStatus.ABSENT) {
    await scheduleAbsenceNotifications(
      input.workspaceId,
      student,
      attendance._id,
      input.date
    );
  } else {
    // Cancel any pending absence alert if corrected to Present/Late/Leave
    await cancelPendingNotifications(
      input.workspaceId,
      "attendance",
      attendance._id,
      `Cancelled: attendance changed to ${input.status}`
    );
  }

  return attendance;
};

export const bulkMarkAttendance = async (input: BulkMarkAttendanceInput) => {
  const results = [];
  for (const record of input.records) {
    const item = await markAttendance({
      workspaceId: input.workspaceId,
      markedById: input.markedById,
      date: input.date,
      studentId: record.studentId,
      status: record.status,
      note: record.note,
    });
    results.push(item);
  }
  return results;
};

export const getAttendance = async (
  workspaceId: string,
  filters: GetAttendanceFilters = {}
) => {
  const query: Record<string, unknown> = { workspaceId };
  if (filters.studentId) query.studentId = filters.studentId;
  if (filters.date) query.date = filters.date;
  if (filters.status) query.status = filters.status;

  return Attendance.find(query)
    .populate("studentId", "name studentId grade classLevel section guardianPhone guardianEmail")
    .populate("markedById", "name email")
    .sort({ date: -1 });
};

export const getAttendanceSummary = async (
  workspaceId: string,
  date: string
) => {
  const records = await Attendance.find({ workspaceId, date });
  const totalStudents = await Student.countDocuments({ workspaceId });

  const summary = {
    date,
    totalStudents,
    markedCount: records.length,
    present: 0,
    absent: 0,
    late: 0,
    leave: 0,
  };

  records.forEach((rec) => {
    if (rec.status === AttendanceStatus.PRESENT) summary.present++;
    else if (rec.status === AttendanceStatus.ABSENT) summary.absent++;
    else if (rec.status === AttendanceStatus.LATE) summary.late++;
    else if (rec.status === AttendanceStatus.LEAVE) summary.leave++;
  });
  return summary;
};

export const updateAttendance = async (
  workspaceId: string,
  id: string,
  updates: { status?: AttendanceStatus; note?: string }
) => {
  const existing = await Attendance.findOne({ _id: id, workspaceId });
  if (!existing) {
    throw new NotFoundError("Attendance record not found");
  }

  const attendance = await Attendance.findOneAndUpdate(
    { _id: id, workspaceId },
    updates,
    { new: true }
  ).populate("studentId", "name studentId grade classLevel section");

  if (!attendance) {
    throw new NotFoundError("Attendance record not found");
  }

  if (updates.status !== undefined) {
    if (updates.status === AttendanceStatus.ABSENT) {
      const student = await Student.findOne({
        _id: existing.studentId,
        workspaceId,
      });
      if (student) {
        await scheduleAbsenceNotifications(
          workspaceId,
          student,
          attendance._id,
          attendance.date
        );
      }
    } else {
      await cancelPendingNotifications(
        workspaceId,
        "attendance",
        attendance._id,
        `Cancelled: attendance corrected to ${updates.status}`
      );
    }
  }

  return attendance;
};
