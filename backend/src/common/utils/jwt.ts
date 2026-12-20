import jwt from "jsonwebtoken";
import { env } from "../../config/env";
import { AuthPayload } from "../types/auth.types";

export type JwtPayload = AuthPayload;

export const signAccessToken = (payload: AuthPayload): string =>
  jwt.sign(payload, env.jwtSecret, { expiresIn: "15m" });

export const signRefreshToken = (payload: AuthPayload): string =>
  jwt.sign(payload, env.jwtRefreshSecret, { expiresIn: "30d" });

export const verifyAccessToken = (token: string): AuthPayload =>
  jwt.verify(token, env.jwtSecret) as AuthPayload;

export const verifyRefreshToken = (token: string): AuthPayload =>
  jwt.verify(token, env.jwtRefreshSecret) as AuthPayload;