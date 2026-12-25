import { RenderedEmailTemplate } from "../email.types";
import { escapeHtml, renderEmailLayout } from "./layout";

export interface VerificationOtpTemplateInput {
  name: string;
  otp: string;
  expiresInMinutes: number;
  businessName?: string;
  appName: string;
  companyLogoUrl?: string;
  supportEmail: string;
}

export const buildVerificationOtpEmail = (
  input: VerificationOtpTemplateInput
): RenderedEmailTemplate => {
  const safeName = escapeHtml(input.name || "there");
  const safeOtp = escapeHtml(input.otp);
  const safeBusiness = input.businessName ? escapeHtml(input.businessName) : "";
  const expiryLabel = `${input.expiresInMinutes} minute${input.expiresInMinutes === 1 ? "" : "s"}`;

  const workspaceLine = safeBusiness
    ? ` for <strong>${safeBusiness}</strong>`
    : "";

  const bodyHtml = `
    <p style="margin:0 0 16px 0;font-size:15px;line-height:24px;color:#374151;">
      Hi <strong>${safeName}</strong>,
    </p>
    <p style="margin:0 0 24px 0;font-size:15px;line-height:24px;color:#484b60;">
      Thank you for creating your ${escapeHtml(input.appName)} workspace${workspaceLine}. To verify your email address and activate your account, please enter the one-time verification code below:
    </p>

    <!-- Prominent OTP Box -->
    <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:0 0 24px 0;">
      <tr>
        <td align="center" style="background-color:#f4f8ff;border:1.5px solid #bfd5ff;border-radius:12px;padding:24px 16px;">
          <div style="font-size:11px;font-weight:700;letter-spacing:1.6px;text-transform:uppercase;color:#064bcb;margin-bottom:10px;">
            Verification Code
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

    <!-- Security Callout -->
    <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:0 0 12px 0;">
      <tr>
        <td style="background-color:#f9fbff;border-left:3px solid #064bcb;border-radius:0 8px 8px 0;padding:14px 16px;">
          <p style="margin:0;font-size:13px;line-height:20px;color:#484b60;">
            <strong style="color:#1f2937;">Security notice:</strong> For your protection, never share this code with anyone. ${escapeHtml(input.appName)} staff will never ask you for your verification code.
          </p>
        </td>
      </tr>
    </table>

    <p style="margin:18px 0 0 0;font-size:13px;line-height:21px;color:#68758b;">
      If you did not request this registration, you can safely ignore this email — no account will be activated without verification.
    </p>
  `;

  const text = [
    `Hi ${input.name || "there"},`,
    ``,
    `Thank you for creating your ${input.appName} workspace${input.businessName ? ` for ${input.businessName}` : ""}.`,
    `Use the following verification code to confirm your email address:`,
    ``,
    `Verification Code: ${input.otp}`,
    ``,
    `This code expires in ${expiryLabel}.`,
    ``,
    `For your security, never share this code with anyone. If you did not request this registration, you can safely ignore this email.`,
    ``,
    `Need help? Contact ${input.supportEmail}.`,
    `© ${new Date().getFullYear()} ${input.appName}`,
  ].join("\n");

  return {
    subject: `${input.otp} is your ${input.appName} verification code`,
    html: renderEmailLayout({
      appName: input.appName,
      companyLogoUrl: input.companyLogoUrl,
      supportEmail: input.supportEmail,
      preheader: `Your ${input.appName} verification code is ${input.otp}. It expires in ${expiryLabel}.`,
      badgeText: "Email Verification",
      badgeTone: "brand",
      heading: "Verify your email address",
      bodyHtml,
    }),
    text,
    category: "Email Verification OTP",
  };
};
