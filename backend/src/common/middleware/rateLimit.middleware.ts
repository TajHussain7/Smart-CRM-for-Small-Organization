import rateLimit from "express-rate-limit";

export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10, // max 10 failed login attempts per 15 minutes per IP
  skipSuccessfulRequests: true,
  message: {
    success: false,
    code: "RATE_LIMIT_EXCEEDED",
    message: "Too many attempts. Please try again after 15 minutes.",
  },
  standardHeaders: true,
  legacyHeaders: false,
});

export const demoLoginRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 20, // max 20 demo logins per 15 minutes per IP
  message: {
    success: false,
    code: "RATE_LIMIT_EXCEEDED",
    message: "Too many demo login attempts. Please wait a few minutes and try again.",
  },
  standardHeaders: true,
  legacyHeaders: false,
});

export const otpGenerationRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 6, // max 6 OTP generation/resend requests per 15 minutes per IP
  message: {
    success: false,
    code: "RATE_LIMIT_EXCEEDED",
    message: "Too many verification code requests. Please wait a few minutes and try again.",
  },
  standardHeaders: true,
  legacyHeaders: false,
});

export const otpVerificationRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 15, // max 15 OTP verification attempts per 15 minutes per IP
  message: {
    success: false,
    code: "RATE_LIMIT_EXCEEDED",
    message: "Too many verification attempts. Please wait a few minutes and try again.",
  },
  standardHeaders: true,
  legacyHeaders: false,
});

export const passwordResetRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10, // max 10 password reset submissions per 15 minutes per IP
  message: {
    success: false,
    code: "RATE_LIMIT_EXCEEDED",
    message: "Too many password reset attempts. Please wait a few minutes and try again.",
  },
  standardHeaders: true,
  legacyHeaders: false,
});

export const aiRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 30, // max 30 AI requests per 15 minutes per IP
  message: {
    success: false,
    code: "RATE_LIMIT_EXCEEDED",
    message: "Too many AI assistant requests. Please wait a few minutes and try again.",
  },
  standardHeaders: true,
  legacyHeaders: false,
});