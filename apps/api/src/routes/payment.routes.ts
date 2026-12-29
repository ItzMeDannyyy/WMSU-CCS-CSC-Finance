import { createPaymentsSchema, uuidSchema, voidPaymentSchema } from "@csc/shared";
import { Router } from "express";
import { AppError } from "../middleware/errorHandler.js";
import { requireAdmin, requireOfficer } from "../middleware/requireAuth.js";
import {
  assertAdminConfirmationTokenValid,
  consumeAdminConfirmationToken,
} from "../services/feeConfirmation.service.js";
import { recordPayments, voidPayment } from "../services/payment.service.js";

export const paymentRouter = Router();

paymentRouter.post("/", requireOfficer, async (req, res, next) => {
  try {
    if (!req.auth) {
      throw new AppError(401, "UNAUTHORIZED", "Authentication token is required");
    }
    const input = createPaymentsSchema.parse(req.body);
    const result = await recordPayments(input, req.auth.officer.id);
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
});

paymentRouter.post("/:id/void", requireOfficer, requireAdmin, async (req, res, next) => {
  try {
    if (!req.auth) {
      throw new AppError(401, "UNAUTHORIZED", "Authentication token is required");
    }
    const paymentId = uuidSchema.parse(req.params["id"]);
    const input = voidPaymentSchema.parse(req.body);
    assertAdminConfirmationTokenValid(
      req.auth.officer.id,
      req.auth.sessionId,
      input.confirmationToken,
      "voiding a payment record"
    );
    const result = await voidPayment(paymentId, input, req.auth.officer.id);
    consumeAdminConfirmationToken(input.confirmationToken);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
});
