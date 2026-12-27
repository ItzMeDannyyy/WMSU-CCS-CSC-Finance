import type {
  CreateOfficerRequest,
  ListOfficersResponse,
  OfficerRecord,
  OfficerResponse,
  OfficerRole,
  UpdateOfficerRequest,
} from "@csc/shared";
import bcrypt from "bcryptjs";
import { and, asc, eq, isNull } from "drizzle-orm";
import { db } from "../db/client.js";
import { auditLogs, officerSessions, officers } from "../db/schema.js";
import { AppError } from "../middleware/errorHandler.js";

const BCRYPT_COST = 12;

interface OfficerRow {
  id: string;
  username: string;
  fullName: string;
  role: string;
  isActive: boolean;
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
    role: asOfficerRole(row.role),
    isActive: row.isActive,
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
      role: officers.role,
      isActive: officers.isActive,
      createdAt: officers.createdAt,
      updatedAt: officers.updatedAt,
    })
    .from(officers)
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

    const [inserted] = await tx
      .insert(officers)
      .values({
        username: input.username,
        fullName: input.fullName,
        passwordHash,
        role: input.role,
        isActive: true,
      })
      .returning({
        id: officers.id,
        username: officers.username,
        fullName: officers.fullName,
        role: officers.role,
        isActive: officers.isActive,
        createdAt: officers.createdAt,
        updatedAt: officers.updatedAt,
      });

    if (!inserted) {
      throw new AppError(500, "INTERNAL_ERROR", "Failed to create officer account");
    }

    await tx.insert(auditLogs).values({
      eventType: "OFFICER_CREATED",
      entityType: "officer",
      entityId: inserted.id,
      actorOfficerId,
      metadata: {
        username: inserted.username,
        fullName: inserted.fullName,
        role: inserted.role,
        isActive: inserted.isActive,
      },
    });

    return inserted;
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

    const [saved] = await tx
      .update(officers)
      .set(updateSet)
      .where(eq(officers.id, targetId))
      .returning({
        id: officers.id,
        username: officers.username,
        fullName: officers.fullName,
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
        passwordReset: newPasswordHash !== undefined,
        sessionsRevoked,
      },
    });

    return saved;
  });

  return { officer: toOfficerRecord(updated) };
}
