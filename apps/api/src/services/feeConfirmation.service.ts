import crypto from "node:crypto";
import type { VerifyFeeCreatePasswordResponse } from "@csc/shared";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { db } from "../db/client.js";
import { officers } from "../db/schema.js";
import { AppError } from "../middleware/errorHandler.js";

const CONFIRMATION_TTL_MS = 5 * 60 * 1000;

interface FeeConfirmationEntry {
  officerId: string;
  sessionId: string;
  expiresAtMs: number;
}

const confirmationTokens = new Map<string, FeeConfirmationEntry>();

function hashConfirmationToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

function pruneExpiredTokens(nowMs: number = Date.now()): void {
  for (const [tokenHash, entry] of confirmationTokens.entries()) {
    if (entry.expiresAtMs <= nowMs) {
      confirmationTokens.delete(tokenHash);
    }
  }
}

export function revokeFeeCreateTokensForSession(sessionId: string): void {
  for (const [tokenHash, entry] of confirmationTokens.entries()) {
    if (entry.sessionId === sessionId) {
      confirmationTokens.delete(tokenHash);
    }
  }
}

export async function verifyFinanceHeadPasswordForFeeCreate(
  officerId: string,
  sessionId: string,
  password: string
): Promise<VerifyFeeCreatePasswordResponse> {
  const [officer] = await db
    .select({
      id: officers.id,
      role: officers.role,
      isActive: officers.isActive,
      passwordHash: officers.passwordHash,
    })
    .from(officers)
    .where(eq(officers.id, officerId))
    .limit(1);

  if (!officer || !officer.isActive || officer.role !== "FINANCE_ADMIN") {
    throw new AppError(403, "FORBIDDEN", "Finance Admin role is required for this action");
  }

  const passwordMatches = await bcrypt.compare(password, officer.passwordHash);
  if (!passwordMatches) {
    throw new AppError(
      403,
      "INVALID_CONFIRMATION_PASSWORD",
      "Incorrect password. Please re-enter your Finance Head password."
    );
  }

  const nowMs = Date.now();
  pruneExpiredTokens(nowMs);
  revokeFeeCreateTokensForSession(sessionId);

  const rawToken = crypto.randomBytes(32).toString("hex");
  const expiresAtMs = nowMs + CONFIRMATION_TTL_MS;
  confirmationTokens.set(hashConfirmationToken(rawToken), {
    officerId,
    sessionId,
    expiresAtMs,
  });

  return {
    confirmationToken: rawToken,
    expiresAtUtc: new Date(expiresAtMs).toISOString(),
  };
}

export async function verifyAdminActionPassword(
  officerId: string,
  sessionId: string,
  password: string
): Promise<VerifyFeeCreatePasswordResponse> {
  return verifyFinanceHeadPasswordForFeeCreate(officerId, sessionId, password);
}

export function assertAdminConfirmationTokenValid(
  officerId: string,
  sessionId: string,
  rawToken: string | undefined,
  actionDescription: string
): void {
  const nowMs = Date.now();
  pruneExpiredTokens(nowMs);

  const trimmed = rawToken?.trim();
  if (!trimmed) {
    throw new AppError(
      403,
      "PASSWORD_CONFIRMATION_REQUIRED",
      `Finance Head password confirmation is required before ${actionDescription}.`
    );
  }

  const entry = confirmationTokens.get(hashConfirmationToken(trimmed));
  if (
    !entry ||
    entry.expiresAtMs <= nowMs ||
    entry.officerId !== officerId ||
    entry.sessionId !== sessionId
  ) {
    throw new AppError(
      403,
      "PASSWORD_CONFIRMATION_REQUIRED",
      `Finance Head password confirmation is required before ${actionDescription}.`
    );
  }
}

export function assertFeeCreateTokenValid(
  officerId: string,
  sessionId: string,
  rawToken: string | undefined
): void {
  assertAdminConfirmationTokenValid(officerId, sessionId, rawToken, "creating a fee category");
}

export function consumeAdminConfirmationToken(rawToken: string | undefined): void {
  const trimmed = rawToken?.trim();
  if (!trimmed) return;
  confirmationTokens.delete(hashConfirmationToken(trimmed));
}

export function consumeFeeCreateToken(rawToken: string | undefined): void {
  consumeAdminConfirmationToken(rawToken);
}
