import cron from "node-cron";
import { Workspace } from "../modules/workspaces/workspace.model";
import { Member } from "../modules/school/gym/members/member.model";
import { NotificationType } from "../common/constants/notificationType";
import { NotificationChannel } from "../common/constants/notificationChannel";
import {
  getEffectiveNotificationSettings,
  isChannelEnabled,
} from "../modules/notifications/notificationSettings.model";
import { enqueueNotification } from "../modules/notifications/notificationQueue.service";
import { buildMembershipReminderTemplate } from "../modules/notifications/whatsappTemplates";
import { buildNotificationEmail } from "../modules/email/templates/notification.template";
import {
  diffCalendarDaysInTimezone,
  formatDateDisplay,
  getDateStringInTimezone,
  getAppTimezone,
} from "../common/utils/timezone";
import { env } from "../config/env";

export const queueMembershipRemindersJob = async (
  now: Date = new Date()
): Promise<{ checked: number; queued: number }> => {
  const timeZone = getAppTimezone();
  const workspaces = await Workspace.find({ gymEnabled: true })
    .select("_id name")
    .lean();

  let checked = 0;
  let queued = 0;

  for (const ws of workspaces) {
    const workspaceId = ws._id.toString();
    const organizationName = ws.name || "Smart CRM";
    const settings = await getEffectiveNotificationSettings(workspaceId);

    const waOn = isChannelEnabled(
      settings,
      NotificationType.MEMBERSHIP_REMINDER,
      NotificationChannel.WHATSAPP
    );
    const emailOn = isChannelEnabled(
      settings,
      NotificationType.MEMBERSHIP_REMINDER,
      NotificationChannel.EMAIL
    );
    if (!waOn && !emailOn) continue;

    const members = await Member.find({ workspaceId });

    for (const member of members) {
      checked += 1;
      const daysUntilExpiry = diffCalendarDaysInTimezone(
        member.expiryDate,
        now,
        timeZone
      );

      let stageKey: string | null = null;
      let statusLabel = "";

      if (
        daysUntilExpiry >= 0 &&
        settings.membership.daysBefore.includes(daysUntilExpiry)
      ) {
        stageKey = `before:${daysUntilExpiry}d`;
        statusLabel =
          daysUntilExpiry === 0
            ? "Expires Today"
            : `Expires in ${daysUntilExpiry} day${daysUntilExpiry === 1 ? "" : "s"}`;
      } else if (daysUntilExpiry < 0 && settings.membership.expiredEnabled) {
        stageKey = "expired";
        statusLabel = "Expired";
      }

      if (!stageKey) continue;

      const expiryKey = getDateStringInTimezone(member.expiryDate, timeZone);
      const expiryDisplay = formatDateDisplay(member.expiryDate, timeZone);
      const tpl = buildMembershipReminderTemplate({
        organizationName,
        memberName: member.name,
        plan: member.plan,
        expiryDate: expiryDisplay,
        statusLabel,
      });

      if (waOn && member.phone) {
        const res = await enqueueNotification({
          workspaceId,
          module: "gym",
          eventId: `mem:${member._id.toString()}:${expiryKey}:${stageKey}:${NotificationChannel.WHATSAPP}`,
          type: NotificationType.MEMBERSHIP_REMINDER,
          recipient: member.name,
          contact: member.phone,
          message: tpl.message,
          channel: NotificationChannel.WHATSAPP,
          scheduledFor: now,
          templateName: tpl.templateName,
          templateParams: tpl.templateParams,
          sourceType: "member",
          sourceId: member._id,
          stageKey,
        });
        if (res.queued) queued += 1;
      }

      if (emailOn && member.email) {
        const emailContent = buildNotificationEmail({
          organizationName,
          title: `Membership Reminder (${statusLabel})`,
          recipientName: member.name,
          message: tpl.message,
        });
        const res = await enqueueNotification({
          workspaceId,
          module: "gym",
          eventId: `mem:${member._id.toString()}:${expiryKey}:${stageKey}:${NotificationChannel.EMAIL}`,
          type: NotificationType.MEMBERSHIP_REMINDER,
          recipient: member.name,
          contact: member.email,
          message: tpl.message,
          subject: emailContent.subject,
          htmlBody: emailContent.html,
          channel: NotificationChannel.EMAIL,
          scheduledFor: now,
          sourceType: "member",
          sourceId: member._id,
          stageKey,
        });
        if (res.queued) queued += 1;
      }
    }
  }

  console.log(`[Membership Reminders Job] Checked=${checked} Queued=${queued}`);
  return { checked, queued };
};

export const scheduleMembershipRemindersJob = () => {
  if (!env.cronEnabled) {
    console.log(
      "[Membership Reminders Job] Skipping schedule (CRON_ENABLED=false or test env)"
    );
    return;
  }

  cron.schedule(
    "15 9 * * *",
    async () => {
      try {
        await queueMembershipRemindersJob();
      } catch (error) {
        console.error("[Membership Reminders Job] Failed:", error);
      }
    },
    { timezone: env.timezone }
  );

  console.log(
    `Membership reminders job scheduled (daily at 09:15 ${env.timezone})`
  );
};
