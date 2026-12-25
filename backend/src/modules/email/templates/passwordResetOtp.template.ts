import { RenderedEmailTemplate } from "../email.types";
import { escapeHtml, renderEmailLayout } from "./layout";

export interface PasswordResetOtpTemplateInput {
  name: string;
  otp: string;
  expiresInMinutes: number;
  appName: string;
  companyLogoUrl?: string;
  supportEmail: string;
}

export const buildPasswordResetOtpEmail = (
  input: PasswordResetOtpTemplateInput
): RenderedEmailTemplate => {
  const safeName = escapeHtml(input.name || "there");
  const safeOtp = escapeHtml(input.otp);
  const expiryLabel = `${input.expiresInMinutes} minute${input.expiresInMinutes === 1 ? "" : "s"}`;

  const bodyHtml = `
    <p style="margin:0 0 16px 0;font-size:15px;line-height:24px;color:#374151;">
      Hi <strong>${safeName}</strong>,
    </p>
    <p style="margin:0 0 24px 0;font-size:15px;line-height:24px;color:#484b60;">
      We received a request to reset the password for your <strong>${escapeHtml(input.appName)}</strong> account. Enter the one-time security code below to verify your identity and choose a new password:
    </p>

    <!-- Prominent Reset OTP Box -->
    <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:0 0 24px 0;">
      <tr>
        <td align="center" style="background-color:#fffbeb;border:1.5px solid #fcd34d;border-radius:12px;padding:24px 16px;">
          <div style="font-size:11px;font-weight:700;letter-spacing:1.6px;text-transform:uppercase;color:#92400e;margin-bottom:10px;">
            Password Reset Code
          </div>
          <div class="otp-code" style="font-family:'SFMono-Regular',Consolas,'Liberation Mono',Menlo,Courier,monospace;font-size:36px;font-weight:800;letter-spacing:10px;color:#78350f;line-height:42px;padding-left:10px;">
            ${safeOtp}
          </div>
          <div style="margin-top:12px;font-size:13px;color:#78350f;">
            Valid for <strong>${expiryLabel}</strong> &middot; Single use only
          </div>
        </td>
      </tr>
    </table>

    <!-- Security Warning -->
    <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:0 0 12px 0;">
      <tr>
        <td style="background-color:#fef2f2;border-left:3px solid #dc2626;border-radius:0 8px 8px 0;padding:14px 16px;">
          <p style="margin:0;font-size:13px;line-height:20px;color:#7f1d1d;">
            <strong>Didn&rsquo;t request this?</strong> Your current password has not been changed. Someone may have entered your email by mistake. You can safely ignore this message — do not share this code with anyone.
          </p>
        </td>
      </tr>
    </table>

    <p style="margin:18px 0 0 0;font-size:13px;line-height:21px;color:#68758b;">
      After resetting your password, you&rsquo;ll need to sign in again with your new credentials.
    </p>
  `;

  const text = [
    `Hi ${input.name || "there"},`,
    ``,
    `We received a request to reset the password for your ${input.appName} account.`,
    `Use this one-time code to continue:`,
    ``,
    `Password Reset Code: ${input.otp}`,
    ``,
    `This code expires in ${expiryLabel} and can only be used once.`,
    ``,
    `Didn't request this? Your current password has not been changed. Safely ignore this email and never share this code.`,
    ``,
    `Need help? Contact ${input.supportEmail}.`,
    `© ${new Date().getFullYear()} ${input.appName}`,
  ].join("\n");

  return {
    subject: `${input.otp} is your ${input.appName} password reset code`,
    html: renderEmailLayout({
      appName: input.appName,
      companyLogoUrl: input.companyLogoUrl,
      supportEmail: input.supportEmail,
      preheader: `Use code ${input.otp} to reset your ${input.appName} password. Expires in ${expiryLabel}.`,
      badgeText: "Password Recovery",
      badgeTone: "warning",
      heading: "Reset your password",
      bodyHtml,
    }),
    text,
    category: "Password Reset OTP",
  };
};
