import { z } from "zod";

const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email("Please enter a valid email address");

const otpSchema = z
  .string()
  .trim()
  .regex(/^\d{6}$/, "Verification code must be a 6-digit number");

export const strongPasswordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
  .regex(/[a-z]/, "Password must contain at least one lowercase letter")
  .regex(/[0-9]/, "Password must contain at least one number")
  .regex(/[^A-Za-z0-9]/, "Password must contain at least one special character");

export const registerSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters").trim(),
  email: emailSchema,
  password: strongPasswordSchema,
  businessName: z.string().min(2, "Business / Organization name is required").trim(),
  schoolEnabled: z.boolean().optional(),
  gymEnabled: z.boolean().optional(),
  barberEnabled: z.boolean().optional(),
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Password is required"),
});

export const verifyEmailSchema = z.object({
  email: emailSchema,
  otp: otpSchema,
});

export const resendOtpSchema = z.object({
  email: emailSchema,
});

export const forgotPasswordSchema = z.object({
  email: emailSchema,
});

export const verifyResetOtpSchema = z.object({
  email: emailSchema,
  otp: otpSchema,
});

export const resetPasswordSchema = z.object({
  email: emailSchema,
  resetToken: z.string().trim().min(32, "Invalid or missing password reset token"),
  newPassword: strongPasswordSchema,
});

export const requestEmailChangeSchema = z.object({
  newEmail: emailSchema,
});

export const verifyEmailChangeSchema = z.object({
  newEmail: emailSchema,
  otp: otpSchema,
});

export const resendEmailChangeOtpSchema = z.object({
  newEmail: emailSchema,
});

export const cancelEmailChangeSchema = z.object({
  newEmail: emailSchema.optional(),
});

export const updateProfileSchema = z
  .object({
    name: z.string().trim().min(2, "Name must be at least 2 characters").max(80),
    phone: z
      .string()
      .trim()
      .regex(/^(\+?\d[\d\s-]{6,18})?$/, "Invalid phone number")
      .optional(),
    address: z.string().trim().max(200).optional(),
    bio: z.string().trim().max(300).optional(),
  })
  .strict();
