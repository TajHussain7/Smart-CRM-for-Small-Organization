import { Router } from "express";
import {
  register,
  verifyEmail,
  resendVerification,
  forgotPassword,
  resendReset,
  verifyResetOtp,
  resetPassword,
  login,
  refresh,
  getMe,
  loginDemo,
  initiateEmailChange,
  confirmEmailChange,
  abortEmailChange,
  getProfile,
  updateProfile,
} from "./auth.controller";
import { validate } from "../../common/middleware/validate.middleware";
import {
  registerSchema,
  loginSchema,
  verifyEmailSchema,
  resendOtpSchema,
  forgotPasswordSchema,
  verifyResetOtpSchema,
  resetPasswordSchema,
  requestEmailChangeSchema,
  verifyEmailChangeSchema,
  resendEmailChangeOtpSchema,
  cancelEmailChangeSchema,
  updateProfileSchema,
} from "./auth.validation";
import {
  authRateLimiter,
  demoLoginRateLimiter,
  otpGenerationRateLimiter,
  otpVerificationRateLimiter,
  passwordResetRateLimiter,
} from "../../common/middleware/rateLimit.middleware";
import { authenticate } from "../../common/middleware/auth.middleware";
import { attachTenant } from "../../common/middleware/tenant.middleware";

const router = Router();

// Registration & Email OTP Verification
router.post("/register", otpGenerationRateLimiter, validate(registerSchema), register);
router.post("/verify-email", otpVerificationRateLimiter, validate(verifyEmailSchema), verifyEmail);
router.post(
  "/resend-verification-otp",
  otpGenerationRateLimiter,
  validate(resendOtpSchema),
  resendVerification
);

// Forgot Password & Password Reset OTP
router.post(
  "/forgot-password",
  otpGenerationRateLimiter,
  validate(forgotPasswordSchema),
  forgotPassword
);
router.post(
  "/resend-reset-otp",
  otpGenerationRateLimiter,
  validate(resendOtpSchema),
  resendReset
);
router.post(
  "/verify-reset-otp",
  otpVerificationRateLimiter,
  validate(verifyResetOtpSchema),
  verifyResetOtp
);
router.post(
  "/reset-password",
  passwordResetRateLimiter,
  validate(resetPasswordSchema),
  resetPassword
);

// Core Authentication
router.post("/login", authRateLimiter, validate(loginSchema), login);
router.post("/demo", demoLoginRateLimiter, loginDemo);
router.post("/refresh", refresh);
router.get("/me", authenticate, attachTenant, getMe);
router.get("/profile", authenticate, attachTenant, getProfile);
router.patch("/profile", authenticate, attachTenant, validate(updateProfileSchema), updateProfile);

router.post(
  "/change-email/request",
  authenticate,
  attachTenant,
  otpGenerationRateLimiter,
  validate(requestEmailChangeSchema),
  initiateEmailChange
);
router.post(
  "/change-email/resend",
  authenticate,
  attachTenant,
  otpGenerationRateLimiter,
  validate(resendEmailChangeOtpSchema),
  initiateEmailChange
);
router.post(
  "/change-email/verify",
  authenticate,
  attachTenant,
  otpVerificationRateLimiter,
  validate(verifyEmailChangeSchema),
  confirmEmailChange
);
router.post(
  "/change-email/cancel",
  authenticate,
  attachTenant,
  validate(cancelEmailChangeSchema),
  abortEmailChange
);

export default router;
