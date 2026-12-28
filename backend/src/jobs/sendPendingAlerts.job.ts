import cron from "node-cron";
import { Notification, INotification } from "../modules/notifications/notification.model";
import {
  NotificationStatus,
  MAX_RETRY_COUNT,
  STUCK_PROCESSING_TIMEOUT_MS,
  RETRY_BACKOFF_MINUTES,
} from "../common/constants/notificationStatus";
import { sendNotification } from "../modules/notifications/notification.service";
import {
  getEffectiveNotificationSettings,
  isChannelEnabled,
} from "../modules/notifications/notificationSettings.model";
import { env } from "../config/env";

const BATCH_SIZE = 50;
let isProcessing = false;

/**
 * Recovers notifications stuck in PROCESSING (e.g., if the server crashed
 * or restarted mid-send on Render free tier).
 */
export const recoverStuckNotifications = async (now: Date = new Date()): Promise<number> => {
  const cutoff = new Date(now.getTime() - STUCK_PROCESSING_TIMEOUT_MS);
  const result = await Notification.updateMany(
    {
      status: NotificationStatus.PROCESSING,
      lockedAt: { $lte: cutoff },
    },
    {
      $set: {
        status: NotificationStatus.PENDING,
        lastError: "Recovered from stuck PROCESSING state",
      },
      $unset: { lockedAt: "" },
    }
  );
  const count = result.modifiedCount ?? 0;
  if (count > 0) {
    console.warn(`[Alerts Job] Recovered ${count} stuck PROCESSING alert(s)`);
  }
  return count;
};

/**
 * Atomically claims the next due PENDING notification so concurrent ticks
 * or workers never send the same message twice.
 */
const claimNextDueNotification = async (now: Date): Promise<INotification | null> => {
  return Notification.findOneAndUpdate(
    {
      status: NotificationStatus.PENDING,
      retryCount: { $lt: MAX_RETRY_COUNT },
      $or: [
        { scheduledFor: { $lte: now } },
        { scheduledFor: { $exists: false } },
        { scheduledFor: null },
      ],
    },
    {
      $set: {
        status: NotificationStatus.PROCESSING,
        lockedAt: now,
      },
    },
    {
      new: true,
      sort: { scheduledFor: 1, createdAt: 1 },
    }
  );
};

export const sendPendingAlertsJob = async (now: Date = new Date()): Promise<{
  recovered: number;
  processed: number;
  sent: number;
  retried: number;
  failed: number;
  cancelled: number;
}> => {
  const stats = {
    recovered: 0,
    processed: 0,
    sent: 0,
    retried: 0,
    failed: 0,
    cancelled: 0,
  };

  stats.recovered = await recoverStuckNotifications(now);

  // Cache workspace settings for the duration of this tick
  const settingsCache = new Map<string, Awaited<ReturnType<typeof getEffectiveNotificationSettings>>>();

  for (let i = 0; i < BATCH_SIZE; i++) {
    const alert = await claimNextDueNotification(now);
    if (!alert) break;

    stats.processed += 1;

    try {
      const wsId = alert.workspaceId.toString();
      let settings = settingsCache.get(wsId);
      if (!settings) {
        settings = await getEffectiveNotificationSettings(wsId);
        settingsCache.set(wsId, settings);
      }

      // Re-check channel switch right before sending (Requirement #4)
      if (!isChannelEnabled(settings, alert.type, alert.channel)) {
        alert.status = NotificationStatus.CANCELLED;
        alert.lockedAt = undefined;
        alert.lastError = `Cancelled: ${alert.channel} notifications disabled for ${alert.type}`;
        await alert.save();
        stats.cancelled += 1;
        continue;
      }

      const result = await sendNotification({
        to: alert.contact,
        channel: alert.channel,
        type: alert.type,
        message: alert.message,
        recipientName: alert.recipient,
        templateName: alert.templateName,
        templateParams: alert.templateParams,
        subject: alert.subject,
        htmlBody: alert.htmlBody,
      });

      alert.retryCount += 1;
      alert.lockedAt = undefined;

      if (result.success) {
        alert.status = NotificationStatus.SENT;
        alert.sentAt = new Date();
        alert.lastError = undefined;
        stats.sent += 1;
      } else {
        alert.lastError = result.error || "Unknown delivery failure";
        console.error(
          `[Alerts Job] Alert ${alert._id.toString()} (${alert.channel}/${alert.type}) failed (attempt ${alert.retryCount}/${MAX_RETRY_COUNT}): ${alert.lastError}`
        );
        if (alert.retryCount >= MAX_RETRY_COUNT) {
          alert.status = NotificationStatus.FAILED;
          stats.failed += 1;
        } else {
          const backoffIdx = Math.min(alert.retryCount - 1, RETRY_BACKOFF_MINUTES.length - 1);
          const backoffMs = RETRY_BACKOFF_MINUTES[backoffIdx] * 60 * 1000;
          alert.status = NotificationStatus.PENDING;
          alert.scheduledFor = new Date(now.getTime() + backoffMs);
          stats.retried += 1;
        }
      }
      await alert.save();
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : "Unexpected error";
      alert.retryCount += 1;
      alert.lockedAt = undefined;
      alert.lastError = errorMsg;
      console.error(
        `[Alerts Job] Alert ${alert._id.toString()} threw error (attempt ${alert.retryCount}/${MAX_RETRY_COUNT}): ${errorMsg}`
      );
      if (alert.retryCount >= MAX_RETRY_COUNT) {
        alert.status = NotificationStatus.FAILED;
        stats.failed += 1;
      } else {
        const backoffIdx = Math.min(alert.retryCount - 1, RETRY_BACKOFF_MINUTES.length - 1);
        const backoffMs = RETRY_BACKOFF_MINUTES[backoffIdx] * 60 * 1000;
        alert.status = NotificationStatus.PENDING;
        alert.scheduledFor = new Date(now.getTime() + backoffMs);
        stats.retried += 1;
      }
      await alert.save();
    }
  }

  if (stats.processed > 0) {
    console.log(
      `[Alerts Job] Processed=${stats.processed} Sent=${stats.sent} Retried=${stats.retried} Failed=${stats.failed} Cancelled=${stats.cancelled}`
    );
  }

  return stats;
};

export const schedulePendingAlertsJob = () => {
  if (!env.cronEnabled) {
    console.log("[Alerts Job] Skipping schedule (CRON_ENABLED=false or test env)");
    return;
  }

  cron.schedule("* * * * *", async () => {
    if (isProcessing) {
      console.log("[Alerts Job] Previous run still active, skipping tick");
      return;
    }
    isProcessing = true;
    try {
      await sendPendingAlertsJob();
    } catch (error) {
      console.error("[Alerts Job] Failed:", error);
    } finally {
      isProcessing = false;
    }
  });

  console.log("Pending alerts dispatcher scheduled (runs every 1 minute)");
};
