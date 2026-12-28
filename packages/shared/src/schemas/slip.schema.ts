import { z } from "zod";
import type {
  AuditCategorySummary,
  AuditOfficerSummary,
  AuditTotals,
} from "./audit.schema.js";
import { academicPeriodSchema, uuidSchema, type AcademicPeriod } from "./common.schema.js";

function emptyToUndefined(value: unknown): unknown {
  if (typeof value === "string" && value.trim().length === 0) {
    return undefined;
  }
  return value;
}

export const studentSlipQuerySchema = z.object({
  academicPeriod: z.preprocess(emptyToUndefined, academicPeriodSchema.optional()),
  batchId: z.preprocess(emptyToUndefined, uuidSchema.optional()),
});

export type StudentSlipQuery = z.infer<typeof studentSlipQuerySchema>;

export interface StudentSlipItem {
  paymentId: string;
  controlNumber: string;
  batchId: string;
  feeCategoryId: string;
  feeName: string;
  academicPeriod: AcademicPeriod;
  amountCentavos: number;
  paidAtUtc: string;
  collectedByName: string;
  collectedByUsername: string;
}

export interface StudentSlipPayload {
  generatedAtUtc: string;
  student: {
    id: string;
    studentId: string;
    fullName: string;
    schoolEmail: string;
  };
  filters: {
    academicPeriod: AcademicPeriod | null;
    batchId: string | null;
  };
  items: StudentSlipItem[];
  totalCentavos: number;
}

export interface StudentSlipResponse {
  slip: StudentSlipPayload;
}

export interface AuditSummarySlipSignatory {
  roleLabel: string;
  namePlaceholder: string;
}

export interface AuditSummarySlipPayload {
  reportNumber: string;
  generatedAtUtc: string;
  generatedBy: {
    id: string;
    fullName: string;
    username: string;
  };
  filters: {
    academicPeriod: AcademicPeriod | null;
    from: string | null;
    to: string | null;
    feeCategoryId: string | null;
    officerId: string | null;
  };
  categories: AuditCategorySummary[];
  officers: AuditOfficerSummary[];
  totals: AuditTotals;
  signatories: AuditSummarySlipSignatory[];
}

export interface AuditSummarySlipResponse {
  slip: AuditSummarySlipPayload;
}
