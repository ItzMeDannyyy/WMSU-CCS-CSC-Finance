import { auditLogsQuerySchema, auditSummaryQuerySchema } from "@csc/shared";
import { Router } from "express";
import { requireOfficer } from "../middleware/requireAuth.js";
import { getAuditLogs, getAuditSummary } from "../services/audit.service.js";

export const auditRouter = Router();

auditRouter.use(requireOfficer);

auditRouter.get("/summary", async (req, res, next) => {
  try {
    const query = auditSummaryQuerySchema.parse(req.query);
    const result = await getAuditSummary(query);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
});

auditRouter.get("/logs", async (req, res, next) => {
  try {
    const query = auditLogsQuerySchema.parse(req.query);
    const result = await getAuditLogs(query);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
});
