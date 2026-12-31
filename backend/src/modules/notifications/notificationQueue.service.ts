import { Types } from "mongoose";
import { Notification, NotificationSourceType } from "./notification.model";
import { NotificationType } from "../../common/constants/notificationType";
import { NotificationChannel } from "../../common/constants/notificationChannel";
import { NotificationStatus } from "../../common/constants/notificationStatus";
import {
  normalizePhoneNumber,
  isValidWhatsAppPhone,
} from "../../common/utils/phoneNormalize";

export interface EnqueueNotificationInput {
  workspaceId: string | Types.ObjectId;
  module: "school" | "gym" | "barber";
  eventId: string;
  type: NotificationType;
  recipient: string;
  contact: string;
  message: string;
  channel: NotificationChannel;
  scheduledFor?: Date;
  templateName?: string;
  templateParams?: string[];
  subject?: string;
  htmlBody?: string;
  sourceType?: NotificationSourceType;
  sourceId?: string | Types.ObjectId;
  stageKey?: string;
}

/**
 * Idempotently enqueues a notification using $setOnInsert.
 * If a notification with the same (workspaceId, eventId) already exists
 * (whether PENDING, PROCESSING, SENT, FAILED, or CANCELLED), it is NOT
 * overwritten — preventing duplicate sends.
 */
export async function enqueueNotification(
  input: EnqueueNotificationInput
): Promise<{ queued: boolean; contact: string; reason?: string }> {
  let contact = (input.contact || "").trim();

  if (input.channel === NotificationChannel.WHATSAPP) {
    if (!isValidWhatsAppPhone(contact)) {
      return {
        queued: false,
        contact,
        reason: `Invalid WhatsApp phone number: "${input.contact}"`,
      };
    }
    contact = normalizePhoneNumber(contact);
  } else if (input.channel === NotificationChannel.EMAIL) {
    contact = contact.toLowerCase();
    if (!contact || !contact.includes("@")) {
      return {
        queued: false,
        contact,
        reason: `Invalid email address: "${input.contact}"`,
      };
    }
  }

  const updateSetOnInsert = {
    workspaceId: input.workspaceId,
    module: input.module,
    eventId: input.eventId,
    type: input.type,
    recipient: input.recipient.trim(),
    contact,
    message: input.message,
    channel: input.channel,
    status: NotificationStatus.PENDING,
    read: false,
    retryCount: 0,
    scheduledFor: input.scheduledFor ?? new Date(),
    templateName: input.templateName,
    templateParams: input.templateParams,
    subject: input.subject,
    htmlBody: input.htmlBody,
    sourceType: input.sourceType,
    sourceId: input.sourceId,
    stageKey: input.stageKey,
  };

  try {
    await Notification.findOneAndUpdate(
      { workspaceId: input.workspaceId, eventId: input.eventId },
      { $setOnInsert: updateSetOnInsert },
      { upsert: true, new: true }
    );
    return { queued: true, contact };
  } catch (err: unknown) {
    const mongoErr = err as { code?: number };
    // Concurrent insert hit the unique (workspaceId, eventId) index — safe to ignore
    if (mongoErr?.code === 11000) {
      return { queued: false, contact, reason: "Duplicate eventId" };
    }
    throw err;
  }
}

/**
 * Cancels all PENDING notifications matching a source record.
 */
export async function cancelPendingNotifications(
  workspaceId: string | Types.ObjectId,
  sourceType: NotificationSourceType,
  sourceId: string | Types.ObjectId | Types.ObjectId[],
  reason = "Cancelled because source record changed"
): Promise<number> {
  const result = await Notification.updateMany(
    {
      workspaceId,
      sourceType,
      sourceId: Array.isArray(sourceId) ? { $in: sourceId } : sourceId,
      status: NotificationStatus.PENDING,
    },
    {
      $set: {
        status: NotificationStatus.CANCELLED,
        lastError: reason,
        lockedAt: undefined,
      },
    }
  );
  return result.modifiedCount ?? 0;
}
