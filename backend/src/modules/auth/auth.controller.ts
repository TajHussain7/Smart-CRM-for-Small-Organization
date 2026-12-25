import { Request, Response, NextFunction } from "express";
import { registerAdmin, loginAdmin, refreshAccessToken, loginDemoAdmin } from "./auth.service";
import { sendSuccess } from "../../common/utils/apiResponse";
import { BadRequestError } from "../../common/errors";

export const register = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { admin, workspace, accessToken, refreshToken } = await registerAdmin(req.body);
    return sendSuccess(res, 201, "Registration successful", {
      accessToken,
      refreshToken,
      user: { id: admin._id, name: admin.name, email: admin.email },
      workspace: { id: workspace._id, name: workspace.name },
    });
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
      user: { id: admin._id, name: admin.name, email: admin.email },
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