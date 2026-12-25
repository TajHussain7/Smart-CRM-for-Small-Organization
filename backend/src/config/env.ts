import dotenv from "dotenv";
dotenv.config();

const parsePositiveInt = (value: string | undefined, fallback: number): number => {
  const parsed = Number.parseInt(value || "", 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

export const env = {
  port: parseInt(process.env.PORT || "5000", 10),
  mongoUri: (process.env.MONGO_URI || process.env.MONGODB_URI) as string,
  jwtSecret: process.env.JWT_SECRET as string,
  jwtRefreshSecret: (process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET) as string,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "15m",
  jwtRefreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || "30d",
  nodeEnv: process.env.NODE_ENV || "development",
  // CORS_ORIGIN can be a comma-separated list of allowed origins
  // e.g. "http://localhost:5173,https://your-app.vercel.app"
  corsOrigin: process.env.CORS_ORIGIN || "http://localhost:5173",
  notificationProvider: process.env.NOTIFICATION_PROVIDER || "mock",
  whatsappApiUrl: process.env.WHATSAPP_API_URL,
  whatsappPhoneNumberId: process.env.WHATSAPP_PHONE_NUMBER_ID,
  whatsappApiToken: process.env.WHATSAPP_API_TOKEN,
  aiEnabled: process.env.AI_ENABLED === "true",
  geminiApiKey: process.env.GEMINI_API_KEY,

  // Email / Mailtrap Configuration
  mailtrapApiToken: (process.env.MAILTRAP_API_TOKEN || "").trim(),
  mailtrapSenderEmail: (process.env.MAILTRAP_SENDER_EMAIL || "hello@aauto.me").trim(),
  mailtrapSenderName: (process.env.MAILTRAP_SENDER_NAME || "Smart CRM").trim(),

  // OTP Configuration
  otpExpiryMinutes: parsePositiveInt(process.env.OTP_EXPIRY_MINUTES, 10),
  otpResendCooldownSeconds: parsePositiveInt(process.env.OTP_RESEND_COOLDOWN_SECONDS, 60),
  otpMaxAttempts: parsePositiveInt(process.env.OTP_MAX_ATTEMPTS, 5),
  otpHashSecret: (process.env.OTP_HASH_SECRET || process.env.JWT_SECRET || "").trim(),
  resetTokenExpiryMinutes: parsePositiveInt(process.env.RESET_TOKEN_EXPIRY_MINUTES, 10),

  // Branding
  appName: (process.env.APP_NAME || "Smart CRM").trim(),
  companyLogoUrl: (process.env.COMPANY_LOGO_URL || "").trim(),
  supportEmail: (process.env.SUPPORT_EMAIL || process.env.MAILTRAP_SENDER_EMAIL || "hello@aauto.me").trim(),
  frontendUrl: (process.env.FRONTEND_URL || "http://localhost:5173").trim().replace(/\/+$/, ""),
};

if (!env.mongoUri && process.env.NODE_ENV !== "test") {
  console.warn("⚠️  Warning: MONGO_URI / MONGODB_URI is not set in environment.");
}
if (!env.jwtSecret && process.env.NODE_ENV !== "test") {
  console.warn("⚠️  Warning: JWT_SECRET is not set in environment.");
}
if (!env.mailtrapApiToken && process.env.NODE_ENV !== "test") {
  console.warn("⚠️  Warning: MAILTRAP_API_TOKEN is not set in environment. Email delivery will fail until configured.");
}
