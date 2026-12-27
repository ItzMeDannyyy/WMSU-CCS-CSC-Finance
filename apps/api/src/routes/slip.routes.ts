import { auditSummaryQuerySchema, studentSlipQuerySchema, uuidSchema } from "@csc/shared";
import { Router } from "express";
import { AppError } from "../middleware/errorHandler.js";
import { requireAdmin, requireOfficer } from "../middleware/requireAuth.js";
import { getAuditSummarySlip, getStudentSlip } from "../services/slip.service.js";

export const slipRouter = Router();

slipRouter.get("/student/:id", requireOfficer, async (req, res, next) => {
  try {
    const studentUuid = uuidSchema.parse(req.params["id"]);
    const query = studentSlipQuerySchema.parse(req.query);
    const result = await getStudentSlip(studentUuid, query);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
});

slipRouter.get("/audit-summary", requireOfficer, requireAdmin, async (req, res, next) => {
  try {
    if (!req.auth) {
      throw new AppError(401, "UNAUTHORIZED", "Authentication token is required");
    }
    const query = auditSummaryQuerySchema.parse(req.query);
    const result = await getAuditSummarySlip(query, req.auth.officer);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
});
