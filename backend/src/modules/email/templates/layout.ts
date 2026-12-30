export const escapeHtml = (value: string): string =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

export interface EmailLayoutOptions {
  appName: string;
  companyLogoUrl?: string;
  supportEmail: string;
  preheader: string;
  badgeText: string;
  badgeTone?: "brand" | "warning" | "success";
  heading: string;
  bodyHtml: string;
  footerNote?: string;
}

const badgePalette = {
  brand: { bg: "#eef4ff", text: "#064bcb", border: "#c7dbff" },
  warning: { bg: "#fffbeb", text: "#92400e", border: "#fde68a" },
  success: { bg: "#f0fdf4", text: "#166534", border: "#bbf7d0" },
};

/**
 * Shared responsive email layout shell using Smart CRM's visual identity:
 * - Primary brand blue: #064bcb
 * - Deep navy gradient: #123b8a -> #09265b
 * - Table-based layout with inline CSS for Gmail, Outlook, Apple Mail & mobile clients.
 */
export const renderEmailLayout = (options: EmailLayoutOptions): string => {
  const safeAppName = escapeHtml(options.appName);
  const safeSupportEmail = escapeHtml(options.supportEmail);
  const safePreheader = escapeHtml(options.preheader);
  const safeBadge = escapeHtml(options.badgeText);
  const safeHeading = escapeHtml(options.heading);
  const safeFooterNote = escapeHtml(
    options.footerNote ||
      `This is an automated security and account notification from ${options.appName}. Please do not share one-time codes with anyone.`
  );
  const year = new Date().getFullYear();
  const palette = badgePalette[options.badgeTone || "brand"];

  const logoBlock = options.companyLogoUrl
    ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="48" height="48" bgcolor="#ffffff" style="width:48px;height:48px;border-radius:10px;background-color:#ffffff;border:1px solid #d7dfec;border-collapse:separate;overflow:hidden;">
         <tr>
           <td align="center" valign="middle" width="48" height="48" bgcolor="#ffffff" style="width:48px;height:48px;padding:4px;background-color:#ffffff;border-radius:10px;line-height:0;font-size:0;">
             <img src="${escapeHtml(options.companyLogoUrl)}" alt="${safeAppName}" width="40" height="38" style="display:block;width:40px;height:38px;max-width:40px;max-height:38px;border:0;outline:none;text-decoration:none;border-radius:6px;" />
           </td>
         </tr>
       </table>`
    : `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="48" height="48" style="width:48px;height:48px;border-radius:10px;background-color:rgba(255,255,255,0.16);border:1px solid rgba(255,255,255,0.28);">
         <tr>
           <td align="center" valign="middle" style="font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:15px;font-weight:800;letter-spacing:-0.5px;color:#ffffff;line-height:1;">SC</td>
         </tr>
       </table>`;

  return `<!DOCTYPE html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta http-equiv="X-UA-Compatible" content="IE=edge" />
  <meta name="color-scheme" content="light" />
  <meta name="supported-color-schemes" content="light" />
  <title>${safeHeading} — ${safeAppName}</title>
  <style>
    @media only screen and (max-width: 620px) {
      .email-container { width: 100% !important; }
      .email-padding { padding-left: 20px !important; padding-right: 20px !important; }
      .email-header-pad { padding: 24px 20px !important; }
      .email-heading { font-size: 22px !important; line-height: 28px !important; }
      .otp-code { font-size: 28px !important; letter-spacing: 6px !important; }
      .feature-col { display: block !important; width: 100% !important; padding: 0 0 12px 0 !important; }
      .cta-btn { display: block !important; width: 100% !important; text-align: center !important; box-sizing: border-box !important; }
    }
  </style>
</head>
<body style="margin:0;padding:0;background-color:#f2f5fa;font-family:'Segoe UI',Roboto,-apple-system,BlinkMacSystemFont,Helvetica,Arial,sans-serif;color:#1f2937;-webkit-font-smoothing:antialiased;">
  <!-- Preheader (hidden preview text) -->
  <div style="display:none;font-size:1px;color:#f2f5fa;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;mso-hide:all;">
    ${safePreheader}&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;
  </div>

  <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background-color:#f2f5fa;width:100%;">
    <tr>
      <td align="center" style="padding:32px 12px;">
        <table role="presentation" class="email-container" cellpadding="0" cellspacing="0" border="0" width="600" style="width:600px;max-width:600px;background-color:#ffffff;border:1px solid #d7dfec;border-radius:16px;overflow:hidden;box-shadow:0 8px 28px rgba(18,59,138,0.08);">
          <!-- Brand Header -->
          <tr>
            <td class="email-header-pad" style="background-color:#0e3276;background-image:linear-gradient(135deg,#123b8a 0%,#064bcb 60%,#09265b 100%);padding:28px 36px;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
                <tr>
                  <td align="left" valign="middle">
                    <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                      <tr>
                        <td valign="middle" style="padding-right:12px;">
                          ${logoBlock}
                        </td>
                        <td valign="middle">
                          <div style="font-size:20px;font-weight:700;color:#ffffff;letter-spacing:-0.4px;line-height:22px;">${safeAppName}</div>
                          <div style="font-size:11px;font-weight:500;color:#bfd5ff;letter-spacing:0.4px;line-height:16px;">School, Gym &amp; Barber Workspace</div>
                        </td>
                      </tr>
                    </table>
                  </td>
                  <td align="right" valign="middle" style="font-size:11px;font-weight:600;letter-spacing:1px;text-transform:uppercase;color:#cfe0ff;">
                    One Workspace
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Main Content -->
          <tr>
            <td class="email-padding" style="padding:36px 36px 28px 36px;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-bottom:18px;">
                <tr>
                  <td style="background-color:${palette.bg};border:1px solid ${palette.border};color:${palette.text};border-radius:999px;padding:5px 12px;font-size:11px;font-weight:700;letter-spacing:0.8px;text-transform:uppercase;">
                    ${safeBadge}
                  </td>
                </tr>
              </table>

              <h1 class="email-heading" style="margin:0 0 14px 0;font-size:26px;font-weight:700;color:#111827;letter-spacing:-0.5px;line-height:32px;">
                ${safeHeading}
              </h1>

              ${options.bodyHtml}
            </td>
          </tr>

          <!-- Divider -->
          <tr>
            <td class="email-padding" style="padding:0 36px;">
              <div style="height:1px;background-color:#e5eaf3;font-size:0;line-height:0;">&nbsp;</div>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td class="email-padding" style="padding:24px 36px 30px 36px;background-color:#fafbfe;">
              <p style="margin:0 0 10px 0;font-size:12px;line-height:19px;color:#68758b;">
                ${safeFooterNote}
              </p>
              <p style="margin:0 0 12px 0;font-size:12px;line-height:18px;color:#68758b;">
                Need help? Contact us at
                <a href="mailto:${safeSupportEmail}" style="color:#064bcb;font-weight:600;text-decoration:none;">${safeSupportEmail}</a>.
              </p>
              <p style="margin:0;font-size:11px;line-height:16px;color:#94a3b8;">
                &copy; ${year} ${safeAppName} &middot; Built for small organizations. All rights reserved.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
};
