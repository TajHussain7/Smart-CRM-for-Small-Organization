import crypto from "crypto";
import { Types } from "mongoose";
import { env } from "../../config/env";
import { AppError } from "../../common/errors";
import { EmailOtp, IEmailOtp, IPendingRegistration, OtpPurpose } from "./otp.model";

// Fallback ephemeral secret ONLY for automated tests without env secrets configured.
const testFallbackSecret =
  process.env.NODE_ENV === "test" ? crypto.randomBytes(32).toString("hex") : "";

const getHashSecret = (): string => {
  const secret = env.otpHashSecret || testFallbackSecret;
  if (!secret) {
    throw new AppError(
      "OTP hashing secret is not configured. Please set OTP_HASH_SECRET or JWT_SECRET.",
      500,
      false,
      "OTP_CONFIG_ERROR"
    );
  }
  return secret;
};

export const normalizeEmail = (email: string): string => email.trim().toLowerCase();

export const generateNumericOtp = (length = 6): string => {
  const max = 10 ** length;
  return crypto.randomInt(0, max).toString().padStart(length, "0");
};

export const hashOtp = (email: string, purpose: OtpPurpose, otp: string): string => {
  const normalized = normalizeEmail(email);
  return crypto
    .createHmac("sha256", getHashSecret())
    .update(`otp:${purpose}:${normalized}:${otp}`)
    .digest("hex");
};

export const hashResetToken = (email: string, resetToken: string): string => {
  const normalized = normalizeEmail(email);
  return crypto
    .createHmac("sha256", getHashSecret())
    .update(`reset:${normalized}:${resetToken}`)
    .digest("hex");
};

export const generateResetToken = (): string => crypto.randomBytes(32).toString("hex");

const timingSafeHexEqual = (a: string, b: string): boolean => {
  if (!a || !b || a.length !== b.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(a, "hex"), Buffer.from(b, "hex"));
  } catch {
    return false;
  }
};

export const getOtpConfig = () => ({
  expiryMinutes: env.otpExpiryMinutes,
  expirySeconds: env.otpExpiryMinutes * 60,
  resendCooldownSeconds: env.otpResendCooldownSeconds,
  maxAttempts: env.otpMaxAttempts,
  resetTokenExpiryMinutes: env.resetTokenExpiryMinutes,
  resetTokenExpirySeconds: env.resetTokenExpiryMinutes * 60,
});

export interface CooldownStatus {
  allowed: boolean;
  retryAfterSeconds: number;
}

export const checkResendCooldown = async (
  email: string,
  purpose: OtpPurpose,
  adminId?: string | Types.ObjectId
): Promise<CooldownStatus> => {
  const normalized = normalizeEmail(email);
  const now = new Date();
  const filter: Record<string, unknown> = adminId
    ? { purpose, $or: [{ email: normalized }, { adminId }] }
    : { email: normalized, purpose };
  const latest = await EmailOtp.findOne(filter)
    .sort({ createdAt: -1 })
    .select("resendAvailableAt")
    .lean();

  if (!latest || !latest.resendAvailableAt || latest.resendAvailableAt <= now) {
    return { allowed: true, retryAfterSeconds: 0 };
  }

  const remainingMs = latest.resendAvailableAt.getTime() - now.getTime();
  return {
    allowed: false,
    retryAfterSeconds: Math.max(1, Math.ceil(remainingMs / 1000)),
  };
};

export interface IssueOtpParams {
  email: string;
  purpose: OtpPurpose;
  adminId?: string | Types.ObjectId | null;
  pendingRegistration?: IPendingRegistration | null;
  sendEmail: (otp: string, expiryMinutes: number) => Promise<void>;
  enforceCooldown?: boolean;
}

export interface IssueOtpResult {
  record: IEmailOtp;
  expiresInSeconds: number;
  resendCooldownSeconds: number;
}

/**
 * Generates and stores a hashed OTP, sends it via email, and ONLY invalidates
 * previous active OTPs after the new email succeeds.
 *
 * If email delivery fails, the newly created OTP record is deleted so no
 * inconsistent state or locked-out previous OTP is left behind.
 */
export const issueOtpChallenge = async (
  params: IssueOtpParams
): Promise<IssueOtpResult> => {
  const normalized = normalizeEmail(params.email);
  const config = getOtpConfig();

  if (params.enforceCooldown !== false) {
    const cooldown = await checkResendCooldown(normalized, params.purpose, params.adminId ?? undefined);
    if (!cooldown.allowed) {
      throw new AppError(
        `Please wait ${cooldown.retryAfterSeconds} second${cooldown.retryAfterSeconds === 1 ? "" : "s"} before requesting a new code.`,
        429,
        true,
        "OTP_COOLDOWN",
        { retryAfterSeconds: cooldown.retryAfterSeconds }
      );
    }
  }

  const otp = generateNumericOtp(6);
  const otpHash = hashOtp(normalized, params.purpose, otp);
  const now = Date.now();
  const expiresAt = new Date(now + config.expirySeconds * 1000);
  const resendAvailableAt = new Date(now + config.resendCooldownSeconds * 1000);

  const record = await EmailOtp.create({
    email: normalized,
    adminId: params.adminId ?? null,
    purpose: params.purpose,
    otpHash,
    expiresAt,
    resendAvailableAt,
    attempts: 0,
    maxAttempts: config.maxAttempts,
    pendingRegistration: params.pendingRegistration ?? null,
  });

  try {
    await params.sendEmail(otp, config.expiryMinutes);
  } catch (err) {
    await EmailOtp.deleteOne({ _id: record._id }).catch(() => undefined);
    throw err;
  }

  const invalidateFilter: Record<string, unknown> = params.adminId
    ? {
        purpose: params.purpose,
        _id: { $ne: record._id },
        consumedAt: null,
        invalidatedAt: null,
        $or: [{ email: normalized }, { adminId: params.adminId }],
      }
    : {
        email: normalized,
        purpose: params.purpose,
        _id: { $ne: record._id },
        consumedAt: null,
        invalidatedAt: null,
      };

  await EmailOtp.updateMany(invalidateFilter, { $set: { invalidatedAt: new Date() } });

  return {
    record,
    expiresInSeconds: config.expirySeconds,
    resendCooldownSeconds: config.resendCooldownSeconds,
  };
};

export interface VerifyOtpResult {
  record: IEmailOtp;
}

/**
 * Atomically verifies an OTP with strict protection against:
 * - Expiration
 * - Brute-force attempts (atomic $inc + immediate lockout)
 * - Concurrent replay / reuse (atomic consumedAt guard)
 * - Timing attacks (crypto.timingSafeEqual)
 */
export const verifyOtpChallenge = async (
  email: string,
  purpose: OtpPurpose,
  otp: string,
  includePendingPasswordHash = false,
  adminId?: string | Types.ObjectId
): Promise<VerifyOtpResult> => {
  const normalized = normalizeEmail(email);
  const now = new Date();
  const scopeFilter: Record<string, unknown> = adminId
    ? { email: normalized, purpose, adminId }
    : { email: normalized, purpose };

  const latestActive = await EmailOtp.findOne({
    ...scopeFilter,
    consumedAt: null,
    invalidatedAt: null,
  })
    .sort({ createdAt: -1 })
    .select("_id expiresAt attempts maxAttempts")
    .lean();

  if (!latestActive) {
    const mostRecent = await EmailOtp.findOne(scopeFilter)
      .sort({ createdAt: -1 })
      .select("expiresAt consumedAt invalidatedAt attempts maxAttempts")
      .lean();

    if (mostRecent && mostRecent.attempts >= mostRecent.maxAttempts && !mostRecent.consumedAt) {
      throw new AppError(
        "Too many incorrect attempts. Please request a new verification code.",
        429,
        true,
        "OTP_MAX_ATTEMPTS"
      );
    }

    if (mostRecent && mostRecent.expiresAt <= now && !mostRecent.consumedAt) {
      throw new AppError(
        "Your verification code has expired. Please request a new code.",
        400,
        true,
        "OTP_EXPIRED"
      );
    }

    throw new AppError(
      "Invalid or expired verification code. Please request a new code.",
      400,
      true,
      "OTP_INVALID"
    );
  }

  if (latestActive.expiresAt <= now) {
    await EmailOtp.updateOne(
      { _id: latestActive._id, invalidatedAt: null },
      { $set: { invalidatedAt: now } }
    );
    throw new AppError(
      "Your verification code has expired. Please request a new code.",
      400,
      true,
      "OTP_EXPIRED"
    );
  }

  // Atomically reserve one attempt before comparing the hash to prevent concurrent brute force.
  const query = EmailOtp.findOneAndUpdate(
    {
      _id: latestActive._id,
      consumedAt: null,
      invalidatedAt: null,
      expiresAt: { $gt: now },
      attempts: { $lt: latestActive.maxAttempts },
    },
    { $inc: { attempts: 1 } },
    { new: true }
  ).select(includePendingPasswordHash ? "+otpHash +pendingRegistration.passwordHash" : "+otpHash");

  const updated = await query;

  if (!updated) {
    throw new AppError(
      "Verification code is no longer valid. Please request a new code.",
      400,
      true,
      "OTP_INVALID"
    );
  }

  const candidateHash = hashOtp(normalized, purpose, otp.trim());
  const isMatch = timingSafeHexEqual(updated.otpHash, candidateHash);

  if (!isMatch) {
    const remainingAttempts = Math.max(0, updated.maxAttempts - updated.attempts);
    if (remainingAttempts === 0) {
      await EmailOtp.updateOne(
        { _id: updated._id, consumedAt: null },
        { $set: { invalidatedAt: new Date() } }
      );
      throw new AppError(
        "Maximum verification attempts reached. Please request a new code.",
        429,
        true,
        "OTP_MAX_ATTEMPTS",
        { remainingAttempts: 0 }
      );
    }

    throw new AppError(
      `Invalid verification code. ${remainingAttempts} attempt${remainingAttempts === 1 ? "" : "s"} remaining.`,
      400,
      true,
      "OTP_INVALID",
      { remainingAttempts }
    );
  }

  // Atomically mark OTP as consumed so concurrent identical requests cannot both succeed.
  const consumed = await EmailOtp.findOneAndUpdate(
    {
      _id: updated._id,
      consumedAt: null,
      invalidatedAt: null,
    },
    {
      $set: {
        consumedAt: new Date(),
        verifiedAt: new Date(),
      },
    },
    { new: true }
  ).select(includePendingPasswordHash ? "+pendingRegistration.passwordHash" : "");

  if (!consumed) {
    throw new AppError(
      "This verification code has already been used. Please request a new code.",
      400,
      true,
      "OTP_ALREADY_USED"
    );
  }

  return { record: consumed };
};

export const invalidateAllOtps = async (email: string, purpose: OtpPurpose): Promise<void> => {
  await EmailOtp.updateMany(
    {
      email: normalizeEmail(email),
      purpose,
      consumedAt: null,
      invalidatedAt: null,
    },
    { $set: { invalidatedAt: new Date() } }
  );
};

export const invalidateAdminOtps = async (
  adminId: string | Types.ObjectId,
  purpose: OtpPurpose
): Promise<void> => {
  await EmailOtp.updateMany(
    {
      adminId,
      purpose,
      consumedAt: null,
      invalidatedAt: null,
    },
    { $set: { invalidatedAt: new Date() } }
  );
};
