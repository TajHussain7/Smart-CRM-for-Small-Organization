import { Admin, IAdmin } from "./admin.model";
import { Workspace } from "../workspaces/workspace.model";
import { hashPassword, comparePassword } from "../../common/utils/password";
import { signAccessToken, signRefreshToken, verifyRefreshToken } from "../../common/utils/jwt";
import { generateOtp, hashOtp, safeEqual } from "../../common/utils/otp";
import { sendOtpEmail } from "../../common/utils/mailer";
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  UnauthorizedError,
} from "../../common/errors";
import { OAuth2Client } from "google-auth-library";
const OTP_MINUTES = Number(process.env.OTP_EXPIRY_MINUTES ?? 10);
const googleClient = new OAuth2Client();
const MAX_ATTEMPTS = 5;
const RESEND_COOLDOWN_MS = 60_000;

interface RegisterInput {
  name: string;
  email: string;
  password: string;
  businessName: string;
}

const issueTokens = (admin: IAdmin) => {
  const payload = { userId: admin._id.toString(), workspaceId: admin.workspaceId.toString() };
  return { accessToken: signAccessToken(payload), refreshToken: signRefreshToken(payload) };
};

// OTP banao, hash save karo, email bhejo
const sendFreshOtp = async (admin: IAdmin) => {
  const otp = generateOtp();
  admin.otpHash = hashOtp(otp);
  admin.otpExpiresAt = new Date(Date.now() + OTP_MINUTES * 60_000);
  admin.otpAttempts = 0;
  admin.otpLastSentAt = new Date();
  await admin.save();
  await sendOtpEmail(admin.email, admin.name, otp);
};

export const registerAdmin = async (input: RegisterInput) => {
  const email = input.email.toLowerCase();
  const existing = await Admin.findOne({ email });

  if (existing?.isEmailVerified) throw new ConflictError("Email already registered");

  // Pehle register kiya tha magar verify nahi kiya: naya password/naam lekar OTP dobara bhejo
  if (existing) {
    existing.name = input.name;
    existing.password = await hashPassword(input.password);
    await sendFreshOtp(existing);
    return { email, message: "Verification code sent" };
  }

  const workspace = await Workspace.create({ name: input.businessName });
  try {
    const admin = await Admin.create({
      workspaceId: workspace._id,
      name: input.name,
      email,
      password: await hashPassword(input.password),
      isEmailVerified: false,
    });
    await sendFreshOtp(admin);
  } catch (err) {
    await Admin.deleteOne({ email });
    await Workspace.deleteOne({ _id: workspace._id }); // rollback
    throw err;
  }
  return { email, message: "Verification code sent" };
};

export const verifyOtp = async (emailRaw: string, otp: string) => {
  const admin = await Admin.findOne({ email: emailRaw.toLowerCase() }).select("+otpHash");
  if (!admin || !admin.otpHash || !admin.otpExpiresAt) {
    throw new BadRequestError("Invalid or expired code");
  }
  if (admin.isEmailVerified) throw new BadRequestError("Email already verified");
  if (admin.otpAttempts >= MAX_ATTEMPTS) {
    throw new ForbiddenError("Too many attempts. Request a new code");
  }
  if (admin.otpExpiresAt < new Date()) throw new BadRequestError("Invalid or expired code");

  if (!safeEqual(hashOtp(otp), admin.otpHash)) {
    admin.otpAttempts += 1;
    await admin.save();
    throw new BadRequestError("Invalid or expired code");
  }

  admin.isEmailVerified = true;
  admin.otpHash = undefined;
  admin.otpExpiresAt = undefined;
  admin.otpAttempts = 0;
  await admin.save();

  const workspace = await Workspace.findById(admin.workspaceId);
  return { admin, workspace, ...issueTokens(admin) };
};

export const resendOtp = async (emailRaw: string) => {
  const admin = await Admin.findOne({ email: emailRaw.toLowerCase() });
  // Email registered hai ya nahi, ye batana nahi: hamesha same jawab
  if (!admin || admin.isEmailVerified) return;

  if (admin.otpLastSentAt && Date.now() - admin.otpLastSentAt.getTime() < RESEND_COOLDOWN_MS) {
    throw new BadRequestError("Please wait 60 seconds before requesting a new code");
  }
  await sendFreshOtp(admin);
};

export const loginAdmin = async (email: string, password: string) => {
  const admin = await Admin.findOne({ email: email.toLowerCase() }).select("+password");
  if (!admin || !admin.password || !(await comparePassword(password, admin.password))) {
    throw new UnauthorizedError("Invalid email or password");
  }
  if (!admin.isEmailVerified) {
    throw new ForbiddenError("Email not verified. Please verify your email first");
  }
  return { admin, ...issueTokens(admin) };
};

export const refreshAccessToken = async (refreshToken: string) => {
  let decoded;
  try {
    decoded = verifyRefreshToken(refreshToken);
  } catch {
    throw new UnauthorizedError("Invalid or expired refresh token");
  }
  const admin = await Admin.findById(decoded.userId).lean();
  if (!admin || !admin.isEmailVerified) throw new UnauthorizedError("Admin no longer exists");
  return signAccessToken({ userId: decoded.userId, workspaceId: decoded.workspaceId });
};
export const googleLogin = async (idToken: string, businessName?: string) => {
  const clientIds = (process.env.GOOGLE_CLIENT_IDS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (clientIds.length === 0) throw new Error("GOOGLE_CLIENT_IDS is not configured");

  // 1. Token Google se verify karo (signature, expiry, audience)
  let payload;
   try {
    const ticket = await googleClient.verifyIdToken({ idToken, audience: clientIds });
    payload = ticket.getPayload();
  } catch (err) {
    console.error("Google verify error:", err);
    throw new UnauthorizedError("Invalid Google token");
  }
  if (!payload?.sub || !payload.email || !payload.email_verified) {
    throw new UnauthorizedError("Google account email is not verified");
  }

  const email = payload.email.toLowerCase();
  const googleId = payload.sub;

  // 2. Pehle googleId se, phir email se dhundo
  let admin = await Admin.findOne({ googleId });
  let isNewUser = false;

  if (!admin) {
    admin = await Admin.findOne({ email });

    if (admin) {
      // Account linking
      admin.googleId = googleId;
      if (!admin.isEmailVerified) {
        // Kisi ne is email se pehle bina verify kiye register kiya tha:
        // uska password hata do, ab sirf asli maalik (Google) access kar sakta hai
        admin.set("password", undefined);
        admin.otpHash = undefined;
        admin.otpExpiresAt = undefined;
        admin.otpAttempts = 0;
        admin.isEmailVerified = true;
      }
      await admin.save();
    } else {
      // 3. Bilkul naya user: workspace + admin
      isNewUser = true;
      const displayName = payload.name?.trim() || email.split("@")[0];
      const workspace = await Workspace.create({
        name: businessName?.trim() || `${displayName}'s School`,
      });
      try {
        admin = await Admin.create({
          workspaceId: workspace._id,
          name: displayName,
          email,
          googleId,
          isEmailVerified: true,
        });
      } catch (err) {
        await Workspace.deleteOne({ _id: workspace._id }); // rollback
        throw err;
      }
    }
  }

  const workspace = await Workspace.findById(admin.workspaceId);
  return { admin, workspace, isNewUser, ...issueTokens(admin) };
};