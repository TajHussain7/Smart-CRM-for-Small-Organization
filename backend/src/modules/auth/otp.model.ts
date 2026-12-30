import mongoose, { Schema, Document, Types } from "mongoose";

export type OtpPurpose = "email_verification" | "password_reset" | "email_change";

export interface IPendingRegistration {
  name: string;
  passwordHash: string;
  businessName: string;
  schoolEnabled: boolean;
  gymEnabled: boolean;
  barberEnabled: boolean;
}

export interface IEmailOtp extends Document {
  email: string;
  adminId?: Types.ObjectId | null;
  purpose: OtpPurpose;
  otpHash: string;
  expiresAt: Date;
  resendAvailableAt: Date;
  attempts: number;
  maxAttempts: number;
  consumedAt?: Date | null;
  invalidatedAt?: Date | null;
  verifiedAt?: Date | null;
  resetTokenHash?: string | null;
  resetTokenExpiresAt?: Date | null;
  resetTokenConsumedAt?: Date | null;
  pendingRegistration?: IPendingRegistration | null;
  createdAt: Date;
  updatedAt: Date;
}

const pendingRegistrationSchema = new Schema<IPendingRegistration>(
  {
    name: { type: String, required: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    businessName: { type: String, required: true, trim: true },
    schoolEnabled: { type: Boolean, default: true },
    gymEnabled: { type: Boolean, default: true },
    barberEnabled: { type: Boolean, default: true },
  },
  { _id: false }
);

const emailOtpSchema = new Schema<IEmailOtp>(
  {
    email: { type: String, required: true, lowercase: true, trim: true, index: true },
    adminId: { type: Schema.Types.ObjectId, ref: "Admin", default: null, index: true },
    purpose: {
      type: String,
      enum: ["email_verification", "password_reset", "email_change"],
      required: true,
      index: true,
    },
    otpHash: { type: String, required: true, select: false },
    expiresAt: { type: Date, required: true },
    resendAvailableAt: { type: Date, required: true },
    attempts: { type: Number, default: 0, min: 0 },
    maxAttempts: { type: Number, required: true, min: 1 },
    consumedAt: { type: Date, default: null },
    invalidatedAt: { type: Date, default: null },
    verifiedAt: { type: Date, default: null },
    resetTokenHash: { type: String, default: null, select: false },
    resetTokenExpiresAt: { type: Date, default: null },
    resetTokenConsumedAt: { type: Date, default: null },
    pendingRegistration: { type: pendingRegistrationSchema, default: null },
  },
  { timestamps: true }
);

// Fast lookup of the newest OTP for an (email, purpose)
emailOtpSchema.index({ email: 1, purpose: 1, createdAt: -1 });
// Cleanup expired OTP records 1 hour after expiry (leaves ample room for reset token window)
emailOtpSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 3600 });
// Fast lookup of password reset tokens
emailOtpSchema.index({ email: 1, purpose: 1, resetTokenHash: 1 });
emailOtpSchema.index({ adminId: 1, purpose: 1, createdAt: -1 });

export const EmailOtp = mongoose.model<IEmailOtp>("EmailOtp", emailOtpSchema);
