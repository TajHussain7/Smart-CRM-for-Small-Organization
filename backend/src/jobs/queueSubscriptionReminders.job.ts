import cron from "node-cron";
import { Admin } from "../modules/auth/admin.model";
import { Workspace } from "../modules/workspaces/workspace.model";
import { NotificationType } from "../common/constants/notificationType";
import { NotificationChannel } from "../common/constants/notificationChannel";
import { enqueueNotification } from "../modules/notifications/notificationQueue.service";
import { buildSubscriptionReminderTemplate } from "../modules/notifications/whatsappTemplates";
import { buildNotificationEmail } from "../modules/email/templates/notification.template";
import {
  diffCalendarDaysInTimezone,
  formatDateTimeDisplay,
  getDateStringInTimezone,
  parseLocalDateTimeToUtc,
} from "../common/utils/timezone";
import { env } from "../config/env";

const DAYS_BEFORE = 2;
const HOURS_BEFORE = 6;
const HOUR_MS = 60 * 60 * 1000;
// Paid plans end at midnight, so an exact 48-hour reminder would arrive at midnight too.
const DAY_REMINDER_TIME = "09:00";

/**
 * Picks the reminder due now. A reminder missed while the server was down is
 * still picked later, so the label states the time actually left.
 */
export function reminderStage(expiresAt: Date, now: Date): { stageKey: string; statusLabel: string } | null {
  const left = expiresAt.getTime() - now.getTime();
  if (left <= 0) return null;
  if (left <= HOURS_BEFORE * HOUR_MS) {
    return { stageKey: `before:${HOURS_BEFORE}h`, statusLabel: `in less than ${HOURS_BEFORE} hours` };
  }
  const days = diffCalendarDaysInTimezone(expiresAt, now);
  const opensAt = parseLocalDateTimeToUtc(getDateStringInTimezone(now), DAY_REMINDER_TIME)!;
  if (days > DAYS_BEFORE || now < opensAt) return null;
  return {
    stageKey: `before:${DAYS_BEFORE}d`,
    statusLabel: days === 0 ? "today" : days === 1 ? "tomorrow" : `in ${days} days`,
  };
}

/** Reminds the owner of each workspace whose paid plan is about to end. */
export const queueSubscriptionRemindersJob = async (
  now: Date = new Date()
): Promise<{ checked: number; queued: number }> => {
  const workspaces = await Workspace.find({
    isDemo: { $ne: true },
    "subscription.status": "ACTIVE",
    "subscription.plan": { $nin: ["TRIAL", "LEGACY"] },
    "subscription.expiresAt": { $gt: now, $lte: new Date(now.getTime() + (DAYS_BEFORE + 1) * 24 * HOUR_MS) },
  }).select("_id name ownerName ownerEmail subscription").lean();

  let queued = 0;

  for (const ws of workspaces) {
    const expiresAt = ws.subscription!.expiresAt!;
    const stage = reminderStage(expiresAt, now);
    if (!stage) continue;

    // The first account is the one that created the workspace.
    const owner = await Admin.findOne({ workspaceId: ws._id }).sort({ _id: 1 }).select("name email phone").lean();
    const recipient = owner?.name || ws.ownerName || "Admin";
    const tpl = buildSubscriptionReminderTemplate({
      appName: env.appName,
      ownerName: recipient,
      workspaceName: ws.name,
      statusLabel: stage.statusLabel,
      expiry: formatDateTimeDisplay(expiresAt),
    });
    const email = buildNotificationEmail({
      organizationName: env.appName,
      title: `Your Basic plan ends ${stage.statusLabel}`,
      recipientName: recipient,
      message: tpl.message,
    });

    const contacts = [
      { channel: NotificationChannel.EMAIL, contact: owner?.email || ws.ownerEmail },
      { channel: NotificationChannel.WHATSAPP, contact: owner?.phone },
    ];
    for (const { channel, contact } of contacts) {
      if (!contact) continue;
      const res = await enqueueNotification({
        workspaceId: ws._id,
        // Alerts belong to a module, and a paid plan always includes School.
        module: "school",
        // The expiry is part of the key, so each renewed term gets its own reminders.
        eventId: `sub:${expiresAt.toISOString()}:${stage.stageKey}:${channel}`,
        type: NotificationType.SUBSCRIPTION_REMINDER,
        recipient,
        contact,
        message: tpl.message,
        channel,
        scheduledFor: now,
        ...(channel === NotificationChannel.EMAIL
          ? { subject: email.subject, htmlBody: email.html }
          : { templateName: tpl.templateName, templateParams: tpl.templateParams }),
        sourceType: "subscription",
        sourceId: ws._id,
        stageKey: stage.stageKey,
      });
      if (res.queued) queued += 1;
    }
  }

  return { checked: workspaces.length, queued };
};

export const scheduleSubscriptionRemindersJob = () => {
  if (!env.cronEnabled) {
    return;
  }

  cron.schedule("*/5 * * * *", async () => {
    try {
      await queueSubscriptionRemindersJob();
    } catch (error) {
      console.error("[Subscription Reminders Job] Failed:", error instanceof Error ? error.message : error);
    }
  });
};
