import { access } from "../modules/subscriptions/policy";
import cron from "node-cron";
import { Workspace } from "../modules/workspaces/workspace.model";
import { BarberAppointment } from "../modules/school/barber/bookings/booking.model";
import { Appointment } from "../modules/school/barber/appointments/appointment.model";
import { TrainingSession } from "../modules/school/gym/sessions/session.model";
import { AppointmentStatus } from "../common/constants/appointmentStatus";
import { NotificationType } from "../common/constants/notificationType";
import { NotificationChannel } from "../common/constants/notificationChannel";
import { NotificationSourceType } from "../modules/notifications/notification.model";
import {
  getEffectiveNotificationSettings,
  isChannelEnabled,
} from "../modules/notifications/notificationSettings.model";
import { enqueueNotification } from "../modules/notifications/notificationQueue.service";
import { buildAppointmentReminderTemplate } from "../modules/notifications/whatsappTemplates";
import { buildNotificationEmail } from "../modules/email/templates/notification.template";
import {
  formatDateTimeDisplay,
  getAppTimezone,
  parseLocalDateTimeToUtc,
} from "../common/utils/timezone";
import { env } from "../config/env";

interface PopulatedClient {
  name: string;
  phone?: string;
  email?: string;
}

interface PopulatedStudent {
  name: string;
  guardianName: string;
  guardianPhone?: string;
  guardianEmail?: string;
}

interface PopulatedNamed {
  name?: string;
}

/**
 * Picks the tightest reminder window (smallest configured hour threshold >= hoursRemaining).
 * Example with hoursBefore = [24, 2]:
 *   - 25.0h left => null
 *   - 23.5h left => 24 ("before:24h")
 *   -  1.9h left =>  2 ("before:2h")
 *   - -0.1h left => null
 */
function pickAppointmentStageHour(
  hoursRemaining: number,
  hoursBefore: number[]
): number | null {
  if (hoursRemaining <= 0 || !hoursBefore.length) return null;
  const eligible = hoursBefore
    .filter((h) => h > 0 && hoursRemaining <= h)
    .sort((a, b) => a - b);
  return eligible.length > 0 ? eligible[0] : null;
}

async function queueForAppointment(params: {
  workspaceId: string;
  organizationName: string;
  module: "school" | "gym" | "barber";
  sourceType: NotificationSourceType;
  sourceId: unknown;
  stageHour: number;
  recipientName: string;
  phone?: string;
  email?: string;
  details: string;
  startTime: Date;
  waOn: boolean;
  emailOn: boolean;
  now: Date;
  timeZone: string;
}): Promise<number> {
  const stageKey = `before:${params.stageHour}h`;
  const dateTimeDisplay = formatDateTimeDisplay(params.startTime, params.timeZone);
  const tpl = buildAppointmentReminderTemplate({
    organizationName: params.organizationName,
    recipientName: params.recipientName,
    details: params.details,
    dateTime: dateTimeDisplay,
  });

  let queued = 0;

  if (params.waOn && params.phone) {
    const res = await enqueueNotification({
      workspaceId: params.workspaceId,
      module: params.module,
      eventId: `appt:${params.sourceType}:${String(params.sourceId)}:${stageKey}:${NotificationChannel.WHATSAPP}`,
      type: NotificationType.APPOINTMENT_REMINDER,
      recipient: params.recipientName,
      contact: params.phone,
      message: tpl.message,
      channel: NotificationChannel.WHATSAPP,
      scheduledFor: params.now,
      templateName: tpl.templateName,
      templateParams: tpl.templateParams,
      sourceType: params.sourceType,
      sourceId: params.sourceId as string,
      stageKey,
    });
    if (res.queued) queued += 1;
  }

  if (params.emailOn && params.email) {
    const emailContent = buildNotificationEmail({
      organizationName: params.organizationName,
      title: `Appointment Reminder (${params.stageHour}h notice)`,
      recipientName: params.recipientName,
      message: tpl.message,
    });
    const res = await enqueueNotification({
      workspaceId: params.workspaceId,
      module: params.module,
      eventId: `appt:${params.sourceType}:${String(params.sourceId)}:${stageKey}:${NotificationChannel.EMAIL}`,
      type: NotificationType.APPOINTMENT_REMINDER,
      recipient: params.recipientName,
      contact: params.email,
      message: tpl.message,
      subject: emailContent.subject,
      htmlBody: emailContent.html,
      channel: NotificationChannel.EMAIL,
      scheduledFor: params.now,
      sourceType: params.sourceType,
      sourceId: params.sourceId as string,
      stageKey,
    });
    if (res.queued) queued += 1;
  }

  return queued;
}

export const queueAppointmentRemindersJob = async (
  now: Date = new Date()
): Promise<{ checked: number; queued: number }> => {
  const timeZone = getAppTimezone();
  const workspaces = await Workspace.find({}).select("_id name schoolEnabled gymEnabled barberEnabled subscription").lean();

  let checked = 0;
  let queued = 0;

  for (const ws of workspaces) {
    const rights = access(ws);
    if (!rights.gym && !rights.barber) continue;
    const workspaceId = ws._id.toString();
    const organizationName = ws.name || "Smart CRM";
    const settings = await getEffectiveNotificationSettings(workspaceId);

    const waOn = isChannelEnabled(
      settings,
      NotificationType.APPOINTMENT_REMINDER,
      NotificationChannel.WHATSAPP
    );
    const emailOn = isChannelEnabled(
      settings,
      NotificationType.APPOINTMENT_REMINDER,
      NotificationChannel.EMAIL
    );
    if ((!waOn && !emailOn) || !settings.appointments.hoursBefore.length) {
      continue;
    }

    const maxHours = Math.max(...settings.appointments.hoursBefore);
    const horizon = new Date(now.getTime() + (maxHours + 1) * 60 * 60 * 1000);

    // 1. Standalone Barber Bookings (BarberAppointment)
    const barberBookings = await BarberAppointment.find({
      workspaceId,
      status: AppointmentStatus.CONFIRMED,
    })
      .populate("clientId", "name phone email")
      .populate("serviceId", "name")
      .populate("barberId", "name");

    for (const booking of barberBookings) {
      if (!rights.barber) continue;
      checked += 1;
      const startTime = parseLocalDateTimeToUtc(booking.date, booking.time, timeZone);
      if (!startTime) continue;

      const hoursRemaining = (startTime.getTime() - now.getTime()) / (60 * 60 * 1000);
      const stageHour = pickAppointmentStageHour(
        hoursRemaining,
        settings.appointments.hoursBefore
      );
      if (!stageHour) continue;

      const client = booking.clientId as unknown as PopulatedClient | null;
      if (!client || !client.name) continue;
      const service = booking.serviceId as unknown as PopulatedNamed | null;
      const barber = booking.barberId as unknown as PopulatedNamed | null;

      const details = [
        service?.name || "Barber Appointment",
        barber?.name ? `with ${barber.name}` : "",
      ]
        .filter(Boolean)
        .join(" ");

      queued += await queueForAppointment({
        workspaceId,
        organizationName,
        module: "barber",
        sourceType: "barber_booking",
        sourceId: booking._id,
        stageHour,
        recipientName: client.name,
        phone: client.phone,
        email: client.email,
        details,
        startTime,
        waOn,
        emailOn,
        now,
        timeZone,
      });
    }

    // 2. School-facility Barber Appointments (Appointment)
    const schoolAppointments = await Appointment.find({
      workspaceId,
      status: AppointmentStatus.CONFIRMED,
      scheduledAt: { $gt: now, $lte: horizon },
    }).populate("studentId", "name guardianName guardianPhone guardianEmail");

    for (const appt of schoolAppointments) {
      if (!rights.barber) continue;
      checked += 1;
      const hoursRemaining =
        (appt.scheduledAt.getTime() - now.getTime()) / (60 * 60 * 1000);
      const stageHour = pickAppointmentStageHour(
        hoursRemaining,
        settings.appointments.hoursBefore
      );
      if (!stageHour) continue;

      const student = appt.studentId as unknown as PopulatedStudent | null;
      if (!student || !student.name) continue;

      const details = [
        `barber appointment for ${student.name}`,
        appt.staffName ? `with ${appt.staffName}` : "",
      ]
        .filter(Boolean)
        .join(" ");

      queued += await queueForAppointment({
        workspaceId,
        organizationName,
        module: "barber",
        sourceType: "school_appointment",
        sourceId: appt._id,
        stageHour,
        recipientName: student.guardianName || student.name,
        phone: student.guardianPhone,
        email: student.guardianEmail,
        details,
        startTime: appt.scheduledAt,
        waOn,
        emailOn,
        now,
        timeZone,
      });
    }

    // 3. Gym Training Sessions (TrainingSession)
    const sessions = await TrainingSession.find({
      workspaceId,
      status: AppointmentStatus.CONFIRMED,
      scheduledAt: { $gt: now, $lte: horizon },
    }).populate("studentId", "name guardianName guardianPhone guardianEmail");

    for (const session of sessions) {
      if (!rights.gym) continue;
      checked += 1;
      const hoursRemaining =
        (session.scheduledAt.getTime() - now.getTime()) / (60 * 60 * 1000);
      const stageHour = pickAppointmentStageHour(
        hoursRemaining,
        settings.appointments.hoursBefore
      );
      if (!stageHour) continue;

      const student = session.studentId as unknown as PopulatedStudent | null;
      if (!student || !student.name) continue;

      const details = [
        `gym training session for ${student.name}`,
        session.staffName ? `with ${session.staffName}` : "",
      ]
        .filter(Boolean)
        .join(" ");

      queued += await queueForAppointment({
        workspaceId,
        organizationName,
        module: "gym",
        sourceType: "gym_session",
        sourceId: session._id,
        stageHour,
        recipientName: student.guardianName || student.name,
        phone: student.guardianPhone,
        email: student.guardianEmail,
        details,
        startTime: session.scheduledAt,
        waOn,
        emailOn,
        now,
        timeZone,
      });
    }
  }

  return { checked, queued };
};

export const scheduleAppointmentRemindersJob = () => {
  if (!env.cronEnabled) {
    return;
  }

  cron.schedule("*/15 * * * *", async () => {
    try {
      await queueAppointmentRemindersJob();
    } catch (error) {
      console.error("[Appointment Reminders Job] Failed:", error instanceof Error ? error.message : error);
    }
  });
};
