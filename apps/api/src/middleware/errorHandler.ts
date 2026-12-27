import type { ApiErrorDetail, ApiErrorEnvelope, ErrorCode } from "@csc/shared";
import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: ErrorCode;
  public readonly details?: ApiErrorDetail[];

  constructor(
    statusCode: number,
    code: ErrorCode,
    message: string,
    details?: ApiErrorDetail[]
  ) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

function sendError(
  res: Response,
  statusCode: number,
  code: ErrorCode,
  message: string,
  details?: ApiErrorDetail[]
): void {
  const payload: ApiErrorEnvelope = {
    error: details && details.length > 0 ? { code, message, details } : { code, message },
  };
  res.status(statusCode).json(payload);
}

interface PgErrorShape {
  code?: string;
  constraint?: string;
  cause?: {
    code?: string;
    constraint?: string;
  };
}

function extractPgError(err: unknown): { code?: string; constraint?: string } | null {
  if (typeof err !== "object" || err === null) return null;
  const candidate = err as PgErrorShape;
  if (typeof candidate.code === "string") {
    return { code: candidate.code, constraint: candidate.constraint };
  }
  if (candidate.cause && typeof candidate.cause.code === "string") {
    return { code: candidate.cause.code, constraint: candidate.cause.constraint };
  }
  return null;
}

function isPayloadTooLargeError(err: unknown): boolean {
  if (typeof err !== "object" || err === null) return false;
  const candidate = err as { type?: unknown; status?: unknown; statusCode?: unknown };
  return (
    candidate.type === "entity.too.large" ||
    candidate.status === 413 ||
    candidate.statusCode === 413
  );
}

export function notFoundHandler(_req: Request, res: Response): void {
  sendError(res, 404, "NOT_FOUND", "Route not found");
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  next: NextFunction
): void {
  if (res.headersSent) {
    next(err);
    return;
  }

  if (err instanceof AppError) {
    sendError(res, err.statusCode, err.code, err.message, err.details);
    return;
  }

  if (err instanceof ZodError) {
    const details: ApiErrorDetail[] = err.issues.map((issue) => ({
      field: issue.path.length > 0 ? issue.path.join(".") : "body",
      issue: issue.message,
    }));
    sendError(res, 400, "VALIDATION_ERROR", "Validation failed", details);
    return;
  }

  if (isPayloadTooLargeError(err)) {
    sendError(res, 413, "PAYLOAD_TOO_LARGE", "Request payload exceeds the allowed size limit");
    return;
  }

  if (err instanceof SyntaxError && "body" in err) {
    sendError(res, 400, "VALIDATION_ERROR", "Malformed JSON request body");
    return;
  }

  const pgErr = extractPgError(err);
  if (pgErr) {
    if (pgErr.code === "23505") {
      if (pgErr.constraint === "ux_payments_active_student_fee") {
        sendError(
          res,
          409,
          "DUPLICATE_PAYMENT",
          "This student already has an active PAID record for one or more selected fees"
        );
        return;
      }
      sendError(res, 409, "CONFLICT", "A record with the same unique value already exists");
      return;
    }

    if (pgErr.code === "22P02") {
      sendError(res, 400, "VALIDATION_ERROR", "Invalid identifier or input syntax");
      return;
    }
  }

  console.error("Unhandled API error:", err);
  sendError(res, 500, "INTERNAL_ERROR", "An unexpected internal error occurred");
}
