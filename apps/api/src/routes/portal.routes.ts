import { portalLookupRequestSchema } from "@csc/shared";
import { Router } from "express";
import { portalRateLimiter } from "../middleware/rateLimit.js";
import { lookupStudentStatus } from "../services/portal.service.js";

export const portalRouter = Router();

portalRouter.post("/lookup", portalRateLimiter, async (req, res, next) => {
  try {
    const input = portalLookupRequestSchema.parse(req.body);
    const result = await lookupStudentStatus(input);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
});
