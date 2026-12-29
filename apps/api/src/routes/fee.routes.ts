import {
  createFeeSchema,
  listFeesQuerySchema,
  updateFeeSchema,
  uuidSchema,
  verifyFeeCreatePasswordSchema,
} from "@csc/shared";
import { Router } from "express";
import { AppError } from "../middleware/errorHandler.js";
import { feePasswordConfirmRateLimiter } from "../middleware/rateLimit.js";
import { requireAdmin, requireOfficer } from "../middleware/requireAuth.js";
import { createFee, listFees, updateFee } from "../services/fee.service.js";
import {
  assertAdminConfirmationTokenValid,
  assertFeeCreateTokenValid,
  consumeAdminConfirmationToken,
  consumeFeeCreateToken,
  verifyFinanceHeadPasswordForFeeCreate,
} from "../services/feeConfirmation.service.js";

export const feeRouter = Router();

feeRouter.get("/", requireOfficer, async (req, res, next) => {
  try {
    const query = listFeesQuerySchema.parse(req.query);
    const result = await listFees(query);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
});

feeRouter.post(
  "/verify-password",
  requireOfficer,
  requireAdmin,
  feePasswordConfirmRateLimiter,
  async (req, res, next) => {
    try {
      if (!req.auth) {
        throw new AppError(401, "UNAUTHORIZED", "Authentication token is required");
      }
      const input = verifyFeeCreatePasswordSchema.parse(req.body);
      const result = await verifyFinanceHeadPasswordForFeeCreate(
        req.auth.officer.id,
        req.auth.sessionId,
        input.password
      );
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  }
);

feeRouter.post("/", requireOfficer, requireAdmin, async (req, res, next) => {
  try {
    if (!req.auth) {
      throw new AppError(401, "UNAUTHORIZED", "Authentication token is required");
    }
    const input = createFeeSchema.parse(req.body);
    assertFeeCreateTokenValid(req.auth.officer.id, req.auth.sessionId, input.confirmationToken);
    const result = await createFee(input, req.auth.officer.id);
    consumeFeeCreateToken(input.confirmationToken);
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
});

feeRouter.patch("/:id", requireOfficer, requireAdmin, async (req, res, next) => {
  try {
    if (!req.auth) {
      throw new AppError(401, "UNAUTHORIZED", "Authentication token is required");
    }
    const feeId = uuidSchema.parse(req.params["id"]);
    const input = updateFeeSchema.parse(req.body);
    assertAdminConfirmationTokenValid(
      req.auth.officer.id,
      req.auth.sessionId,
      input.confirmationToken,
      "updating or changing the status of a fee category"
    );
    const result = await updateFee(feeId, input, req.auth.officer.id);
    consumeAdminConfirmationToken(input.confirmationToken);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
});
