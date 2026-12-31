import { Admin } from "./admin.model";
import { EmailOtp } from "./otp.model";
import { trial } from "../subscriptions/policy";
import { Workspace } from "../workspaces/workspace.model";
import { hashPassword, comparePassword } from "../../common/utils/password";
import { signAccessToken, signRefreshToken, verifyRefreshToken } from "../../common/utils/jwt";
import { AppError, BadRequestError, ConflictError, ForbiddenError, UnauthorizedError } from "../../common/errors";
import {
  sendVerificationOtpEmail,
  sendPasswordResetOtpEmail,
  sendWelcomeEmail,
  sendEmailChangeOtpEmail,
} from "../email/email.service";
import {
  normalizeEmail,
  getOtpConfig,
  checkResendCooldown,
  issueOtpChallenge,
  verifyOtpChallenge,
  generateResetToken,
  hashResetToken,
  invalidateAllOtps,
  invalidateAdminOtps,
} from "./otp.service";

interface RegisterInput {
  name: string;
  email: string;
  password: string;
  businessName: string;
  schoolEnabled?: boolean;
  gymEnabled?: boolean;
  barberEnabled?: boolean;
}

const buildTokenPair = (userId: string, workspaceId: string, tokenVersion = 0) => {
  const payload = { userId, workspaceId, tokenVersion };
  return {
    accessToken: signAccessToken(payload),
    refreshToken: signRefreshToken(payload),
  };
};

/**
 * Initiates registration by storing a hashed pending registration challenge
 * and emailing a time-limited OTP.
 *
 * Uses consistent user-facing responses to prevent email enumeration.
 * No Workspace or Admin record is created until the OTP is successfully validated.
 */
export const registerAdmin = async (input: RegisterInput) => {
  const email = normalizeEmail(input.email);
  const config = getOtpConfig();
  const genericResponse = {
    email,
    requiresVerification: true,
    expiresInSeconds: config.expirySeconds,
    resendCooldownSeconds: config.resendCooldownSeconds,
  };

  const existingAdmin = await Admin.findOne({ email }).select("_id name isEmailVerified").lean();

  // If an already-verified account exists, return the same response shape (anti-enumeration).
  if (existingAdmin && existingAdmin.isEmailVerified !== false) {
    return genericResponse;
  }

  // Enforce resend cooldown before expensive hashing or sending emails.
  const cooldown = await checkResendCooldown(email, "email_verification");
  if (!cooldown.allowed) {
    throw new AppError(
      `A verification code was already sent. Please wait ${cooldown.retryAfterSeconds} second${cooldown.retryAfterSeconds === 1 ? "" : "s"} before requesting a new one.`,
      429,
      true,
      "OTP_COOLDOWN",
      { retryAfterSeconds: cooldown.retryAfterSeconds }
    );
  }

  // If an existing unverified Admin record is present in DB, send a fresh verification OTP for it.
  if (existingAdmin && existingAdmin.isEmailVerified === false) {
    const result = await issueOtpChallenge({
      email,
      purpose: "email_verification",
      enforceCooldown: false,
      sendEmail: async (otp, expiryMinutes) => {
        await sendVerificationOtpEmail({
          to: email,
          name: existingAdmin.name,
          otp,
          expiresInMinutes: expiryMinutes,
        });
      },
    });

    return {
      email,
      requiresVerification: true,
      expiresInSeconds: result.expiresInSeconds,
      resendCooldownSeconds: result.resendCooldownSeconds,
    };
  }

  const passwordHash = await hashPassword(input.password);
  const pendingRegistration = {
    name: input.name.trim(),
    passwordHash,
    businessName: input.businessName.trim(),
    schoolEnabled: input.schoolEnabled ?? true,
    gymEnabled: input.gymEnabled ?? true,
    barberEnabled: input.barberEnabled ?? true,
  };

  const result = await issueOtpChallenge({
    email,
    purpose: "email_verification",
    pendingRegistration,
    enforceCooldown: false,
    sendEmail: async (otp, expiryMinutes) => {
      await sendVerificationOtpEmail({
        to: email,
        name: pendingRegistration.name,
        otp,
        expiresInMinutes: expiryMinutes,
        businessName: pendingRegistration.businessName,
      });
    },
  });

  return {
    email,
    requiresVerification: true,
    expiresInSeconds: result.expiresInSeconds,
    resendCooldownSeconds: result.resendCooldownSeconds,
  };
};

/**
 * Validates the registration OTP, activates the account (creating Workspace + Admin
 * for new registrations or verifying an existing unverified Admin), and sends the
 * welcome email only AFTER successful verification.
 */
export const verifyRegistrationOtp = async (rawEmail: string, otp: string) => {
  const email = normalizeEmail(rawEmail);
  const { record } = await verifyOtpChallenge(email, "email_verification", otp, true);

  let admin = await Admin.findOne({ email });
  let workspace = null;

  if (admin) {
    if (admin.isEmailVerified !== false) {
      throw new ConflictError("This account is already verified. Please sign in.");
    }
    admin.isEmailVerified = true;
    admin.emailVerifiedAt = new Date();
    await admin.save();

    workspace = await Workspace.findById(admin.workspaceId);
    if (!workspace) {
      throw new UnauthorizedError("Workspace not found for this account.");
    }
  } else {
    const pending = record.pendingRegistration;
    if (!pending || !pending.passwordHash) {
      throw new AppError(
        "Registration details expired. Please start registration again.",
        400,
        true,
        "REGISTRATION_EXPIRED"
      );
    }

    workspace = await Workspace.create({
      name: pending.businessName,
      subscription: trial(),
      ownerName: pending.name,
      ownerEmail: email,
      schoolEnabled: true,
      gymEnabled: true,
      barberEnabled: true,
    });

    try {
      admin = await Admin.create({
        workspaceId: workspace._id,
        name: pending.name,
        email,
        password: pending.passwordHash,
        isEmailVerified: true,
        emailVerifiedAt: new Date(),
        tokenVersion: 0,
      });
    } catch (err) {
      await Workspace.deleteOne({ _id: workspace._id }).catch(() => undefined);
      throw err;
    }
  }

  // Invalidate any other outstanding verification OTPs for this email.
  await invalidateAllOtps(email, "email_verification");

  // Send welcome email ONLY after successful verification and account creation.
  // A transient welcome email error must not leave a freshly verified user locked out.
  let welcomeEmailSent = false;
  try {
    await sendWelcomeEmail({
      to: email,
      name: admin.name,
      businessName: workspace.name,
    });
    welcomeEmailSent = true;
  } catch (err) {
    console.error(
      `[AuthService] Welcome email failed after verification for userId=${admin._id.toString()}:`,
      err instanceof Error ? err.message : err
    );
  }

  const tokens = buildTokenPair(
    admin._id.toString(),
    workspace._id.toString(),
    admin.tokenVersion ?? 0
  );

  return {
    admin,
    workspace,
    welcomeEmailSent,
    ...tokens,
  };
};

/**
 * Resends a registration email verification OTP respecting cooldown limits.
 * Preserves consistent response shapes to prevent email enumeration.
 */
export const resendVerificationOtp = async (rawEmail: string) => {
  const email = normalizeEmail(rawEmail);
  const config = getOtpConfig();
  const genericResponse = {
    email,
    expiresInSeconds: config.expirySeconds,
    resendCooldownSeconds: config.resendCooldownSeconds,
  };

  const cooldown = await checkResendCooldown(email, "email_verification");
  if (!cooldown.allowed) {
    throw new AppError(
      `Please wait ${cooldown.retryAfterSeconds} second${cooldown.retryAfterSeconds === 1 ? "" : "s"} before requesting a new code.`,
      429,
      true,
      "OTP_COOLDOWN",
      { retryAfterSeconds: cooldown.retryAfterSeconds }
    );
  }

  const existingAdmin = await Admin.findOne({ email }).select("_id name isEmailVerified").lean();

  if (existingAdmin && existingAdmin.isEmailVerified !== false) {
    return genericResponse;
  }

  if (existingAdmin && existingAdmin.isEmailVerified === false) {
    const result = await issueOtpChallenge({
      email,
      purpose: "email_verification",
      enforceCooldown: false,
      sendEmail: async (otp, expiryMinutes) => {
        await sendVerificationOtpEmail({
          to: email,
          name: existingAdmin.name,
          otp,
          expiresInMinutes: expiryMinutes,
        });
      },
    });
    return {
      email,
      expiresInSeconds: result.expiresInSeconds,
      resendCooldownSeconds: result.resendCooldownSeconds,
    };
  }

  const latestPending = await EmailOtp.findOne({
    email,
    purpose: "email_verification",
    "pendingRegistration.name": { $exists: true },
  })
    .sort({ createdAt: -1 })
    .select("+pendingRegistration.passwordHash")
    .lean();

  if (!latestPending?.pendingRegistration?.passwordHash) {
    return genericResponse;
  }

  const pending = latestPending.pendingRegistration;
  const result = await issueOtpChallenge({
    email,
    purpose: "email_verification",
    pendingRegistration: {
      name: pending.name,
      passwordHash: pending.passwordHash,
      businessName: pending.businessName,
      schoolEnabled: pending.schoolEnabled ?? true,
      gymEnabled: pending.gymEnabled ?? true,
      barberEnabled: pending.barberEnabled ?? true,
    },
    enforceCooldown: false,
    sendEmail: async (otp, expiryMinutes) => {
      await sendVerificationOtpEmail({
        to: email,
        name: pending.name,
        otp,
        expiresInMinutes: expiryMinutes,
        businessName: pending.businessName,
      });
    },
  });

  return {
    email,
    expiresInSeconds: result.expiresInSeconds,
    resendCooldownSeconds: result.resendCooldownSeconds,
  };
};

/**
 * Initiates forgot-password recovery by emailing a time-limited reset OTP.
 * Always returns the same user-facing response when the account is unknown or
 * already cooling down, preventing email enumeration.
 */
export const requestPasswordReset = async (rawEmail: string) => {
  const email = normalizeEmail(rawEmail);
  const config = getOtpConfig();
  const genericResponse = {
    email,
    expiresInSeconds: config.expirySeconds,
    resendCooldownSeconds: config.resendCooldownSeconds,
  };

  const admin = await Admin.findOne({ email }).select("_id name email").lean();
  if (!admin) {
    return genericResponse;
  }

  const cooldown = await checkResendCooldown(email, "password_reset");
  if (!cooldown.allowed) {
    return {
      email,
      expiresInSeconds: config.expirySeconds,
      resendCooldownSeconds: cooldown.retryAfterSeconds,
    };
  }

  const result = await issueOtpChallenge({
    email,
    purpose: "password_reset",
    enforceCooldown: false,
    sendEmail: async (otp, expiryMinutes) => {
      await sendPasswordResetOtpEmail({
        to: email,
        name: admin.name,
        otp,
        expiresInMinutes: expiryMinutes,
      });
    },
  });

  return {
    email,
    expiresInSeconds: result.expiresInSeconds,
    resendCooldownSeconds: result.resendCooldownSeconds,
  };
};

/**
 * Resends a password-reset OTP respecting cooldown limits.
 */
export const resendPasswordResetOtp = async (rawEmail: string) => {
  const email = normalizeEmail(rawEmail);
  const config = getOtpConfig();
  const genericResponse = {
    email,
    expiresInSeconds: config.expirySeconds,
    resendCooldownSeconds: config.resendCooldownSeconds,
  };

  const cooldown = await checkResendCooldown(email, "password_reset");
  if (!cooldown.allowed) {
    throw new AppError(
      `Please wait ${cooldown.retryAfterSeconds} second${cooldown.retryAfterSeconds === 1 ? "" : "s"} before requesting a new code.`,
      429,
      true,
      "OTP_COOLDOWN",
      { retryAfterSeconds: cooldown.retryAfterSeconds }
    );
  }

  const admin = await Admin.findOne({ email }).select("_id name email").lean();
  if (!admin) {
    return genericResponse;
  }

  const result = await issueOtpChallenge({
    email,
    purpose: "password_reset",
    enforceCooldown: false,
    sendEmail: async (otp, expiryMinutes) => {
      await sendPasswordResetOtpEmail({
        to: email,
        name: admin.name,
        otp,
        expiresInMinutes: expiryMinutes,
      });
    },
  });

  return {
    email,
    expiresInSeconds: result.expiresInSeconds,
    resendCooldownSeconds: result.resendCooldownSeconds,
  };
};

/**
 * Verifies a password-reset OTP and exchanges it for a short-lived, single-use
 * reset token required to complete the password change.
 */
export const verifyPasswordResetOtp = async (rawEmail: string, otp: string) => {
  const email = normalizeEmail(rawEmail);
  const config = getOtpConfig();
  const { record } = await verifyOtpChallenge(email, "password_reset", otp, false);

  const admin = await Admin.findOne({ email }).select("_id").lean();
  if (!admin) {
    throw new AppError(
      "Invalid or expired verification code. Please request a new code.",
      400,
      true,
      "OTP_INVALID"
    );
  }

  const resetToken = generateResetToken();
  const resetTokenHash = hashResetToken(email, resetToken);
  const resetTokenExpiresAt = new Date(Date.now() + config.resetTokenExpirySeconds * 1000);

  await EmailOtp.updateOne(
    { _id: record._id },
    {
      $set: {
        resetTokenHash,
        resetTokenExpiresAt,
        resetTokenConsumedAt: null,
      },
    }
  );

  return {
    email,
    resetToken,
    expiresInSeconds: config.resetTokenExpirySeconds,
  };
};

/**
 * Completes the password reset using the single-use reset token obtained from
 * OTP verification. Invalidates the token, revokes existing refresh tokens via
 * tokenVersion increment, and invalidates any remaining reset OTPs.
 */
export const resetPasswordWithToken = async (
  rawEmail: string,
  resetToken: string,
  newPassword: string
) => {
  const email = normalizeEmail(rawEmail);
  const resetTokenHash = hashResetToken(email, resetToken.trim());
  const now = new Date();

  const consumed = await EmailOtp.findOneAndUpdate(
    {
      email,
      purpose: "password_reset",
      verifiedAt: { $ne: null },
      resetTokenHash,
      resetTokenConsumedAt: null,
      resetTokenExpiresAt: { $gt: now },
    },
    {
      $set: {
        resetTokenConsumedAt: now,
      },
    },
    { new: true }
  );

  if (!consumed) {
    throw new UnauthorizedError(
      "Invalid or expired password reset session. Please verify a new code and try again."
    );
  }

  const passwordHash = await hashPassword(newPassword);
  const updatedAdmin = await Admin.findOneAndUpdate(
    { email },
    {
      $set: {
        password: passwordHash,
        passwordChangedAt: now,
        isEmailVerified: true,
        emailVerifiedAt: now,
      },
      $inc: { tokenVersion: 1 },
    },
    { new: true }
  );

  if (!updatedAdmin) {
    throw new UnauthorizedError("Account not found. Please contact support.");
  }

  await invalidateAllOtps(email, "password_reset");

  return { email };
};

export const loginAdmin = async (email: string, password: string) => {
  const normalized = normalizeEmail(email);
  const admin = await Admin.findOne({ email: normalized }).select("+password");
  if (!admin || !admin.password || !(await comparePassword(password, admin.password))) {
    throw new UnauthorizedError("Invalid email or password");
  }

  if (admin.isEmailVerified === false) {
    throw new AppError(
      "Please verify your email address before signing in. We can send you a new verification code.",
      403,
      true,
      "EMAIL_NOT_VERIFIED",
      { email: admin.email }
    );
  }

  const workspace = await Workspace.findById(admin.workspaceId);
  if (!workspace) {
    throw new UnauthorizedError("Workspace not found for this account.");
  }

  const tokens = buildTokenPair(
    admin._id.toString(),
    admin.workspaceId.toString(),
    admin.tokenVersion ?? 0
  );

  return {
    admin,
    workspace,
    ...tokens,
  };
};

export const refreshAccessToken = async (refreshToken: string) => {
  let decoded;
  try {
    decoded = verifyRefreshToken(refreshToken);
  } catch {
    throw new UnauthorizedError("Invalid or expired refresh token");
  }
  const admin = await Admin.findById(decoded.userId).lean();
  if (!admin) throw new UnauthorizedError("Admin no longer exists");

  if (
    decoded.tokenVersion !== undefined &&
    (admin.tokenVersion ?? 0) !== decoded.tokenVersion
  ) {
    throw new UnauthorizedError("Session has been revoked. Please sign in again.");
  }

  return signAccessToken({
    userId: decoded.userId,
    workspaceId: decoded.workspaceId,
    tokenVersion: admin.tokenVersion ?? 0,
  });
};

export const loginDemoAdmin = async () => {
  // Find the designated demo workspace (by isDemo: true or fallback to name DEMO_WORKSPACE)
  let workspace = await Workspace.findOne({ isDemo: true });
  if (!workspace) {
    workspace = await Workspace.findOne({ name: /demo/i });
  }

  if (!workspace) {
    throw new UnauthorizedError("Demo Workspace is not initialized yet. Please seed demo data in MongoDB Atlas.");
  }

  const admin = await Admin.findOne({ workspaceId: workspace._id });
  if (!admin) {
    throw new UnauthorizedError("Demo Workspace administrator account not found.");
  }

  const tokens = buildTokenPair(
    admin._id.toString(),
    workspace._id.toString(),
    admin.tokenVersion ?? 0
  );

  return {
    admin,
    workspace,
    ...tokens,
  };
};

export const requestEmailChange = async (
  userId: string,
  workspaceId: string,
  rawNewEmail: string
) => {
  const newEmail = normalizeEmail(rawNewEmail);

  const [admin, workspace] = await Promise.all([
    Admin.findOne({ _id: userId, workspaceId }).select("_id name email"),
    Workspace.findById(workspaceId).select("_id isDemo").lean(),
  ]);

  if (!admin || !workspace) {
    throw new UnauthorizedError("Account not found. Please sign in again.");
  }

  if (workspace.isDemo) {
    throw new ForbiddenError("Email changes are disabled for the shared demo workspace.");
  }

  if (normalizeEmail(admin.email) === newEmail) {
    throw new BadRequestError("The new email address must be different from your current email.");
  }

  const existingOwner = await Admin.findOne({ email: newEmail, _id: { $ne: admin._id } })
    .select("_id")
    .lean();
  if (existingOwner) {
    throw new ConflictError("This email address is already registered to another account.");
  }

  const result = await issueOtpChallenge({
    email: newEmail,
    adminId: admin._id,
    purpose: "email_change",
    sendEmail: async (otp, expiryMinutes) => {
      await sendEmailChangeOtpEmail({
        to: newEmail,
        name: admin.name,
        otp,
        expiresInMinutes: expiryMinutes,
      });
    },
  });

  return {
    newEmail,
    expiresInSeconds: result.expiresInSeconds,
    resendCooldownSeconds: result.resendCooldownSeconds,
  };
};

export const verifyEmailChange = async (
  userId: string,
  workspaceId: string,
  rawNewEmail: string,
  otp: string
) => {
  const newEmail = normalizeEmail(rawNewEmail);

  const [admin, workspace] = await Promise.all([
    Admin.findOne({ _id: userId, workspaceId }),
    Workspace.findById(workspaceId),
  ]);

  if (!admin || !workspace) {
    throw new UnauthorizedError("Account not found. Please sign in again.");
  }

  if (workspace.isDemo) {
    throw new ForbiddenError("Email changes are disabled for the shared demo workspace.");
  }

  if (normalizeEmail(admin.email) === newEmail) {
    await invalidateAdminOtps(admin._id, "email_change");
    throw new BadRequestError("The new email address is already set as your current email.");
  }

  await verifyOtpChallenge(newEmail, "email_change", otp, false, admin._id);

  const existingOwner = await Admin.findOne({ email: newEmail, _id: { $ne: admin._id } })
    .select("_id")
    .lean();
  if (existingOwner) {
    await invalidateAdminOtps(admin._id, "email_change");
    throw new ConflictError("This email address is already registered to another account.");
  }

  const previousEmail = normalizeEmail(admin.email);
  const now = new Date();

  let updatedAdmin;
  try {
    updatedAdmin = await Admin.findOneAndUpdate(
      { _id: admin._id, workspaceId },
      {
        $set: {
          email: newEmail,
          isEmailVerified: true,
          emailVerifiedAt: now,
        },
      },
      { new: true }
    );
  } catch (err: any) {
    if (err?.code === 11000) {
      throw new ConflictError("This email address is already registered to another account.");
    }
    throw err;
  }

  if (!updatedAdmin) {
    throw new UnauthorizedError("Account not found. Please sign in again.");
  }

  if (workspace.ownerEmail && normalizeEmail(workspace.ownerEmail) === previousEmail) {
    workspace.ownerEmail = newEmail;
    await workspace.save();
  }

  await invalidateAdminOtps(admin._id, "email_change");

  return {
    admin: updatedAdmin,
    workspace,
  };
};

export const cancelEmailChange = async (userId: string) => {
  await invalidateAdminOtps(userId, "email_change");
  return { cancelled: true };
};

export const getProfile = async (userId: string, workspaceId: string) => {
  const admin = await Admin.findOne({ _id: userId, workspaceId });
  if (!admin) throw new UnauthorizedError("Account not found");
  const workspace = await Workspace.findById(workspaceId);
  return { admin, workspace };
};

export const updateProfile = async (
  userId: string,
  workspaceId: string,
  data: { name: string; phone?: string; address?: string; bio?: string }
) => {
  const update: Record<string, string> = { name: data.name };
  if (data.phone !== undefined) update.phone = data.phone;
  if (data.address !== undefined) update.address = data.address;
  if (data.bio !== undefined) update.bio = data.bio;

  const admin = await Admin.findOneAndUpdate(
    { _id: userId, workspaceId },
    { $set: update },
    { new: true, runValidators: true }
  );
  if (!admin) throw new UnauthorizedError("Account not found");
  return admin;
};
