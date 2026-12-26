import { Request, Response, NextFunction } from "express";
import {
  registerAdmin,
  loginAdmin,
  verifyOtp,
  resendOtp,
  refreshAccessToken,
  googleLogin,
} from "./auth.service";
import { sendSuccess } from "../../common/utils/apiResponse";
import { BadRequestError } from "../../common/errors";
export const register = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await registerAdmin(req.body);
    return sendSuccess(res, 201, "Verification code sent to your email", result);
  } catch (error) {
    next(error);
  }
};

export const verifyOtpHandler = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { email, otp } = req.body;
    const { admin, workspace, accessToken, refreshToken } = await verifyOtp(email, otp);
    return sendSuccess(res, 200, "Email verified", {
      accessToken,
      refreshToken,
      user: { id: admin._id, name: admin.name, email: admin.email },
      workspace: workspace ? { id: workspace._id, name: workspace.name } : null,
    });
  } catch (error) {
    next(error);
  }
};

export const resendOtpHandler = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await resendOtp(req.body.email);
    return sendSuccess(res, 200, "If the email is registered, a new code has been sent", null);
  } catch (error) {
    next(error);
  }
};

export const login = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { email, password } = req.body;
    const { admin, accessToken, refreshToken } = await loginAdmin(email, password);
    return sendSuccess(res, 200, "Login successful", {
      accessToken,
      refreshToken,
      user: { id: admin._id, name: admin.name, email: admin.email },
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
export const googleHandler = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { idToken, businessName } = req.body;
    const { admin, workspace, isNewUser, accessToken, refreshToken } = await googleLogin(
      idToken,
      businessName
    );
    return sendSuccess(res, isNewUser ? 201 : 200, "Google sign-in successful", {
      accessToken,
      refreshToken,
      isNewUser,
      user: { id: admin._id, name: admin.name, email: admin.email },
      workspace: workspace ? { id: workspace._id, name: workspace.name } : null,
    });
  } catch (error) {
    next(error);
  }
};