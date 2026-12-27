import { Request, Response, NextFunction } from "express";
import {
  registerAdmin,
  verifyRegistrationOtp,
  resendVerificationOtp,
  requestPasswordReset,
  resendPasswordResetOtp,
  verifyPasswordResetOtp,
  resetPasswordWithToken,
  loginAdmin,
  refreshAccessToken,
  loginDemoAdmin,
  getProfile as getProfileService,
  updateProfile as updateProfileService,
} from "./auth.service";
import { sendSuccess } from "../../common/utils/apiResponse";
import { BadRequestError } from "../../common/errors";

export const register = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await registerAdmin(req.body);
    return sendSuccess(
      res,
      200,
      "If this email can be registered, we have sent a 6-digit verification code to your inbox.",
      result
    );
  } catch (error) {
    next(error);
  }
};

export const verifyEmail = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { email, otp } = req.body;
    const { admin, workspace, accessToken, refreshToken, welcomeEmailSent } =
      await verifyRegistrationOtp(email, otp);

    return sendSuccess(res, 200, "Email verified successfully. Welcome to Smart CRM!", {
      accessToken,
      refreshToken,
      welcomeEmailSent,
      user: {
        id: admin._id,
        name: admin.name,
        email: admin.email,
        isEmailVerified: true,
      },
      workspace: {
        id: workspace._id,
        name: workspace.name,
        schoolEnabled: workspace.schoolEnabled,
        gymEnabled: workspace.gymEnabled,
        barberEnabled: workspace.barberEnabled,
        isDemo: workspace.isDemo,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const resendVerification = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { email } = req.body;
    const result = await resendVerificationOtp(email);
    return sendSuccess(
      res,
      200,
      "If this email has a pending verification, a new verification code has been sent.",
      result
    );
  } catch (error) {
    next(error);
  }
};

export const forgotPassword = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { email } = req.body;
    const result = await requestPasswordReset(email);
    return sendSuccess(
      res,
      200,
      "If an account exists with this email, a password reset code has been sent.",
      result
    );
  } catch (error) {
    next(error);
  }
};

export const resendReset = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { email } = req.body;
    const result = await resendPasswordResetOtp(email);
    return sendSuccess(
      res,
      200,
      "If an account exists with this email, a new password reset code has been sent.",
      result
    );
  } catch (error) {
    next(error);
  }
};

export const verifyResetOtp = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { email, otp } = req.body;
    const result = await verifyPasswordResetOtp(email, otp);
    return sendSuccess(res, 200, "Code verified. You can now set a new password.", result);
  } catch (error) {
    next(error);
  }
};

export const resetPassword = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { email, resetToken, newPassword } = req.body;
    const result = await resetPasswordWithToken(email, resetToken, newPassword);
    return sendSuccess(
      res,
      200,
      "Your password has been reset successfully. Please sign in with your new password.",
      result
    );
  } catch (error) {
    next(error);
  }
};

export const login = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { email, password } = req.body;
    const { admin, workspace, accessToken, refreshToken } = await loginAdmin(email, password);
    return sendSuccess(res, 200, "Login successful", {
      accessToken,
      refreshToken,
      user: {
        id: admin._id,
        name: admin.name,
        email: admin.email,
        isEmailVerified: admin.isEmailVerified !== false,
      },
      workspace: {
        id: workspace._id,
        name: workspace.name,
        schoolEnabled: workspace.schoolEnabled,
        gymEnabled: workspace.gymEnabled,
        barberEnabled: workspace.barberEnabled,
        isDemo: workspace.isDemo,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const loginDemo = async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const { admin, workspace, accessToken, refreshToken } = await loginDemoAdmin();
    return sendSuccess(res, 200, "Demo login successful", {
      accessToken,
      refreshToken,
      user: { id: admin._id, name: admin.name, email: admin.email, isDemo: true },
      workspace: {
        id: workspace._id,
        name: workspace.name,
        schoolEnabled: workspace.schoolEnabled,
        gymEnabled: workspace.gymEnabled,
        barberEnabled: workspace.barberEnabled,
        isDemo: true,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const refresh = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) throw new BadRequestError("Refresh token is required");
    const accessToken = await refreshAccessToken(refreshToken);
    return sendSuccess(res, 200, "Token refreshed", { accessToken });
  } catch (error) {
    next(error);
  }
};

export const getMe = async (req: Request, res: Response, next: NextFunction) => {
  try {
    return sendSuccess(res, 200, "Current user context", {
      userId: req.user?.userId,
      workspaceId: req.user?.workspaceId,
    });
  } catch (error) {
    next(error);
  }
};
const profileView = (admin: any) => ({
  id: admin._id,
  name: admin.name,
  email: admin.email,
  isEmailVerified: admin.isEmailVerified !== false,
  phone: admin.phone ?? "",
  address: admin.address ?? "",
  bio: admin.bio ?? "",
});

export const getProfile = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { admin } = await getProfileService(req.user!.userId, req.user!.workspaceId);
    return sendSuccess(res, 200, "Profile fetched", profileView(admin));
  } catch (error) {
    next(error);
  }
};

export const updateProfile = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const admin = await updateProfileService(req.user!.userId, req.user!.workspaceId, req.body);
    return sendSuccess(res, 200, "Profile updated", profileView(admin));
  } catch (error) {
    next(error);
  }
};