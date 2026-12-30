import { RenderedEmailTemplate } from "../email.types";
import { escapeHtml, renderEmailLayout } from "./layout";

export interface EmailChangeOtpTemplateInput {
  name: string;
  newEmail: string;
  otp: string;
  expiresInMinutes: number;
  appName: string;
  companyLogoUrl?: string;
  supportEmail: string;
}

export const buildEmailChangeOtpEmail = (
  input: EmailChangeOtpTemplateInput
): RenderedEmailTemplate => {
  const safeName = escapeHtml(input.name || "there");
  const safeNewEmail = escapeHtml(input.newEmail);
  const safeOtp = escapeHtml(input.otp);
  const expiryLabel = `${input.expiresInMinutes} minute${input.expiresInMinutes === 1 ? "" : "s"}`;

  const bodyHtml = `
    <p style="margin:0 0 16px 0;font-size:15px;line-height:24px;color:#374151;">
      Hi <strong>${safeName}</strong>,
    </p>
    <p style="margin:0 0 24px 0;font-size:15px;line-height:24px;color:#484b60;">
      We received a request to update the email address on your <strong>${escapeHtml(input.appName)}</strong> account to <strong>${safeNewEmail}</strong>. Enter the verification code below to confirm this change:
    </p>

    <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:0 0 24px 0;">
      <tr>
        <td align="center" style="background-color:#f4f8ff;border:1.5px solid #bfd5ff;border-radius:12px;padding:24px 16px;">
          <div style="font-size:11px;font-weight:700;letter-spacing:1.6px;text-transform:uppercase;color:#064bcb;margin-bottom:10px;">
            Email Change Code
          </div>
          <div class="otp-code" style="font-family:'SFMono-Regular',Consolas,'Liberation Mono',Menlo,Courier,monospace;font-size:36px;font-weight:800;letter-spacing:10px;color:#09265b;line-height:42px;padding-left:10px;">
            ${safeOtp}
          </div>
          <div style="margin-top:12px;font-size:13px;color:#4b5563;">
            This code expires in <strong style="color:#064bcb;">${expiryLabel}</strong>.
          </div>
        </td>
      </tr>
    </table>

    <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:0 0 12px 0;">
      <tr>
        <td style="background-color:#f9fbff;border-left:3px solid #064bcb;border-radius:0 8px 8px 0;padding:14px 16px;">
          <p style="margin:0;font-size:13px;line-height:20px;color:#484b60;">
            <strong style="color:#1f2937;">Security notice:</strong> Your existing email address will remain unchanged until you enter this code. Never share this code with anyone.
          </p>
        </td>
      </tr>
    </table>

    <p style="margin:18px 0 0 0;font-size:13px;line-height:21px;color:#68758b;">
      If you did not request this email change, you can safely ignore this message.
    </p>
  `;

  const text = [
    `Hi ${input.name || "there"},`,
    ``,
    `We received a request to update the email address on your ${input.appName} account to ${input.newEmail}.`,
    `Use the following verification code to confirm this change:`,
    ``,
    `Verification Code: ${input.otp}`,
    ``,
    `This code expires in ${expiryLabel}.`,
    `Your existing email address remains unchanged until verification completes.`,
    ``,
    `If you did not request this change, you can safely ignore this email.`,
    ``,
    `Need help? Contact ${input.supportEmail}.`,
    `© ${new Date().getFullYear()} ${input.appName}`,
  ].join("\n");

  return {
    subject: `${input.otp} is your ${input.appName} email change code`,
    html: renderEmailLayout({
      appName: input.appName,
      companyLogoUrl: input.companyLogoUrl,
      supportEmail: input.supportEmail,
      preheader: `Your ${input.appName} email change code is ${input.otp}. It expires in ${expiryLabel}.`,
      badgeText: "Email Change Verification",
      badgeTone: "brand",
      heading: "Confirm your new email",
      bodyHtml,
    }),
    text,
    category: "Email Change OTP",
  };
};
