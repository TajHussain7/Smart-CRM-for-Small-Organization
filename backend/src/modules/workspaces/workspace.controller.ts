import { Request, Response, NextFunction } from "express";
import { sendSuccess } from "../../common/utils/apiResponse";
import { getMyWorkspace } from "./workspace.service";

export const getMine = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const workspace = await getMyWorkspace(req.user?.workspaceId, req.user?.userId);
    return sendSuccess(res, 200, "Workspace fetched successfully", workspace);
  } catch (error) {
    next(error);
  }
};
