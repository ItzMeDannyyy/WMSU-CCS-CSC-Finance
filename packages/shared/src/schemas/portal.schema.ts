import { z } from "zod";
import { academicPeriodSchema, type AcademicPeriod } from "./common.schema.js";

function emptyToUndefined(value: unknown): unknown {
  if (typeof value === "string" && value.trim().length === 0) {
    return undefined;
  }
  return value;
}

export const portalLookupRequestSchema = z.object({
  studentId: z
    .string()
    .trim()
    .min(1, "Student ID is required")
    .max(40, "Student ID must be at most 40 characters")
    .transform((value) => value.toUpperCase()),
  schoolEmail: z
    .string()
    .trim()
    .email("Enter a valid school email address")
    .max(255, "School email must be at most 255 characters")
    .transform((value) => value.toLowerCase()),
  academicPeriod: z.preprocess(emptyToUndefined, academicPeriodSchema.optional()),
});

export type PortalLookupRequest = z.infer<typeof portalLookupRequestSchema>;

export interface PortalFeeStatusItem {
  feeCategoryId: string;
  name: string;
  academicPeriod: AcademicPeriod;
  isActive: boolean;
  amountCentavos: number;
  status: "PAID" | "UNPAID";
  controlNumber: string | null;
  paidAtUtc: string | null;
  collectedByName: string | null;
}

export interface PortalLookupResponse {
  student: {
    studentId: string;
    fullName: string;
    schoolEmail: string;
  };
  academicPeriods: AcademicPeriod[];
  fees: PortalFeeStatusItem[];
  totalPaidCentavos: number;
  generatedAtUtc: string;
}
