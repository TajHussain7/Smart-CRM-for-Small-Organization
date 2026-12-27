import cron from "node-cron";
import { Workspace } from "../modules/workspaces/workspace.model";
import { Invoice } from "../modules/school/invoices/invoice.model";
import { InvoiceStatus } from "../common/constants/invoiceStatus";
import { NotificationType } from "../common/constants/notificationType";
import { NotificationChannel } from "../common/constants/notificationChannel";
import {
  getEffectiveNotificationSettings,
  isChannelEnabled,
} from "../modules/notifications/notificationSettings.model";
import { enqueueNotification } from "../modules/notifications/notificationQueue.service";
import { buildFeeReminderTemplate } from "../modules/notifications/whatsappTemplates";
import { buildNotificationEmail } from "../modules/email/templates/notification.template";
import {
  diffCalendarDaysInTimezone,
  formatDateDisplay,
  getAppTimezone,
} from "../common/utils/timezone";
import { env } from "../config/env";

interface PopulatedStudent {
  _id: { toString(): string };
  name: string;
  guardianName: string;
  guardianPhone?: string;
  guardianEmail?: string;
}

export const queueFeeRemindersJob = async (
  now: Date = new Date()
): Promise<{ checked: number; queued: number }> => {
  const timeZone = getAppTimezone();
  const workspaces = await Workspace.find({ schoolEnabled: true })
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
      NotificationType.FEE_REMINDER,
      NotificationChannel.WHATSAPP
    );
    const emailOn = isChannelEnabled(
      settings,
      NotificationType.FEE_REMINDER,
      NotificationChannel.EMAIL
    );
    if (!waOn && !emailOn) continue;

    const invoices = await Invoice.find({
      workspaceId,
      status: {
        $in: [InvoiceStatus.PENDING, InvoiceStatus.PARTIAL, InvoiceStatus.OVERDUE],
      },
    }).populate("studentId", "name guardianName guardianPhone guardianEmail");

    for (const inv of invoices) {
      checked += 1;
      const remaining = Math.max(0, (inv.amountDue ?? 0) - (inv.amountPaid ?? 0));
      if (remaining <= 0) continue;

      const student = inv.studentId as unknown as PopulatedStudent | null;
      if (!student || !student.name) continue;

      const daysUntilDue = diffCalendarDaysInTimezone(inv.dueDate, now, timeZone);

      let stageKey: string | null = null;
      let statusLabel = "";

      if (daysUntilDue >= 0 && settings.fees.daysBefore.includes(daysUntilDue)) {
        stageKey = `before:${daysUntilDue}d`;
        statusLabel =
          daysUntilDue === 0
            ? "Due Today"
            : `Due in ${daysUntilDue} day${daysUntilDue === 1 ? "" : "s"}`;
      } else if (
        (daysUntilDue < 0 || inv.status === InvoiceStatus.OVERDUE) &&
        settings.fees.overdueEnabled
      ) {
        stageKey = "overdue";
        statusLabel = "Overdue";
      }

      if (!stageKey) continue;

      const dueDateDisplay = formatDateDisplay(inv.dueDate, timeZone);
      const amountDisplay = `PKR ${remaining.toLocaleString("en-PK")}`;
      const tpl = buildFeeReminderTemplate({
        organizationName,
        guardianName: student.guardianName || "Guardian",
        studentName: student.name,
        invoiceNumber: inv.invoiceNumber,
        amountRemaining: amountDisplay,
        dueDate: dueDateDisplay,
        statusLabel,
      });

      if (waOn && student.guardianPhone) {
        const res = await enqueueNotification({
          workspaceId,
          module: "school",
          eventId: `fee:${inv._id.toString()}:${stageKey}:${NotificationChannel.WHATSAPP}`,
          type: NotificationType.FEE_REMINDER,
          recipient: student.guardianName || "Guardian",
          contact: student.guardianPhone,
          message: tpl.message,
          channel: NotificationChannel.WHATSAPP,
          scheduledFor: now,
          templateName: tpl.templateName,
          templateParams: tpl.templateParams,
          sourceType: "invoice",
          sourceId: inv._id,
          stageKey,
        });
        if (res.queued) queued += 1;
      }

      if (emailOn && student.guardianEmail) {
        const emailContent = buildNotificationEmail({
          organizationName,
          title: `Fee Reminder (${statusLabel}) — ${student.name}`,
          recipientName: student.guardianName || "Guardian",
          message: tpl.message,
        });
        const res = await enqueueNotification({
          workspaceId,
          module: "school",
          eventId: `fee:${inv._id.toString()}:${stageKey}:${NotificationChannel.EMAIL}`,
          type: NotificationType.FEE_REMINDER,
          recipient: student.guardianName || "Guardian",
          contact: student.guardianEmail,
          message: tpl.message,
          subject: emailContent.subject,
          htmlBody: emailContent.html,
          channel: NotificationChannel.EMAIL,
          scheduledFor: now,
          sourceType: "invoice",
          sourceId: inv._id,
          stageKey,
        });
        if (res.queued) queued += 1;
      }
    }
  }

  console.log(`[Fee Reminders Job] Checked=${checked} Queued=${queued}`);
  return { checked, queued };
};

export const scheduleFeeRemindersJob = () => {
  if (!env.cronEnabled) {
    console.log("[Fee Reminders Job] Skipping schedule (CRON_ENABLED=false or test env)");
    return;
  }

  cron.schedule(
    "0 9 * * *",
    async () => {
      try {
        await queueFeeRemindersJob();
      } catch (error) {
        console.error("[Fee Reminders Job] Failed:", error);
      }
    },
    { timezone: env.timezone }
  );

  console.log(`Fee reminders job scheduled (daily at 09:00 ${env.timezone})`);
};
