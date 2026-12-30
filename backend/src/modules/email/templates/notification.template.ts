import { env } from "../../../config/env";
import { escapeHtml, renderEmailLayout } from "./layout";

export interface NotificationEmailTemplateInput {
  organizationName: string;
  title: string;
  recipientName: string;
  message: string;
  companyLogoUrl?: string;
  supportEmail?: string;
}

export function buildNotificationEmail(input: NotificationEmailTemplateInput): {
  subject: string;
  html: string;
  text: string;
} {
  const org = (input.organizationName || env.appName || "Smart CRM").trim();
  const title = (input.title || "Notification").trim();
  const recipient = (input.recipientName || "Valued Contact").trim();
  const message = (input.message || "").trim();
  const supportEmail = input.supportEmail || env.supportEmail;
  const companyLogoUrl = input.companyLogoUrl || env.companyLogoUrl;

  const subject = `${org} — ${title}`;
  const bodyHtml = `
    <p style="margin:0 0 16px 0;font-size:15px;line-height:24px;color:#374151;">
      Hello <strong>${escapeHtml(recipient)}</strong>,
    </p>
    <p style="margin:0 0 18px 0;font-size:15px;line-height:24px;color:#484b60;">
      ${escapeHtml(message)}
    </p>
  `;

  const html = renderEmailLayout({
    appName: org,
    companyLogoUrl,
    supportEmail,
    preheader: message.slice(0, 120),
    badgeText: "Notification",
    badgeTone: "brand",
    heading: title,
    bodyHtml,
    footerNote: `This is an automated notification from ${org} via ${env.appName}.`,
  });

  const text = `${org} — ${title}\n\nHello ${recipient},\n\n${message}\n\nThis is an automated notification from ${org} via ${env.appName}.\nNeed help? Contact ${supportEmail}.`;

  return { subject, html, text };
}
