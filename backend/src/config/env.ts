import dotenv from "dotenv";
dotenv.config();

const parsePositiveInt = (value: string | undefined, fallback: number): number => {
  const parsed = Number.parseInt(value || "", 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

const DEFAULT_PRODUCTION_FRONTEND_URL = "https://www.smartcrmsolutions.tech";
const DEFAULT_DEV_FRONTEND_URL = "http://localhost:5173";

const nodeEnv = process.env.NODE_ENV || "development";
const resolvedFrontendUrl = (
  process.env.FRONTEND_URL ||
  (nodeEnv === "production" ? DEFAULT_PRODUCTION_FRONTEND_URL : DEFAULT_DEV_FRONTEND_URL)
)
  .trim()
  .replace(/\/+$/, "");

const isLocalFrontend = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(resolvedFrontendUrl);
const resolvedLogoUrl = (
  process.env.COMPANY_LOGO_URL?.trim() ||
  `${isLocalFrontend ? DEFAULT_PRODUCTION_FRONTEND_URL : resolvedFrontendUrl}/crm-logo.png`
).trim();

const resolvedCorsOrigin =
  process.env.CORS_ORIGIN ||
  (nodeEnv === "production"
    ? DEFAULT_PRODUCTION_FRONTEND_URL
    : `${DEFAULT_DEV_FRONTEND_URL},${DEFAULT_PRODUCTION_FRONTEND_URL}`);

export const env = {
  port: parseInt(process.env.PORT || "5000", 10),
  mongoUri: (process.env.MONGO_URI || process.env.MONGODB_URI) as string,
  jwtSecret: process.env.JWT_SECRET as string,
  jwtRefreshSecret: (process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET) as string,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "15m",
  jwtRefreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || "30d",
  nodeEnv,
  corsOrigin: resolvedCorsOrigin,
  notificationProvider: process.env.WHATSAPP_NOTIFICATION_PROVIDER || "mock",
  emailNotificationProvider: (process.env.EMAIL_NOTIFICATION_PROVIDER || "").trim().toLowerCase(),
  whatsappApiUrl: (process.env.WHATSAPP_API_URL || "https://graph.facebook.com/v21.0").trim().replace(/\/+$/, ""),
  whatsappPhoneNumberId: (process.env.WHATSAPP_PHONE_NUMBER_ID || "").trim(),
  whatsappApiToken: (process.env.WHATSAPP_API_TOKEN || "").trim(),
  whatsappTemplateLang: (process.env.WHATSAPP_TEMPLATE_LANG || "en").trim(),
  defaultCountryCode: (process.env.DEFAULT_COUNTRY_CODE || "92").replace(/\D/g, "") || "92",
  timezone: (process.env.APP_TIMEZONE || "Asia/Karachi").trim(),
  cronEnabled: process.env.CRON_ENABLED !== "false" && process.env.NODE_ENV !== "test",
  aiEnabled: process.env.AI_ENABLED === "true",
  aiProvider: (process.env.AI_PROVIDER || "auto").trim().toLowerCase(),
  aiTimeoutMs: parsePositiveInt(process.env.AI_TIMEOUT_MS, 12000),
  aiDailyLimitPerWorkspace: parsePositiveInt(process.env.AI_DAILY_LIMIT_PER_WORKSPACE, 100),
  geminiApiKey: (process.env.GEMINI_API_KEY || "").trim(),
  geminiModel: (process.env.GEMINI_MODEL || "gemini-3.5-flash-lite").trim(),
  openrouterApiKey: (process.env.OPENROUTER_API_KEY || "").trim(),
  openrouterModel: (process.env.OPENROUTER_MODEL || "openrouter/free").trim(),
  groqApiKey: (process.env.GROQ_API_KEY || "").trim(),
  groqModel: (process.env.GROQ_MODEL || "openai/gpt-oss-20b").trim(),

  brevoApiKey: (process.env.BREVO_API_KEY || "").trim(),
  brevoSenderEmail: (process.env.BREVO_SENDER_EMAIL || "").trim(),
  brevoSenderName: (process.env.BREVO_SENDER_NAME || process.env.APP_NAME || "Smart CRM").trim(),

  otpExpiryMinutes: parsePositiveInt(process.env.OTP_EXPIRY_MINUTES, 10),
  otpResendCooldownSeconds: parsePositiveInt(process.env.OTP_RESEND_COOLDOWN_SECONDS, 60),
  otpMaxAttempts: parsePositiveInt(process.env.OTP_MAX_ATTEMPTS, 5),
  otpHashSecret: (process.env.OTP_HASH_SECRET || process.env.JWT_SECRET || "").trim(),
  resetTokenExpiryMinutes: parsePositiveInt(process.env.RESET_TOKEN_EXPIRY_MINUTES, 10),

  appName: (process.env.APP_NAME || "Smart CRM").trim(),
  companyLogoUrl: resolvedLogoUrl,
  supportEmail: (process.env.SUPPORT_EMAIL || process.env.BREVO_SENDER_EMAIL || "hello@aauto.me").trim(),
  frontendUrl: resolvedFrontendUrl,
  productionFrontendUrl: DEFAULT_PRODUCTION_FRONTEND_URL,
};

if (!env.mongoUri && process.env.NODE_ENV !== "test") {
  console.warn("Warning: MONGO_URI / MONGODB_URI is not set in environment.");
}
if (!env.jwtSecret && process.env.NODE_ENV !== "test") {
  console.warn("Warning: JWT_SECRET is not set in environment.");
}
if (!env.brevoApiKey && process.env.NODE_ENV !== "test") {
  console.warn("Warning: BREVO_API_KEY is not set in environment. Email delivery is disabled.");
}
if (!env.brevoSenderEmail && process.env.NODE_ENV !== "test") {
  console.warn("Warning: BREVO_SENDER_EMAIL is not set in environment. Email delivery is disabled.");
}
