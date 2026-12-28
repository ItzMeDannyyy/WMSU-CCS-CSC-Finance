import {
  loginRequestSchema,
  unlockSessionSchema,
  type AuthMeResponse,
} from "@csc/shared";
import { Router } from "express";
import { AppError } from "../middleware/errorHandler.js";
import { loginRateLimiter, sessionUnlockRateLimiter } from "../middleware/rateLimit.js";
import { requireOfficerAllowLocked } from "../middleware/requireAuth.js";
import {
  lockSession,
  loginOfficer,
  logoutSession,
  unlockSession,
} from "../services/auth.service.js";

export const authRouter = Router();

authRouter.post("/login", loginRateLimiter, async (req, res, next) => {
  try {
    const input = loginRequestSchema.parse(req.body);
    const result = await loginOfficer(input);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
});

authRouter.post("/logout", requireOfficerAllowLocked, async (req, res, next) => {
  try {
    if (!req.auth) {
      throw new AppError(401, "UNAUTHORIZED", "Authentication token is required");
    }
    const result = await logoutSession(req.auth.sessionId);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
});

authRouter.post("/lock", requireOfficerAllowLocked, async (req, res, next) => {
  try {
    if (!req.auth) {
      throw new AppError(401, "UNAUTHORIZED", "Authentication token is required");
    }
    const result = await lockSession(req.auth.sessionId);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
});

authRouter.post(
  "/unlock",
  requireOfficerAllowLocked,
  sessionUnlockRateLimiter,
  async (req, res, next) => {
    try {
      if (!req.auth) {
        throw new AppError(401, "UNAUTHORIZED", "Authentication token is required");
      }
      const input = unlockSessionSchema.parse(req.body);
      const result = await unlockSession(req.auth.officer.id, req.auth.sessionId, input.password);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  }
);

authRouter.get("/me", requireOfficerAllowLocked, (req, res, next) => {
  if (!req.auth) {
    next(new AppError(401, "UNAUTHORIZED", "Authentication token is required"));
    return;
  }
  const payload: AuthMeResponse = {
    officer: req.auth.officer,
    isLocked: req.auth.isLocked,
    lockedAtUtc: req.auth.lockedAtUtc,
  };
  res.status(200).json(payload);
});
