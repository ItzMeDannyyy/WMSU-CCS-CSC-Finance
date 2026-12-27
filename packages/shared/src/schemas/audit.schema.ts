import { z } from "zod";
import {
  auditEventTypeSchema,
  manilaDateSchema,
  uuidSchema,
  type AuditEventType,
  type OfficerRole,
} from "./common.schema.js";

function emptyToUndefined(value: unknown): unknown {
  if (typeof value === "string" && value.trim().length === 0) {
    return undefined;
  }
  return value;
}

export const auditSummaryQuerySchema = z
  .object({
    academicPeriod: z.preprocess(
      emptyToUndefined,
      z.string().trim().max(64, "Academic period must be at most 64 characters").optional()
    ),
    from: z.preprocess(emptyToUndefined, manilaDateSchema.optional()),
    to: z.preprocess(emptyToUndefined, manilaDateSchema.optional()),
    feeCategoryId: z.preprocess(emptyToUndefined, uuidSchema.optional()),
    officerId: z.preprocess(emptyToUndefined, uuidSchema.optional()),
  })
  .refine(
    (query) => {
      if (query.from && query.to) {
        return query.from <= query.to;
      }
      return true;
    },
    {
      path: ["from"],
      message: "Start date (from) must not be after end date (to)",
    }
  );

export type AuditSummaryQuery = z.infer<typeof auditSummaryQuerySchema>;

export const auditLogsQuerySchema = z.object({
  eventType: z.preprocess(emptyToUndefined, auditEventTypeSchema.optional()),
  limit: z.coerce.number().int().min(1).max(200).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});

export type AuditLogsQuery = z.infer<typeof auditLogsQuerySchema>;

export interface AuditCategorySummary {
  feeCategoryId: string;
  name: string;
  academicPeriod: string;
  isActive: boolean;
  amountCentavos: number;
  paidCount: number;
  unpaidCount: number;
  collectedCentavos: number;
  voidedCount: number;
  voidedCentavos: number;
}

export interface AuditOfficerSummary {
  officerId: string;
  fullName: string;
  role: OfficerRole;
  paidCount: number;
  collectedCentavos: number;
  voidedCount: number;
  voidedCentavos: number;
}

export interface AuditTotals {
  collectedCentavos: number;
  voidedCentavos: number;
  paidCount: number;
  voidedCount: number;
}

export interface AuditSummaryResponse {
  categories: AuditCategorySummary[];
  officers: AuditOfficerSummary[];
  totals: AuditTotals;
}

export interface AuditLogEntry {
  id: string;
  eventType: AuditEventType;
  entityType: string;
  entityId: string | null;
  actorOfficerId: string;
  actorFullName: string;
  actorUsername: string;
  metadata: Record<string, unknown>;
  createdAtUtc: string;
}

export interface AuditLogsResponse {
  logs: AuditLogEntry[];
  total: number;
}
