import { Workspace } from "./workspace.model";
import { Admin } from "../auth/admin.model";
import { NotFoundError } from "../../common/errors";

export const getMyWorkspace = async (workspaceId?: string, userId?: string) => {
  let targetId = workspaceId;

  if (!targetId && userId) {
    const admin = await Admin.findById(userId).lean();
    targetId = admin?.workspaceId?.toString();
  }

  if (!targetId) {
    throw new NotFoundError("No workspace found for this account.");
  }

  const workspace = await Workspace.findById(targetId);
  if (!workspace) {
    throw new NotFoundError("Workspace not found for this account.");
  }

  return workspace;
};
