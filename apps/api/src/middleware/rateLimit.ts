import type { ApiErrorEnvelope } from "@csc/shared";
import { rateLimit } from "express-rate-limit";
import { env } from "../env.js";

function createRateLimitResponse(message: string): ApiErrorEnvelope {
  return {
    error: {
      code: "RATE_LIMITED",
      message,
    },
  };
}

export const loginRateLimiter = rateLimit({
  windowMs: env.LOGIN_RATE_LIMIT_WINDOW_MS,
  limit: env.LOGIN_RATE_LIMIT_MAX,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  handler(_req, res) {
    res
      .status(429)
      .json(
        createRateLimitResponse("Too many failed login attempts. Please wait and try again.")
      );
  },
});

export const sessionUnlockRateLimiter = rateLimit({
  windowMs: env.LOGIN_RATE_LIMIT_WINDOW_MS,
  limit: env.LOGIN_RATE_LIMIT_MAX,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  handler(_req, res) {
    res
      .status(429)
      .json(
        createRateLimitResponse("Too many failed unlock attempts. Please wait and try again.")
      );
  },
});

export const feePasswordConfirmRateLimiter = rateLimit({
  windowMs: env.LOGIN_RATE_LIMIT_WINDOW_MS,
  limit: env.LOGIN_RATE_LIMIT_MAX,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  handler(_req, res) {
    res
      .status(429)
      .json(
        createRateLimitResponse(
          "Too many failed password confirmation attempts. Please wait and try again."
        )
      );
  },
});

export const portalRateLimiter = rateLimit({
  windowMs: env.PORTAL_RATE_LIMIT_WINDOW_MS,
  limit: env.PORTAL_RATE_LIMIT_MAX,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  handler(_req, res) {
    res
      .status(429)
      .json(
        createRateLimitResponse("Too many failed lookup attempts. Please wait and try again.")
      );
  },
});
