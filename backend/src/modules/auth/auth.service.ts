import { Admin } from "./admin.model";
import { Workspace } from "../workspaces/workspace.model";
import { hashPassword, comparePassword } from "../../common/utils/password";
import { signAccessToken, signRefreshToken, verifyRefreshToken } from "../../common/utils/jwt";
import { ConflictError, UnauthorizedError } from "../../common/errors";

interface RegisterInput {
  name: string;
  email: string;
  password: string;
  businessName: string;
}

export const registerAdmin = async (input: RegisterInput) => {
  const existing = await Admin.findOne({ email: input.email.toLowerCase() });
  if (existing) throw new ConflictError("Email already registered");

  const workspace = await Workspace.create({ name: input.businessName });

  try {
    const admin = await Admin.create({
      workspaceId: workspace._id,
      name: input.name,
      email: input.email,
      password: await hashPassword(input.password),
    });

    const payload = { userId: admin._id.toString(), workspaceId: workspace._id.toString() };
    return {
      admin,
      workspace,
      accessToken: signAccessToken(payload),
      refreshToken: signRefreshToken(payload),
    };
  } catch (err) {
    await Workspace.deleteOne({ _id: workspace._id }); // rollback
    throw err;
  }
};

export const loginAdmin = async (email: string, password: string) => {
  const admin = await Admin.findOne({ email: email.toLowerCase() }).select("+password");
  if (!admin || !(await comparePassword(password, admin.password))) {
    throw new UnauthorizedError("Invalid email or password");
  }

  const workspace = await Workspace.findById(admin.workspaceId);
  if (!workspace) {
    throw new UnauthorizedError("Workspace not found for this account.");
  }

  const payload = { userId: admin._id.toString(), workspaceId: admin.workspaceId.toString() };
  return {
    admin,
    workspace,
    accessToken: signAccessToken(payload),
    refreshToken: signRefreshToken(payload),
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

  return signAccessToken({ userId: decoded.userId, workspaceId: decoded.workspaceId });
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

  const payload = { userId: admin._id.toString(), workspaceId: workspace._id.toString() };
  return {
    admin,
    workspace,
    accessToken: signAccessToken(payload),
    refreshToken: signRefreshToken(payload),
  };
};
