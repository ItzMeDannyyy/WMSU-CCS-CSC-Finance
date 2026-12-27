import cors from "cors";
import express from "express";
import { env } from "./env.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";
import { auditRouter } from "./routes/audit.routes.js";
import { authRouter } from "./routes/auth.routes.js";
import { feeRouter } from "./routes/fee.routes.js";
import { healthRouter } from "./routes/health.routes.js";
import { officerRouter } from "./routes/officer.routes.js";
import { paymentRouter } from "./routes/payment.routes.js";
import { portalRouter } from "./routes/portal.routes.js";
import { slipRouter } from "./routes/slip.routes.js";
import { studentRouter } from "./routes/student.routes.js";

const app = express();

const allowedOrigins = new Set(env.CORS_ORIGINS);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.has(origin)) {
        callback(null, true);
        return;
      }
      callback(null, false);
    },
    allowedHeaders: ["Content-Type", "Authorization"],
    methods: ["GET", "POST", "PATCH", "OPTIONS"],
  })
);

const defaultJsonParser = express.json({ limit: "256kb" });
app.use("/api/students/import", express.json({ limit: "6mb" }));
app.use((req, res, next) => {
  if (req.path === "/api/students/import") {
    next();
    return;
  }
  defaultJsonParser(req, res, next);
});

app.use("/api/health", healthRouter);
app.use("/api/auth", authRouter);
app.use("/api/officers", officerRouter);
app.use("/api/fees", feeRouter);
app.use("/api/students", studentRouter);
app.use("/api/payments", paymentRouter);
app.use("/api/audit", auditRouter);
app.use("/api/slips", slipRouter);
app.use("/api/portal", portalRouter);

app.use(notFoundHandler);
app.use(errorHandler);

app.listen(env.PORT, () => {
  console.log(`CSC Finance API listening on http://localhost:${env.PORT}`);
});
