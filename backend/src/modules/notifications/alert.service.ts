import { workspaceAccess, allowedModules } from "../subscriptions/access";

async function scope(workspaceId: string, requested?: string) {
  const modules = allowedModules(await workspaceAccess(workspaceId));
  return { workspaceId, module: { $in: modules.filter(key => !requested || key === requested) } };
}

import { Notification } from "./notification.model";
import { NotificationStatus } from "../../common/constants/notificationStatus";
import { sendNotification } from "./notification.service";
import { NotFoundError } from "../../common/errors";

interface GetAlertsOptions {
  module?: "school" | "gym" | "barber";
  status?: NotificationStatus;
  read?: boolean;
  page?: number;
  limit?: number;
}

export const getAlerts = async (
  workspaceId: string,
  options: GetAlertsOptions = {}
) => {
  const { module, status, read, page = 1, limit = 20 } = options;

  const filter: Record<string, unknown> = await scope(workspaceId, module);
  if (status) filter.status = status;
  if (read !== undefined) filter.read = read;

  const skip = (page - 1) * limit;

  const [data, total] = await Promise.all([
    Notification.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Notification.countDocuments(filter),
  ]);

  return {
    data,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
};

export const getUnreadCount = async (workspaceId: string) => {
  return Notification.countDocuments({ ...await scope(workspaceId), read: false });
};

export const markAlertRead = async (workspaceId: string, alertId: string) => {
  const alert = await Notification.findOneAndUpdate(
    { _id: alertId, ...await scope(workspaceId) },
    { read: true },
    { new: true }
  );
  if (!alert) throw new NotFoundError("Alert not found");
  return alert;
};

export const markAllAlertsRead = async (workspaceId: string) => {
  await Notification.updateMany({ ...await scope(workspaceId), read: false }, { read: true });
};

export const retryAlert = async (workspaceId: string, alertId: string) => {
  const alert = await Notification.findOne({ _id: alertId, ...await scope(workspaceId) });
  if (!alert) throw new NotFoundError("Alert not found");

  if (alert.status === NotificationStatus.SENT) {
    return alert; // Already sent, nothing to retry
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
  } else {
    alert.status = NotificationStatus.FAILED;
    alert.lastError = result.error || "Manual retry failed";
  }

  return alert.save();
};

