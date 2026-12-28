import type { AuthOfficer } from "@csc/shared";
import type { NextFunction, Request, Response } from "express";
import { authenticateBearerToken } from "../services/auth.service.js";
import { AppError } from "./errorHandler.js";

export interface AuthenticatedOfficerContext {
  sessionId: string;
  isLocked: boolean;
  lockedAtUtc: string | null;
  officer: AuthOfficer;
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthenticatedOfficerContext;
    }
  }
}

function extractBearerToken(headerValue: string | undefined): string | null {
  if (!headerValue) return null;
  const parts = headerValue.split(" ");
  if (parts.length !== 2) return null;
  const [scheme, token] = parts;
  if (!scheme || scheme.toLowerCase() !== "bearer" || !token || token.trim().length === 0) {
    return null;
  }
  return token.trim();
}

export async function requireOfficerAllowLocked(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const token = extractBearerToken(req.headers.authorization);
    if (!token) {
      throw new AppError(401, "UNAUTHORIZED", "Authentication token is required");
    }
    const session = await authenticateBearerToken(token);
    req.auth = session;
    next();
  } catch (err) {
    next(err);
  }
}

export async function requireOfficer(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const token = extractBearerToken(req.headers.authorization);
    if (!token) {
      throw new AppError(401, "UNAUTHORIZED", "Authentication token is required");
    }
    const session = await authenticateBearerToken(token);
    if (session.isLocked) {
      throw new AppError(
        423,
        "SESSION_LOCKED",
        "Workstation is in idle lock mode. Unlock with your password to continue."
      );
    }
    req.auth = session;
    next();
  } catch (err) {
    next(err);
  }
}

export function requireAdmin(req: Request, _res: Response, next: NextFunction): void {
  if (!req.auth) {
    next(new AppError(401, "UNAUTHORIZED", "Authentication token is required"));
    return;
  }
  if (req.auth.officer.role !== "FINANCE_ADMIN") {
    next(new AppError(403, "FORBIDDEN", "Finance Admin role is required for this action"));
    return;
  }
  next();
}
