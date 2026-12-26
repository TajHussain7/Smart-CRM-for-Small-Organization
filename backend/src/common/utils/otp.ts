import crypto from "crypto";

export const generateOtp = (): string =>
  crypto.randomInt(0, 1_000_000).toString().padStart(6, "0");

export const hashOtp = (otp: string): string =>
  crypto.createHmac("sha256", process.env.JWT_SECRET as string).update(otp).digest("hex");

export const safeEqual = (a: string, b: string): boolean => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};