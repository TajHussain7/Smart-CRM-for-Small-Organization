import { RenderedEmailTemplate } from "../email.types";
import { escapeHtml, renderEmailLayout } from "./layout";

export interface WelcomeTemplateInput {
  name: string;
  businessName: string;
  email: string;
  appName: string;
  companyLogoUrl?: string;
  supportEmail: string;
  dashboardUrl: string;
}

export const buildWelcomeEmail = (
  input: WelcomeTemplateInput
): RenderedEmailTemplate => {
  const safeName = escapeHtml(input.name || "there");
  const safeBusiness = escapeHtml(input.businessName || "Your Organization");
  const safeEmail = escapeHtml(input.email);
  const safeAppName = escapeHtml(input.appName);
  const safeDashboardUrl = escapeHtml(input.dashboardUrl);

  const bodyHtml = `
    <p style="margin:0 0 16px 0;font-size:15px;line-height:24px;color:#374151;">
      Hi <strong>${safeName}</strong>,
    </p>
    <p style="margin:0 0 22px 0;font-size:15px;line-height:24px;color:#484b60;">
      Your email address has been verified and your workspace <strong>${safeBusiness}</strong> is ready to go. Welcome to <strong>${safeAppName}</strong> — everything you need to manage your organization is now in one connected place.
    </p>

    <!-- Included Modules Grid -->
    <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:0 0 24px 0;">
      <tr>
        <td class="feature-col" width="33%" valign="top" style="padding:0 6px 0 0;">
          <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background-color:#f4f8ff;border:1px solid #dbe6fb;border-radius:10px;">
            <tr>
              <td style="padding:14px;">
                <div style="font-size:13px;font-weight:700;color:#064bcb;margin-bottom:4px;">School</div>
                <div style="font-size:12px;line-height:17px;color:#4b5563;">Students, admissions, fees, attendance &amp; timetables.</div>
              </td>
            </tr>
          </table>
        </td>
        <td class="feature-col" width="33%" valign="top" style="padding:0 3px;">
          <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background-color:#f4f8ff;border:1px solid #dbe6fb;border-radius:10px;">
            <tr>
              <td style="padding:14px;">
                <div style="font-size:13px;font-weight:700;color:#064bcb;margin-bottom:4px;">Gym</div>
                <div style="font-size:12px;line-height:17px;color:#4b5563;">Student training sessions, renewals &amp; reports.</div>
              </td>
            </tr>
          </table>
        </td>
        <td class="feature-col" width="33%" valign="top" style="padding:0 0 0 6px;">
          <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background-color:#f4f8ff;border:1px solid #dbe6fb;border-radius:10px;">
            <tr>
              <td style="padding:14px;">
                <div style="font-size:13px;font-weight:700;color:#064bcb;margin-bottom:4px;">Barber</div>
                <div style="font-size:12px;line-height:17px;color:#4b5563;">Clients, appointments, services &amp; payments.</div>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>

    <!-- Quick Start Checklist -->
    <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background-color:#fafbfe;border:1px solid #e5eaf3;border-radius:12px;margin:0 0 26px 0;">
      <tr>
        <td style="padding:20px 22px;">
          <div style="font-size:13px;font-weight:700;color:#111827;margin-bottom:12px;">Quick steps to get started</div>
          <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
            <tr>
              <td width="24" valign="top" style="color:#15803d;font-size:14px;font-weight:700;padding-bottom:8px;">&#10003;</td>
              <td style="font-size:13px;line-height:20px;color:#374151;padding-bottom:8px;">Add your first students and teachers from the School dashboard.</td>
            </tr>
            <tr>
              <td width="24" valign="top" style="color:#15803d;font-size:14px;font-weight:700;padding-bottom:8px;">&#10003;</td>
              <td style="font-size:13px;line-height:20px;color:#374151;padding-bottom:8px;">Set up class schedules, fee invoices, and payment tracking.</td>
            </tr>
            <tr>
              <td width="24" valign="top" style="color:#15803d;font-size:14px;font-weight:700;">&#10003;</td>
              <td style="font-size:13px;line-height:20px;color:#374151;">Enable Gym sessions and Barber appointments whenever you&rsquo;re ready.</td>
            </tr>
          </table>
        </td>
      </tr>
    </table>

    <!-- CTA Button -->
    <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 22px 0;">
      <tr>
        <td align="center" style="border-radius:10px;background-color:#064bcb;">
          <a class="cta-btn" href="${safeDashboardUrl}" target="_blank" style="display:inline-block;padding:14px 28px;font-size:14px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:10px;background-color:#064bcb;">
            Open Your Workspace &rarr;
          </a>
        </td>
      </tr>
    </table>

    <p style="margin:0;font-size:12px;line-height:19px;color:#68758b;">
      Signed up with <strong style="color:#374151;">${safeEmail}</strong>. If the button doesn&rsquo;t work, copy and paste this link into your browser:<br />
      <a href="${safeDashboardUrl}" style="color:#064bcb;word-break:break-all;">${safeDashboardUrl}</a>
    </p>
  `;

  const text = [
    `Welcome to ${input.appName}, ${input.name || "there"}!`,
    ``,
    `Your email (${input.email}) has been verified and your workspace "${input.businessName || "Your Organization"}" is now active.`,
    ``,
    `What's included:`,
    `- School: Students, admissions, fees, attendance & timetables`,
    `- Gym: Student training sessions, renewals & reports`,
    `- Barber: Clients, appointments, services & payments`,
    ``,
    `Quick steps to get started:`,
    `1. Add your first students and teachers from the School dashboard.`,
    `2. Set up class schedules, fee invoices, and payment tracking.`,
    `3. Manage Gym sessions and Barber appointments from one place.`,
    ``,
    `Open your workspace: ${input.dashboardUrl}`,
    ``,
    `Need help? Contact ${input.supportEmail}.`,
    `© ${new Date().getFullYear()} ${input.appName}`,
  ].join("\n");

  return {
    subject: `Welcome to ${input.appName} — ${input.businessName || "Your workspace"} is ready`,
    html: renderEmailLayout({
      appName: input.appName,
      companyLogoUrl: input.companyLogoUrl,
      supportEmail: input.supportEmail,
      preheader: `Welcome to ${input.appName}! Your workspace ${input.businessName || ""} is verified and ready.`,
      badgeText: "Account Verified",
      badgeTone: "success",
      heading: `Welcome to ${input.appName}!`,
      bodyHtml,
      footerNote: `You received this welcome email because you verified your account for ${input.businessName || input.appName}.`,
    }),
    text,
    category: "Welcome Email",
  };
};
