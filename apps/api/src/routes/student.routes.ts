import {
  createStudentSchema,
  importStudentsSchema,
  listStudentsQuerySchema,
  updateStudentSchema,
  uuidSchema,
} from "@csc/shared";
import { Router } from "express";
import { AppError } from "../middleware/errorHandler.js";
import { requireAdmin, requireOfficer } from "../middleware/requireAuth.js";
import {
  assertAdminConfirmationTokenValid,
  consumeAdminConfirmationToken,
} from "../services/feeConfirmation.service.js";
import {
  createStudent,
  importStudentsCsv,
  listStudents,
  updateStudent,
} from "../services/student.service.js";

export const studentRouter = Router();

studentRouter.post("/import", requireOfficer, requireAdmin, async (req, res, next) => {
  try {
    if (!req.auth) {
      throw new AppError(401, "UNAUTHORIZED", "Authentication token is required");
    }
    const input = importStudentsSchema.parse(req.body);
    const result = await importStudentsCsv(input, req.auth.officer.id);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
});

studentRouter.get("/", requireOfficer, async (req, res, next) => {
  try {
    const query = listStudentsQuerySchema.parse(req.query);
    const result = await listStudents(query);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
});

studentRouter.post("/", requireOfficer, requireAdmin, async (req, res, next) => {
  try {
    if (!req.auth) {
      throw new AppError(401, "UNAUTHORIZED", "Authentication token is required");
    }
    const input = createStudentSchema.parse(req.body);
    const result = await createStudent(input, req.auth.officer.id);
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
});

studentRouter.patch("/:id", requireOfficer, requireAdmin, async (req, res, next) => {
  try {
    if (!req.auth) {
      throw new AppError(401, "UNAUTHORIZED", "Authentication token is required");
    }
    const studentUuid = uuidSchema.parse(req.params["id"]);
    const input = updateStudentSchema.parse(req.body);
    assertAdminConfirmationTokenValid(
      req.auth.officer.id,
      req.auth.sessionId,
      input.confirmationToken,
      "updating a student record"
    );
    const result = await updateStudent(studentUuid, input, req.auth.officer.id);
    consumeAdminConfirmationToken(input.confirmationToken);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
});
