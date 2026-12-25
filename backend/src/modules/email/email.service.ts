import Nodemailer, { Transporter } from "nodemailer";
import { MailtrapTransport } from "mailtrap";
import { env } from "../../config/env";
import { AppError } from "../../common/errors";
import { EmailMessage, EmailSender, EmailSendResult } from "./email.types";
import {
  buildVerificationOtpEmail,
  buildPasswordResetOtpEmail,
  buildWelcomeEmail,
} from "./templates";

let cachedToken = "";
let cachedTransport: Transporter | null = null;

export const getSender = (): EmailSender => ({
  address: env.mailtrapSenderEmail,
  name: env.mailtrapSenderName,
});

const getTransport = (): Transporter => {
  const token = env.mailtrapApiToken;
  if (!token) {
    throw new AppError(
      "Email service is not configured yet. Please contact the administrator.",
      503,
      true,
      "EMAIL_SERVICE_UNAVAILABLE"
    );
  }

  if (!cachedTransport || cachedToken !== token) {
    cachedToken = token;
    cachedTransport = Nodemailer.createTransport(
      MailtrapTransport({
        token,
      })
    ) as unknown as Transporter;
  }

  return cachedTransport;
};

/**
 * Low-level email sender using Nodemailer + MailtrapTransport.
 * Never logs credentials, tokens, or OTP codes.
 */
export const sendEmail = async (message: EmailMessage): Promise<EmailSendResult> => {
  const transport = getTransport();
  const sender = getSender();

  try {
    const mailOptions: Record<string, unknown> = {
      from: sender,
      to: message.to,
      subject: message.subject,
      html: message.html,
      text: message.text,
    };

    if (message.category) {
      mailOptions.category = message.category;
    }

    const info = await transport.sendMail(mailOptions);
    const accepted = Array.isArray(info?.accepted) ? info.accepted.map(String) : [];
    const rejected = Array.isArray(info?.rejected) ? info.rejected.map(String) : [];

    return {
      messageId: info?.messageId,
      accepted,
      rejected,
    };
  } catch (err) {
    const safeError = err instanceof Error ? err.message : "Unknown mail transport error";
    console.error(`[EmailService] Delivery failed (category="${message.category || "general"}"): ${safeError}`);
    throw new AppError(
      "We could not send the email right now. Please try again in a moment.",
      503,
      true,
      "EMAIL_DELIVERY_FAILED"
    );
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

export const sendWelcomeEmail = async (params: {
  to: string;
  name: string;
  businessName: string;
}): Promise<EmailSendResult> => {
  const dashboardUrl = `${env.frontendUrl}/#school-dashboard`;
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
