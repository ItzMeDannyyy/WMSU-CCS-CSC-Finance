import type { HealthResponse } from "@csc/shared";
import { Router } from "express";
import { checkDatabaseConnection } from "../db/client.js";

export const healthRouter = Router();

healthRouter.get("/", async (_req, res, next) => {
  try {
    await checkDatabaseConnection();
    const payload: HealthResponse = {
      ok: true,
      db: "connected",
      serverTimeUtc: new Date().toISOString(),
    };
    res.status(200).json(payload);
  } catch (err) {
    next(err);
  }
});
