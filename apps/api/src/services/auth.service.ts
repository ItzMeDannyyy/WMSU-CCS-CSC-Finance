import crypto from "node:crypto";
import type {
  AuthOfficer,
  LoginRequest,
  LoginResponse,
  LogoutResponse,
  OfficerRole,
  SessionLockResponse,
} from "@csc/shared";
import bcrypt from "bcryptjs";
import { and, eq, isNull, or, sql } from "drizzle-orm";
import { db } from "../db/client.js";
import { feeCategories, officerFeeAssignments, officerSessions, officers } from "../db/schema.js";
import { env } from "../env.js";
import { AppError } from "../middleware/errorHandler.js";
import { revokeFeeCreateTokensForSession } from "./feeConfirmation.service.js";

const BCRYPT_COST = 12;
const DUMMY_PASSWORD_HASH = bcrypt.hashSync(crypto.randomBytes(16).toString("hex"), BCRYPT_COST);

export function hashSessionToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

function asOfficerRole(role: string): OfficerRole {
  if (role === "FINANCE_ADMIN" || role === "COUNCIL_COLLECTOR") {
    return role;
  }
  throw new AppError(500, "INTERNAL_ERROR", "Invalid officer role state");
}

export async function loginOfficer(input: LoginRequest): Promise<LoginResponse> {
  const [officer] = await db
    .select({
      id: officers.id,
      username: officers.username,
      fullName: officers.fullName,
      studentId: officers.studentId,
      schoolEmail: officers.schoolEmail,
      passwordHash: officers.passwordHash,
      role: officers.role,
      isActive: officers.isActive,
      assignedFeeCategoryId: officerFeeAssignments.feeCategoryId,
      assignedFeeCategoryName: feeCategories.name,
      assignedFeeAcademicPeriod: feeCategories.academicPeriod,
    })
    .from(officers)
    .leftJoin(officerFeeAssignments, eq(officerFeeAssignments.officerId, officers.id))
    .leftJoin(feeCategories, eq(feeCategories.id, officerFeeAssignments.feeCategoryId))
    .where(or(eq(officers.username, input.username), eq(officers.schoolEmail, input.username)))
    .limit(1);

  const hashToCompare = officer ? officer.passwordHash : DUMMY_PASSWORD_HASH;
  const passwordMatches = await bcrypt.compare(input.password, hashToCompare);

  if (!officer || !passwordMatches || !officer.isActive) {
    throw new AppError(401, "UNAUTHORIZED", "Invalid school email, username, or password");
  }

  const rawToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashSessionToken(rawToken);
  const expiresAt = new Date(Date.now() + env.SESSION_TTL_HOURS * 60 * 60 * 1000);

  await db.insert(officerSessions).values({
    officerId: officer.id,
    tokenHash,
    expiresAt,
  });

  return {
    token: rawToken,
    officer: {
      id: officer.id,
      username: officer.username,
      fullName: officer.fullName,
      studentId: officer.studentId ?? null,
      schoolEmail: officer.schoolEmail ?? null,
      role: asOfficerRole(officer.role),
      assignedFeeCategoryId: officer.assignedFeeCategoryId ?? null,
      assignedFeeCategoryName: officer.assignedFeeCategoryName ?? null,
      assignedFeeAcademicPeriod: officer.assignedFeeAcademicPeriod ?? null,
    },
  };
}

export interface AuthenticatedSession {
  sessionId: string;
  isLocked: boolean;
  lockedAtUtc: string | null;
  officer: AuthOfficer;
}

export async function authenticateBearerToken(rawToken: string): Promise<AuthenticatedSession> {
  const tokenHash = hashSessionToken(rawToken);

  const [row] = await db
    .select({
      sessionId: officerSessions.id,
      expiresAt: officerSessions.expiresAt,
      revokedAt: officerSessions.revokedAt,
      lockedAt: officerSessions.lockedAt,
      officerId: officers.id,
      username: officers.username,
      fullName: officers.fullName,
      studentId: officers.studentId,
      schoolEmail: officers.schoolEmail,
      role: officers.role,
      isActive: officers.isActive,
      assignedFeeCategoryId: officerFeeAssignments.feeCategoryId,
      assignedFeeCategoryName: feeCategories.name,
      assignedFeeAcademicPeriod: feeCategories.academicPeriod,
    })
    .from(officerSessions)
    .innerJoin(officers, eq(officerSessions.officerId, officers.id))
    .leftJoin(officerFeeAssignments, eq(officerFeeAssignments.officerId, officers.id))
    .leftJoin(feeCategories, eq(feeCategories.id, officerFeeAssignments.feeCategoryId))
    .where(eq(officerSessions.tokenHash, tokenHash))
    .limit(1);

  if (!row || row.expiresAt.getTime() <= Date.now()) {
    throw new AppError(401, "UNAUTHORIZED", "Session is invalid or expired");
  }

  if (!row.isActive) {
    throw new AppError(401, "ACCOUNT_DEACTIVATED", "Officer account has been deactivated");
  }

  if (row.revokedAt !== null) {
    throw new AppError(401, "UNAUTHORIZED", "Session is invalid or expired");
  }

  return {
    sessionId: row.sessionId,
    isLocked: row.lockedAt !== null,
    lockedAtUtc: row.lockedAt ? row.lockedAt.toISOString() : null,
    officer: {
      id: row.officerId,
      username: row.username,
      fullName: row.fullName,
      studentId: row.studentId ?? null,
      schoolEmail: row.schoolEmail ?? null,
      role: asOfficerRole(row.role),
      isActive: row.isActive,
      assignedFeeCategoryId: row.assignedFeeCategoryId ?? null,
      assignedFeeCategoryName: row.assignedFeeCategoryName ?? null,
      assignedFeeAcademicPeriod: row.assignedFeeAcademicPeriod ?? null,
    },
  };
}

export async function lockSession(sessionId: string): Promise<SessionLockResponse> {
  revokeFeeCreateTokensForSession(sessionId);

  const [updated] = await db
    .update(officerSessions)
    .set({
      lockedAt: sql`COALESCE(${officerSessions.lockedAt}, now())`,
    })
    .where(and(eq(officerSessions.id, sessionId), isNull(officerSessions.revokedAt)))
    .returning({
      lockedAt: officerSessions.lockedAt,
    });

  if (!updated || !updated.lockedAt) {
    throw new AppError(401, "UNAUTHORIZED", "Session is invalid or expired");
  }

  return {
    ok: true,
    isLocked: true,
    lockedAtUtc: updated.lockedAt.toISOString(),
  };
}

export async function unlockSession(
  officerId: string,
  sessionId: string,
  password: string
): Promise<SessionLockResponse> {
  const [officer] = await db
    .select({
      passwordHash: officers.passwordHash,
      isActive: officers.isActive,
    })
    .from(officers)
    .where(eq(officers.id, officerId))
    .limit(1);

  if (!officer || !officer.isActive) {
    throw new AppError(401, "ACCOUNT_DEACTIVATED", "Officer account has been deactivated");
  }

  const passwordMatches = await bcrypt.compare(password, officer.passwordHash);
  if (!passwordMatches) {
    throw new AppError(
      403,
      "INVALID_CONFIRMATION_PASSWORD",
      "Incorrect password. Please try again."
    );
  }

  const [updated] = await db
    .update(officerSessions)
    .set({ lockedAt: null })
    .where(and(eq(officerSessions.id, sessionId), isNull(officerSessions.revokedAt)))
    .returning({ id: officerSessions.id });

  if (!updated) {
    throw new AppError(401, "UNAUTHORIZED", "Session is invalid or expired");
  }

  return {
    ok: true,
    isLocked: false,
    lockedAtUtc: null,
  };
}

export async function logoutSession(sessionId: string): Promise<LogoutResponse> {
  revokeFeeCreateTokensForSession(sessionId);
  await db
    .update(officerSessions)
    .set({ revokedAt: new Date() })
    .where(and(eq(officerSessions.id, sessionId), isNull(officerSessions.revokedAt)));

  return { ok: true };
}
