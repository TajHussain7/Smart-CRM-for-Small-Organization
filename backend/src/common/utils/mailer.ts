import nodemailer from "nodemailer";

const APP_NAME = "Smart CRM School";

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT ?? 465),
  secure: Number(process.env.SMTP_PORT ?? 465) === 465,
  auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
});

// User ke naam mein HTML na chale (security)
const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export const sendOtpEmail = async (to: string, name: string, otp: string) => {
  const minutes = process.env.OTP_EXPIRY_MINUTES ?? "10";
  const safeName = escapeHtml(name);
  const year = new Date().getFullYear();

  const text = [
    `${APP_NAME} - Email Verification`,
    ``,
    `Hello ${name},`,
    ``,
    `Welcome to ${APP_NAME}! To complete your registration, please use the verification code below:`,
    ``,
    `Verification code: ${otp}`,
    ``,
    `This code is valid for ${minutes} minutes. Please do not share it with anyone.`,
    ``,
    `If you did not create an account, you can safely ignore this email.`,
    ``,
    `Regards,`,
    `Team ${APP_NAME}`,
  ].join("\n");

  const html = `
<!DOCTYPE html>
<html>
<body style="margin:0;padding:0;background:#f4f6f8;font-family:Arial,Helvetica,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f4f6f8;padding:24px 0;">
    <tr><td align="center">
      <table width="520" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:8px;overflow:hidden;max-width:92%;">
        <tr>
          <td style="background:#1e3a8a;padding:24px;text-align:center;">
            <h1 style="margin:0;color:#ffffff;font-size:22px;">${APP_NAME}</h1>
            <p style="margin:6px 0 0;color:#c7d2fe;font-size:13px;">School, Gym &amp; Barber Management</p>
          </td>
        </tr>
        <tr>
          <td style="padding:32px 28px;color:#1f2937;font-size:15px;line-height:1.6;">
            <p style="margin:0 0 12px;">Hello <b>${safeName}</b>,</p>
            <p style="margin:0 0 20px;">Welcome to <b>${APP_NAME}</b>! To complete your registration, please enter the verification code below in the app:</p>
            <div style="text-align:center;margin:24px 0;">
              <span style="display:inline-block;background:#eef2ff;border:1px dashed #1e3a8a;border-radius:8px;padding:14px 28px;font-size:32px;letter-spacing:8px;font-weight:bold;color:#1e3a8a;">${otp}</span>
            </div>
            <p style="margin:0 0 8px;">This code is valid for <b>${minutes} minutes</b>.</p>
            <p style="margin:0 0 20px;color:#b91c1c;"><b>Never share this code with anyone.</b> Our team will never ask for it.</p>
            <p style="margin:0;color:#6b7280;font-size:13px;">If you did not create an account, you can safely ignore this email.</p>
          </td>
        </tr>
        <tr>
          <td style="background:#f9fafb;padding:16px;text-align:center;color:#9ca3af;font-size:12px;">
            &copy; ${year} ${APP_NAME}. All rights reserved.<br/>
            This is an automated message, please do not reply.
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

  await transporter.sendMail({
    from: process.env.MAIL_FROM ?? `"${APP_NAME}" <${process.env.SMTP_USER}>`,
    to,
    subject: `${otp} is your ${APP_NAME} verification code`,
    text,
    html,
  });
};