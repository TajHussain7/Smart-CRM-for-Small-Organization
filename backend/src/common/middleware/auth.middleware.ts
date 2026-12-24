import { Request, Response, NextFunction } from "express";
import { verifyAccessToken } from "../utils/jwt";
import { UnauthorizedError } from "../errors";

export const authenticate = (req: Request, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return next(new UnauthorizedError("No token provided"));
  }
  try {
    const decoded = verifyAccessToken(authHeader.split(" ")[1]);
    req.user = { userId: decoded.userId, workspaceId: decoded.workspaceId };
    next();
  } catch {
    next(new UnauthorizedError("Invalid or expired token"));
  }
};