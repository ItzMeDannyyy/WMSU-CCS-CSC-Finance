import { z } from "zod";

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
  academicPeriod: z
    .string()
    .trim()
    .max(64, "Academic period must be at most 64 characters")
    .optional()
    .transform((value) => (value && value.length > 0 ? value : undefined)),
});

export type PortalLookupRequest = z.infer<typeof portalLookupRequestSchema>;

export interface PortalFeeStatusItem {
  feeCategoryId: string;
  name: string;
  academicPeriod: string;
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
  academicPeriods: string[];
  fees: PortalFeeStatusItem[];
  totalPaidCentavos: number;
  generatedAtUtc: string;
}
