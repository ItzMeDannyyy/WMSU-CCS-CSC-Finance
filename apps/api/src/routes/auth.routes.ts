import { loginRequestSchema, type AuthMeResponse } from "@csc/shared";
import { Router } from "express";
import { AppError } from "../middleware/errorHandler.js";
import { loginRateLimiter } from "../middleware/rateLimit.js";
import { requireOfficer } from "../middleware/requireAuth.js";
import { loginOfficer, logoutSession } from "../services/auth.service.js";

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

authRouter.post("/logout", requireOfficer, async (req, res, next) => {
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

authRouter.get("/me", requireOfficer, (req, res, next) => {
  if (!req.auth) {
    next(new AppError(401, "UNAUTHORIZED", "Authentication token is required"));
    return;
  }
  const payload: AuthMeResponse = { officer: req.auth.officer };
  res.status(200).json(payload);
});
