import { NotificationPayload, NotificationResult } from "./notification.types";

export const sendMockNotification = async (
  _payload: NotificationPayload
): Promise<NotificationResult> => {
  const messageId = `mock-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  return { success: true, messageId };
};
