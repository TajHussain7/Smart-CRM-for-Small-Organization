import { NotificationChannel } from "../../common/constants/notificationChannel";
import { NotificationPayload, NotificationResult } from "./notification.types";
import { sendMockNotification } from "./mockNotification.service";
import {
  normalizePhoneNumber,
  isValidWhatsAppPhone,
} from "../../common/utils/phoneNormalize";
import { sanitizeTemplateParam } from "./whatsappTemplates";
import { sendEmail } from "../email/email.service";
import { buildNotificationEmail } from "../email/templates/notification.template";

const REQUEST_TIMEOUT_MS = 15_000;

/**
 * Send a notification via the official Meta WhatsApp Cloud API.
 * Uses approved Utility templates (required for business-initiated messages
 * outside the 24-hour customer service window).
 *
 * Requires env vars:
 *   - WHATSAPP_API_URL (default: https://graph.facebook.com/v21.0)
 *   - WHATSAPP_PHONE_NUMBER_ID
 *   - WHATSAPP_API_TOKEN
 *   - WHATSAPP_TEMPLATE_LANG (default: en_US)
 */
const sendWhatsAppNotification = async (
  payload: NotificationPayload
): Promise<NotificationResult> => {
  const apiUrl = (process.env.WHATSAPP_API_URL || "https://graph.facebook.com/v21.0")
    .trim()
    .replace(/\/+$/, "");
  const phoneNumberId = (process.env.WHATSAPP_PHONE_NUMBER_ID || "").trim();
  const token = (process.env.WHATSAPP_API_TOKEN || "").trim();
  const templateLang = (process.env.WHATSAPP_TEMPLATE_LANG || "en_US").trim();

  if (!phoneNumberId || !token) {
    return {
      success: false,
      error:
        "WhatsApp API credentials missing (WHATSAPP_PHONE_NUMBER_ID or WHATSAPP_API_TOKEN)",
    };
  }

  if (!isValidWhatsAppPhone(payload.to)) {
    return {
      success: false,
      error: `Invalid recipient WhatsApp number: ${payload.to}`,
    };
  }

  const normalizedTo = normalizePhoneNumber(payload.to);
  const url = `${apiUrl}/${phoneNumberId}/messages`;

  const bodyObj: Record<string, unknown> =
    payload.templateName && Array.isArray(payload.templateParams)
      ? {
          messaging_product: "whatsapp",
          to: normalizedTo,
          type: "template",
          template: {
            name: payload.templateName,
            language: { code: templateLang },
            components: [
              {
                type: "body",
                parameters: payload.templateParams.map((p) => ({
                  type: "text",
                  text: sanitizeTemplateParam(p),
                })),
              },
            ],
          },
        }
      : {
          messaging_product: "whatsapp",
          to: normalizedTo,
          type: "text",
          text: { body: payload.message },
        };

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(bodyObj),
      signal: controller.signal,
    });

    const data = (await response.json().catch(() => ({}))) as {
      messages?: { id: string }[];
      error?: { message?: string; code?: number; error_subcode?: number };
    };

    if (!response.ok || data.error) {
      const code = data.error?.code ? ` (code ${data.error.code})` : "";
      const errorMsg = `${data.error?.message ?? `HTTP ${response.status}`}${code}`;
      console.error(
        `[WhatsApp] Delivery failed for ${normalizedTo} (${payload.type}): ${errorMsg}`
      );
      return { success: false, error: errorMsg };
    }

    return {
      success: true,
      messageId: data.messages?.[0]?.id ?? "unknown",
    };
  } catch (err: unknown) {
    const message =
      err instanceof Error
        ? err.name === "AbortError"
          ? "WhatsApp API request timed out"
          : err.message
        : "Unknown error";
    console.error(`[WhatsApp] Request error for ${normalizedTo}: ${message}`);
    return { success: false, error: message };
  } finally {
    clearTimeout(timeout);
  }
};

const sendEmailNotification = async (
  payload: NotificationPayload
): Promise<NotificationResult> => {
  const email = (payload.to || "").trim().toLowerCase();
  if (!email || !email.includes("@")) {
    return {
      success: false,
      error: `Invalid recipient email address: ${payload.to}`,
    };
  }

  try {
    const fallback = buildNotificationEmail({
      organizationName: process.env.APP_NAME || "Smart CRM",
      title: payload.type,
      recipientName: payload.recipientName,
      message: payload.message,
    });

    const res = await sendEmail({
      to: email,
      subject: payload.subject || fallback.subject,
      html: payload.htmlBody || fallback.html,
      text: payload.message || fallback.text,
      category: `notification:${payload.type.toLowerCase().replace(/\s+/g, "_")}`,
    });

    return {
      success: true,
      messageId: res.messageId ?? "brevo-sent",
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Email delivery failed";
    console.error(`[Email] Delivery failed for ${email} (${payload.type}): ${message}`);
    return { success: false, error: message };
  }
};

/**
 * Main notification dispatcher — routes to the configured provider.
 * WHATSAPP_NOTIFICATION_PROVIDER defaults to "mock" so local/CI runs are always safe.
 * EMAIL_NOTIFICATION_PROVIDER can override email routing ("mock" | "brevo").
 */
export const sendNotification = async (
  payload: NotificationPayload
): Promise<NotificationResult> => {
  const waProvider = (process.env.WHATSAPP_NOTIFICATION_PROVIDER || "mock").trim().toLowerCase();

  if (payload.channel === NotificationChannel.WHATSAPP) {
    if (waProvider === "whatsapp") {
      return sendWhatsAppNotification(payload);
    }
    return sendMockNotification(payload);
  }

  if (payload.channel === NotificationChannel.EMAIL) {
    const emailProvider = (process.env.EMAIL_NOTIFICATION_PROVIDER || "").trim().toLowerCase();
    if (emailProvider === "brevo" || (!emailProvider && waProvider === "whatsapp")) {
      return sendEmailNotification(payload);
    }
    return sendMockNotification(payload);
  }

  return sendMockNotification(payload);
};
