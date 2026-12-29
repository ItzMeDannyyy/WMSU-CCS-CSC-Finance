import type {
  AcademicPeriod,
  CreateOfficerRequest,
  ListOfficersResponse,
  OfficerRecord,
  OfficerResponse,
  OfficerRole,
  UpdateOfficerRequest,
} from "@csc/shared";
import bcrypt from "bcryptjs";
import { and, asc, eq, isNull, ne } from "drizzle-orm";
import { db } from "../db/client.js";
import {
  auditLogs,
  feeCategories,
  officerFeeAssignments,
  officerSessions,
  officers,
} from "../db/schema.js";
import { AppError } from "../middleware/errorHandler.js";

const BCRYPT_COST = 12;

interface OfficerRow {
  id: string;
  username: string;
  fullName: string;
  studentId: string | null;
  schoolEmail: string | null;
  role: string;
  isActive: boolean;
  assignedFeeCategoryId: string | null;
  assignedFeeCategoryName: string | null;
  assignedFeeAcademicPeriod: AcademicPeriod | null;
  createdAt: Date;
  updatedAt: Date;
}

function asOfficerRole(role: string): OfficerRole {
  if (role === "FINANCE_ADMIN" || role === "COUNCIL_COLLECTOR") {
    return role;
  }
  throw new AppError(500, "INTERNAL_ERROR", "Invalid officer role state");
}

function toOfficerRecord(row: OfficerRow): OfficerRecord {
  return {
    id: row.id,
    username: row.username,
    fullName: row.fullName,
    studentId: row.studentId ?? null,
    schoolEmail: row.schoolEmail ?? null,
    role: asOfficerRole(row.role),
    isActive: row.isActive,
    assignedFeeCategoryId: row.assignedFeeCategoryId ?? null,
    assignedFeeCategoryName: row.assignedFeeCategoryName ?? null,
    assignedFeeAcademicPeriod: row.assignedFeeAcademicPeriod ?? null,
    createdAtUtc: row.createdAt.toISOString(),
    updatedAtUtc: row.updatedAt.toISOString(),
  };
}

export async function listOfficers(): Promise<ListOfficersResponse> {
  const rows = await db
    .select({
      id: officers.id,
      username: officers.username,
      fullName: officers.fullName,
      studentId: officers.studentId,
      schoolEmail: officers.schoolEmail,
      role: officers.role,
      isActive: officers.isActive,
      assignedFeeCategoryId: officerFeeAssignments.feeCategoryId,
      assignedFeeCategoryName: feeCategories.name,
      assignedFeeAcademicPeriod: feeCategories.academicPeriod,
      createdAt: officers.createdAt,
      updatedAt: officers.updatedAt,
    })
    .from(officers)
    .leftJoin(officerFeeAssignments, eq(officerFeeAssignments.officerId, officers.id))
    .leftJoin(feeCategories, eq(feeCategories.id, officerFeeAssignments.feeCategoryId))
    .orderBy(asc(officers.createdAt));

  return { officers: rows.map(toOfficerRecord) };
}

export async function createOfficer(
  input: CreateOfficerRequest,
  actorOfficerId: string
): Promise<OfficerResponse> {
  const passwordHash = await bcrypt.hash(input.password, BCRYPT_COST);

  const created = await db.transaction(async (tx) => {
    const existing = await tx
      .select({ id: officers.id })
      .from(officers)
      .where(eq(officers.username, input.username))
      .limit(1);

    if (existing.length > 0) {
      throw new AppError(409, "CONFLICT", "An officer with that username already exists");
    }

    const existingEmail = await tx
      .select({ id: officers.id })
      .from(officers)
      .where(eq(officers.schoolEmail, input.schoolEmail))
      .limit(1);

    if (existingEmail.length > 0) {
      throw new AppError(409, "CONFLICT", "An officer with that school email already exists");
    }

    const existingStudentId = await tx
      .select({ id: officers.id })
      .from(officers)
      .where(eq(officers.studentId, input.studentId))
      .limit(1);

    if (existingStudentId.length > 0) {
      throw new AppError(409, "CONFLICT", "An officer with that student ID already exists");
    }

    let assignedFee: {
      id: string;
      name: string;
      academicPeriod: AcademicPeriod;
    } | null = null;

    if (input.role === "COUNCIL_COLLECTOR") {
      if (!input.assignedFeeCategoryId) {
        throw new AppError(
          400,
          "VALIDATION_ERROR",
          "Assigned fee category is required for Council Collector accounts",
          [
            {
              field: "assignedFeeCategoryId",
              issue: "Assigned fee category is required for Council Collector accounts",
            },
          ]
        );
      }

      const [fee] = await tx
        .select({
          id: feeCategories.id,
          name: feeCategories.name,
          academicPeriod: feeCategories.academicPeriod,
          isActive: feeCategories.isActive,
        })
        .from(feeCategories)
        .where(eq(feeCategories.id, input.assignedFeeCategoryId))
        .limit(1);

      if (!fee || !fee.isActive) {
        throw new AppError(
          400,
          "VALIDATION_ERROR",
          "Selected fee category does not exist or is inactive",
          [
            {
              field: "assignedFeeCategoryId",
              issue: "Selected fee category does not exist or is inactive",
            },
          ]
        );
      }

      assignedFee = {
        id: fee.id,
        name: fee.name,
        academicPeriod: fee.academicPeriod,
      };
    }

    const [inserted] = await tx
      .insert(officers)
      .values({
        username: input.username,
        fullName: input.fullName,
        studentId: input.studentId,
        schoolEmail: input.schoolEmail,
        passwordHash,
        role: input.role,
        isActive: true,
      })
      .returning({
        id: officers.id,
        username: officers.username,
        fullName: officers.fullName,
        studentId: officers.studentId,
        schoolEmail: officers.schoolEmail,
        role: officers.role,
        isActive: officers.isActive,
        createdAt: officers.createdAt,
        updatedAt: officers.updatedAt,
      });

    if (!inserted) {
      throw new AppError(500, "INTERNAL_ERROR", "Failed to create officer account");
    }

    if (assignedFee) {
      await tx.insert(officerFeeAssignments).values({
        officerId: inserted.id,
        feeCategoryId: assignedFee.id,
        assignedByOfficerId: actorOfficerId,
      });
    }

    await tx.insert(auditLogs).values({
      eventType: "OFFICER_CREATED",
      entityType: "officer",
      entityId: inserted.id,
      actorOfficerId,
      metadata: {
        username: inserted.username,
        fullName: inserted.fullName,
        studentId: inserted.studentId,
        schoolEmail: inserted.schoolEmail,
        role: inserted.role,
        isActive: inserted.isActive,
        assignedFeeCategoryId: assignedFee?.id ?? null,
        assignedFeeCategoryName: assignedFee?.name ?? null,
      },
    });

    return {
      ...inserted,
      assignedFeeCategoryId: assignedFee?.id ?? null,
      assignedFeeCategoryName: assignedFee?.name ?? null,
      assignedFeeAcademicPeriod: assignedFee?.academicPeriod ?? null,
    };
  });

  return { officer: toOfficerRecord(created) };
}

export async function updateOfficer(
  targetId: string,
  input: UpdateOfficerRequest,
  actorOfficerId: string
): Promise<OfficerResponse> {
  const newPasswordHash =
    input.password !== undefined ? await bcrypt.hash(input.password, BCRYPT_COST) : undefined;

  const updated = await db.transaction(async (tx) => {
    const [target] = await tx
      .select({
        id: officers.id,
        username: officers.username,
        fullName: officers.fullName,
        studentId: officers.studentId,
        schoolEmail: officers.schoolEmail,
        role: officers.role,
        isActive: officers.isActive,
      })
      .from(officers)
      .where(eq(officers.id, targetId))
      .for("update")
      .limit(1);

    if (!target) {
      throw new AppError(404, "NOT_FOUND", "Officer account not found");
    }

    const [currentAssignment] = await tx
      .select({
        feeCategoryId: officerFeeAssignments.feeCategoryId,
        feeName: feeCategories.name,
        academicPeriod: feeCategories.academicPeriod,
      })
      .from(officerFeeAssignments)
      .innerJoin(feeCategories, eq(feeCategories.id, officerFeeAssignments.feeCategoryId))
      .where(eq(officerFeeAssignments.officerId, targetId))
      .limit(1);

    if (targetId === actorOfficerId && input.isActive === false) {
      throw new AppError(400, "VALIDATION_ERROR", "You cannot deactivate your own account");
    }

    if (
      targetId === actorOfficerId &&
      input.role !== undefined &&
      input.role !== "FINANCE_ADMIN"
    ) {
      throw new AppError(
        400,
        "VALIDATION_ERROR",
        "You cannot demote your own Finance Admin role"
      );
    }

    const nextRole = input.role ?? target.role;
    const nextIsActive = input.isActive ?? target.isActive;

    if (
      target.role === "FINANCE_ADMIN" &&
      target.isActive &&
      (nextRole !== "FINANCE_ADMIN" || !nextIsActive)
    ) {
      const activeAdmins = await tx
        .select({ id: officers.id })
        .from(officers)
        .where(and(eq(officers.role, "FINANCE_ADMIN"), eq(officers.isActive, true)))
        .for("update");

      if (activeAdmins.length <= 1) {
        throw new AppError(
          400,
          "VALIDATION_ERROR",
          "Cannot deactivate or demote the last active Finance Admin"
        );
      }
    }

    const updateSet: {
      fullName?: string;
      studentId?: string;
      schoolEmail?: string;
      role?: string;
      isActive?: boolean;
      passwordHash?: string;
      updatedAt: Date;
    } = {
      updatedAt: new Date(),
    };
    const updatedFields: string[] = [];

    if (input.fullName !== undefined) {
      updateSet.fullName = input.fullName;
      updatedFields.push("fullName");
    }
    if (input.studentId !== undefined && input.studentId !== target.studentId) {
      const duplicateStudentId = await tx
        .select({ id: officers.id })
        .from(officers)
        .where(and(eq(officers.studentId, input.studentId), ne(officers.id, targetId)))
        .limit(1);
      if (duplicateStudentId.length > 0) {
        throw new AppError(409, "CONFLICT", "An officer with that student ID already exists");
      }
      updateSet.studentId = input.studentId;
      updatedFields.push("studentId");
    }
    if (input.schoolEmail !== undefined && input.schoolEmail !== target.schoolEmail) {
      const duplicateEmail = await tx
        .select({ id: officers.id })
        .from(officers)
        .where(and(eq(officers.schoolEmail, input.schoolEmail), ne(officers.id, targetId)))
        .limit(1);
      if (duplicateEmail.length > 0) {
        throw new AppError(409, "CONFLICT", "An officer with that school email already exists");
      }
      updateSet.schoolEmail = input.schoolEmail;
      updatedFields.push("schoolEmail");
    }
    if (input.role !== undefined) {
      updateSet.role = input.role;
      updatedFields.push("role");
    }
    if (input.isActive !== undefined) {
      updateSet.isActive = input.isActive;
      updatedFields.push("isActive");
    }
    if (newPasswordHash !== undefined) {
      updateSet.passwordHash = newPasswordHash;
      updatedFields.push("password");
    }

    let finalAssignment: {
      id: string;
      name: string;
      academicPeriod: AcademicPeriod;
    } | null = null;

    if (nextRole === "FINANCE_ADMIN") {
      if (currentAssignment) {
        await tx
          .delete(officerFeeAssignments)
          .where(eq(officerFeeAssignments.officerId, targetId));
        updatedFields.push("assignedFeeCategoryId");
      }
      finalAssignment = null;
    } else {
      const nextAssignedFeeId =
        input.assignedFeeCategoryId !== undefined
          ? input.assignedFeeCategoryId
          : (currentAssignment?.feeCategoryId ?? null);

      if (!nextAssignedFeeId) {
        throw new AppError(
          400,
          "VALIDATION_ERROR",
          "Assigned fee category is required for Council Collector accounts",
          [
            {
              field: "assignedFeeCategoryId",
              issue: "Assigned fee category is required for Council Collector accounts",
            },
          ]
        );
      }

      if (nextAssignedFeeId !== currentAssignment?.feeCategoryId) {
        const [fee] = await tx
          .select({
            id: feeCategories.id,
            name: feeCategories.name,
            academicPeriod: feeCategories.academicPeriod,
            isActive: feeCategories.isActive,
          })
          .from(feeCategories)
          .where(eq(feeCategories.id, nextAssignedFeeId))
          .limit(1);

        if (!fee || !fee.isActive) {
          throw new AppError(
            400,
            "VALIDATION_ERROR",
            "Selected fee category does not exist or is inactive",
            [
              {
                field: "assignedFeeCategoryId",
                issue: "Selected fee category does not exist or is inactive",
              },
            ]
          );
        }

        await tx
          .insert(officerFeeAssignments)
          .values({
            officerId: targetId,
            feeCategoryId: fee.id,
            assignedByOfficerId: actorOfficerId,
            assignedAt: new Date(),
          })
          .onConflictDoUpdate({
            target: officerFeeAssignments.officerId,
            set: {
              feeCategoryId: fee.id,
              assignedByOfficerId: actorOfficerId,
              assignedAt: new Date(),
            },
          });

        updatedFields.push("assignedFeeCategoryId");
        finalAssignment = {
          id: fee.id,
          name: fee.name,
          academicPeriod: fee.academicPeriod,
        };
      } else if (currentAssignment) {
        finalAssignment = {
          id: currentAssignment.feeCategoryId,
          name: currentAssignment.feeName,
          academicPeriod: currentAssignment.academicPeriod,
        };
      }
    }

    const [saved] = await tx
      .update(officers)
      .set(updateSet)
      .where(eq(officers.id, targetId))
      .returning({
        id: officers.id,
        username: officers.username,
        fullName: officers.fullName,
        studentId: officers.studentId,
        schoolEmail: officers.schoolEmail,
        role: officers.role,
        isActive: officers.isActive,
        createdAt: officers.createdAt,
        updatedAt: officers.updatedAt,
      });

    if (!saved) {
      throw new AppError(500, "INTERNAL_ERROR", "Failed to update officer account");
    }

    let sessionsRevoked = false;
    if (input.isActive === false || newPasswordHash !== undefined) {
      await tx
        .update(officerSessions)
        .set({ revokedAt: new Date() })
        .where(and(eq(officerSessions.officerId, targetId), isNull(officerSessions.revokedAt)));
      sessionsRevoked = true;
    }

    await tx.insert(auditLogs).values({
      eventType: "OFFICER_UPDATED",
      entityType: "officer",
      entityId: saved.id,
      actorOfficerId,
      metadata: {
        username: saved.username,
        updatedFields,
        role: saved.role,
        isActive: saved.isActive,
        assignedFeeCategoryId: finalAssignment?.id ?? null,
        assignedFeeCategoryName: finalAssignment?.name ?? null,
        passwordReset: newPasswordHash !== undefined,
        sessionsRevoked,
      },
    });

    return {
      ...saved,
      assignedFeeCategoryId: finalAssignment?.id ?? null,
      assignedFeeCategoryName: finalAssignment?.name ?? null,
      assignedFeeAcademicPeriod: finalAssignment?.academicPeriod ?? null,
    };
  });

  return { officer: toOfficerRecord(updated) };
}
