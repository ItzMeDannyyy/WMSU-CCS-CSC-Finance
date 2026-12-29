import { z } from "zod";
import { academicPeriodSchema, type AcademicPeriod } from "./common.schema.js";

function emptyToUndefined(value: unknown): unknown {
  if (typeof value === "string" && value.trim().length === 0) {
    return undefined;
  }
  return value;
}

export const createStudentSchema = z.object({
  studentId: z
    .string()
    .trim()
    .min(1, "Student ID is required")
    .max(40, "Student ID must be at most 40 characters")
    .transform((value) => value.toUpperCase()),
  fullName: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters")
    .max(160, "Full name must be at most 160 characters"),
  schoolEmail: z
    .string()
    .trim()
    .email("School email must be a valid email address")
    .max(255, "School email must be at most 255 characters")
    .transform((value) => value.toLowerCase()),
});

export type CreateStudentRequest = z.infer<typeof createStudentSchema>;

export const updateStudentSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, "Full name must be at least 2 characters")
      .max(160, "Full name must be at most 160 characters")
      .optional(),
    schoolEmail: z
      .string()
      .trim()
      .email("School email must be a valid email address")
      .max(255, "School email must be at most 255 characters")
      .transform((value) => value.toLowerCase())
      .optional(),
    confirmationToken: z
      .string()
      .trim()
      .min(1, "Password confirmation is required")
      .max(128, "Invalid confirmation token")
      .optional(),
  })
  .refine(
    (obj) =>
      Object.entries(obj).some(([key, value]) => key !== "confirmationToken" && value !== undefined),
    {
      message: "At least one field must be provided for update",
    }
  );

export type UpdateStudentRequest = z.infer<typeof updateStudentSchema>;
export type UpdateStudentFormInput = Omit<UpdateStudentRequest, "confirmationToken">;

export const importStudentsSchema = z.object({
  csvText: z
    .string()
    .min(1, "CSV content is required")
    .max(5 * 1024 * 1024, "CSV content must be at most 5 MB"),
  duplicatePolicy: z.enum(["skip", "update"]),
});

export type ImportStudentsRequest = z.infer<typeof importStudentsSchema>;

export const listStudentsQuerySchema = z.object({
  q: z
    .string()
    .trim()
    .max(120, "Search query must be at most 120 characters")
    .optional()
    .transform((value) => (value && value.length > 0 ? value : undefined)),
  academicPeriod: z.preprocess(emptyToUndefined, academicPeriodSchema.optional()),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});

export type ListStudentsQuery = z.infer<typeof listStudentsQuerySchema>;

export interface StudentRecord {
  id: string;
  studentId: string;
  fullName: string;
  schoolEmail: string;
  createdAtUtc: string;
  updatedAtUtc: string;
}

export interface StudentFeeStatusItem {
  feeCategoryId: string;
  name: string;
  academicPeriod: AcademicPeriod;
  isActive: boolean;
  amountCentavos: number;
  status: "PAID" | "UNPAID";
  paymentId: string | null;
  controlNumber: string | null;
  paidAtUtc: string | null;
  collectedByName: string | null;
}

export interface StudentWithFees {
  id: string;
  studentId: string;
  fullName: string;
  schoolEmail: string;
  fees: StudentFeeStatusItem[];
}

export interface ListStudentsResponse {
  students: StudentWithFees[];
  total: number;
}

export interface StudentResponse {
  student: StudentRecord;
}

export interface ImportErrorItem {
  rowNumber: number;
  studentId?: string;
  message: string;
}

export interface ImportStudentsResponse {
  summary: {
    inserted: number;
    updated: number;
    skipped: number;
    failed: number;
  };
  errors: ImportErrorItem[];
}
