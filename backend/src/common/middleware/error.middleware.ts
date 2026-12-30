import { Request, Response, NextFunction } from "express";
import { env } from "../../config/env";

const friendlyDuplicateMessage = (err: any): string => {
  const fields = Object.keys(err?.keyPattern || err?.keyValue || {});
  if (fields.includes("invoiceNumber")) {
    return "An invoice number conflict occurred. Please try generating invoices again.";
  }
  if (fields.includes("email")) {
    return "An account or record with this email address already exists.";
  }
  if (fields.includes("phone")) {
    return "A record with this phone number already exists.";
  }
  if (fields.includes("studentId")) {
    return "A student with this Student ID already exists in your workspace.";
  }
  return "A matching record already exists. Please check your details and try again.";
};

export const errorHandler = (
  err: any,
  _req: Request,
  res: Response,
  _next: NextFunction
) => {
  const statusCode = err?.statusCode || 500;
  if (statusCode >= 500) {
    console.error(`[Error] ${err?.name || "Error"}: ${err?.message || "Unexpected error"}`);
  }

  if (err?.code === 11000) {
    return res.status(409).json({
      success: false,
      message: friendlyDuplicateMessage(err),
    });
  }

  if (err?.name === "ValidationError" && err?.errors) {
    const firstIssue = Object.values(err.errors)[0] as { message?: string } | undefined;
    return res.status(400).json({
      success: false,
      message: firstIssue?.message || "Please check the entered details and try again.",
    });
  }

  if (err?.name === "CastError") {
    return res.status(400).json({
      success: false,
      message: "The requested record could not be found. Please check and try again.",
    });
  }

  const message =
    statusCode >= 500 && env.nodeEnv === "production"
      ? "Something went wrong on our side. Please try again in a moment."
      : err?.message || "Something went wrong. Please try again.";

  const payload: Record<string, unknown> = {
    success: false,
    message,
  };
  if (err?.code) payload.code = err.code;
  if (err?.data && typeof err.data === "object") payload.data = err.data;

  return res.status(statusCode).json(payload);
};

export const notFound = (_req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    message: "The requested page or service was not found.",
  });
};