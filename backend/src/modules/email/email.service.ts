import { env } from "../../config/env";
import { AppError } from "../../common/errors";
import { EmailMessage, EmailSender, EmailSendResult } from "./email.types";
import {
  buildVerificationOtpEmail,
  buildPasswordResetOtpEmail,
  buildWelcomeEmail,
  buildEmailChangeOtpEmail,
} from "./templates";

const BREVO_SEND_EMAIL_URL = "https://api.brevo.com/v3/smtp/email";
const REQUEST_TIMEOUT_MS = 15_000;

export const getSender = (): EmailSender => ({
  address: env.brevoSenderEmail,
  name: env.brevoSenderName,
});

interface BrevoSendResponse {
  messageId?: string;
  messageIds?: string[];
  message?: string;
  code?: string;
}

/**
 * Low-level email sender using Brevo's transactional HTTPS REST API (v3).
 * Uses port 443 HTTPS instead of SMTP so it works reliably on Render free tier.
 * Never logs credentials, API keys, or OTP codes.
 */
export const sendEmail = async (message: EmailMessage): Promise<EmailSendResult> => {
  const apiKey = env.brevoApiKey;
  const sender = getSender();

  if (!apiKey || !sender.address) {
    throw new AppError(
      "Email service is not configured yet. Please contact the administrator.",
      503,
      true,
      "EMAIL_SERVICE_UNAVAILABLE"
    );
  }

  const payload: Record<string, unknown> = {
    sender: {
      name: sender.name,
      email: sender.address,
    },
    to: [{ email: message.to }],
    subject: message.subject,
    htmlContent: message.html,
    textContent: message.text,
  };

  if (message.category) {
    payload.tags = [message.category];
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(BREVO_SEND_EMAIL_URL, {
      method: "POST",
      headers: {
        "api-key": apiKey,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    const data = (await response.json().catch(() => ({}))) as BrevoSendResponse;

    if (!response.ok) {
      const reason = data?.message || data?.code || `HTTP ${response.status}`;
      console.error(
        `[EmailService] Brevo delivery failed (category="${message.category || "general"}", status=${response.status}): ${reason}`
      );
      throw new AppError(
        "We could not send the email right now. Please try again in a moment.",
        503,
        true,
        "EMAIL_DELIVERY_FAILED"
      );
    }

    const messageId =
      data?.messageId || (Array.isArray(data?.messageIds) ? data.messageIds[0] : undefined);

    return {
      messageId,
      accepted: [message.to],
      rejected: [],
    };
  } catch (err) {
    if (err instanceof AppError) {
      throw err;
    }
    const safeError =
      err instanceof Error
        ? err.name === "AbortError"
          ? "Request timed out"
          : err.message
        : "Unknown network error";
    console.error(
      `[EmailService] Brevo request failed (category="${message.category || "general"}"): ${safeError}`
    );
    throw new AppError(
      "We could not send the email right now. Please try again in a moment.",
      503,
      true,
      "EMAIL_DELIVERY_FAILED"
    );
  } finally {
    clearTimeout(timeout);
  }
};

export const sendVerificationOtpEmail = async (params: {
  to: string;
  name: string;
  otp: string;
  expiresInMinutes: number;
  businessName?: string;
}): Promise<EmailSendResult> => {
  const template = buildVerificationOtpEmail({
    name: params.name,
    otp: params.otp,
    expiresInMinutes: params.expiresInMinutes,
    businessName: params.businessName,
    appName: env.appName,
    companyLogoUrl: env.companyLogoUrl,
    supportEmail: env.supportEmail,
  });

  return sendEmail({
    to: params.to,
    subject: template.subject,
    html: template.html,
    text: template.text,
    category: template.category,
  });
};

export const sendPasswordResetOtpEmail = async (params: {
  to: string;
  name: string;
  otp: string;
  expiresInMinutes: number;
}): Promise<EmailSendResult> => {
  const template = buildPasswordResetOtpEmail({
    name: params.name,
    otp: params.otp,
    expiresInMinutes: params.expiresInMinutes,
    appName: env.appName,
    companyLogoUrl: env.companyLogoUrl,
    supportEmail: env.supportEmail,
  });

  return sendEmail({
    to: params.to,
    subject: template.subject,
    html: template.html,
    text: template.text,
    category: template.category,
  });
};

export const sendEmailChangeOtpEmail = async (params: {
  to: string;
  name: string;
  otp: string;
  expiresInMinutes: number;
}): Promise<EmailSendResult> => {
  const template = buildEmailChangeOtpEmail({
    name: params.name,
    newEmail: params.to,
    otp: params.otp,
    expiresInMinutes: params.expiresInMinutes,
    appName: env.appName,
    companyLogoUrl: env.companyLogoUrl,
    supportEmail: env.supportEmail,
  });

  return sendEmail({
    to: params.to,
    subject: template.subject,
    html: template.html,
    text: template.text,
    category: template.category,
  });
};

export const sendWelcomeEmail = async (params: {
  to: string;
  name: string;
  businessName: string;
}): Promise<EmailSendResult> => {
  const isLocal = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(env.frontendUrl);
  const publicBaseUrl = isLocal ? env.productionFrontendUrl : env.frontendUrl;
  const dashboardUrl = `${publicBaseUrl}/#school-dashboard`;
  const template = buildWelcomeEmail({
    name: params.name,
    businessName: params.businessName,
    email: params.to,
    appName: env.appName,
    companyLogoUrl: env.companyLogoUrl,
    supportEmail: env.supportEmail,
    dashboardUrl,
  });

  return sendEmail({
    to: params.to,
    subject: template.subject,
    html: template.html,
    text: template.text,
    category: template.category,
  });
};
