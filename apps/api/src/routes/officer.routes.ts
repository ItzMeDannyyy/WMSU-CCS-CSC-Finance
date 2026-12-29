import { createOfficerSchema, updateOfficerSchema, uuidSchema } from "@csc/shared";
import { Router } from "express";
import { AppError } from "../middleware/errorHandler.js";
import { requireAdmin, requireOfficer } from "../middleware/requireAuth.js";
import {
  assertAdminConfirmationTokenValid,
  consumeAdminConfirmationToken,
} from "../services/feeConfirmation.service.js";
import { createOfficer, listOfficers, updateOfficer } from "../services/officer.service.js";

export const officerRouter = Router();

officerRouter.use(requireOfficer, requireAdmin);

officerRouter.get("/", async (_req, res, next) => {
  try {
    const result = await listOfficers();
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
});

officerRouter.post("/", async (req, res, next) => {
  try {
    if (!req.auth) {
      throw new AppError(401, "UNAUTHORIZED", "Authentication token is required");
    }
    const input = createOfficerSchema.parse(req.body);
    const result = await createOfficer(input, req.auth.officer.id);
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
});

officerRouter.patch("/:id", async (req, res, next) => {
  try {
    if (!req.auth) {
      throw new AppError(401, "UNAUTHORIZED", "Authentication token is required");
    }
    const targetId = uuidSchema.parse(req.params["id"]);
    const input = updateOfficerSchema.parse(req.body);
    assertAdminConfirmationTokenValid(
      req.auth.officer.id,
      req.auth.sessionId,
      input.confirmationToken,
      "updating or changing the status of an officer account"
    );
    const result = await updateOfficer(targetId, input, req.auth.officer.id);
    consumeAdminConfirmationToken(input.confirmationToken);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
});
