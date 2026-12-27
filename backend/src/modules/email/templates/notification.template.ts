const escapeHtml = (value: string): string =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

export interface NotificationEmailTemplateInput {
  organizationName: string;
  title: string;
  recipientName: string;
  message: string;
}

export function buildNotificationEmail(input: NotificationEmailTemplateInput): {
  subject: string;
  html: string;
  text: string;
} {
  const org = (input.organizationName || "Smart CRM").trim();
  const title = (input.title || "Notification").trim();
  const recipient = (input.recipientName || "Valued Contact").trim();
  const message = (input.message || "").trim();

  const subject = `${org} — ${title}`;
  const html = `<!DOCTYPE html>
<html lang="en">
  <body style="margin:0;padding:24px;background:#f4f6f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#111827;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:12px;border:1px solid #e5e7eb;overflow:hidden;">
      <tr>
        <td style="padding:20px 24px;background:#111827;color:#ffffff;">
          <div style="font-size:16px;font-weight:700;">${escapeHtml(org)}</div>
          <div style="font-size:13px;opacity:0.85;margin-top:4px;">${escapeHtml(title)}</div>
        </td>
      </tr>
      <tr>
        <td style="padding:24px;font-size:14px;line-height:1.6;color:#1f2937;">
          <p style="margin:0 0 12px;">Hello ${escapeHtml(recipient)},</p>
          <p style="margin:0 0 16px;">${escapeHtml(message)}</p>
          <p style="margin:24px 0 0;font-size:12px;color:#6b7280;">
            This is an automated notification from ${escapeHtml(org)} via Smart CRM.
          </p>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  const text = `${org} — ${title}\n\nHello ${recipient},\n\n${message}\n\nThis is an automated notification from ${org} via Smart CRM.`;

  return { subject, html, text };
}
