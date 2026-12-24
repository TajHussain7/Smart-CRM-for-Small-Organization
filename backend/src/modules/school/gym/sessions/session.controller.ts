import { Request, Response, NextFunction } from "express";
import { createSession, getSessions, updateSessionStatus } from "./session.service";
import { sendSuccess } from "../../../../common/utils/apiResponse";

export const create = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const session = await createSession({ workspaceId: req.user!.workspaceId, ...req.body });
    return sendSuccess(res, 201, "Gym session booked", session);
  } catch (error) {
    next(error);
  }
};

export const list = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const sessions = await getSessions(req.user!.workspaceId);
    return sendSuccess(res, 200, "Sessions fetched", sessions);
  } catch (error) {
    next(error);
  }
};

export const updateStatus = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const session = await updateSessionStatus(
      req.user!.workspaceId,
      req.params.id as string,
      req.body.status
    );
    return sendSuccess(res, 200, "Session status updated", session);
  } catch (error) {
    next(error);
  }
};