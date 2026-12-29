import { z } from "zod";
import { academicPeriodSchema, type AcademicPeriod } from "./common.schema.js";

function emptyToUndefined(value: unknown): unknown {
  if (typeof value === "string" && value.trim().length === 0) {
    return undefined;
  }
  return value;
}

const MAX_FEE_CENTAVOS = 100_000_000;

export const createFeeSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Fee name is required")
    .max(120, "Fee name must be at most 120 characters"),
  academicPeriod: academicPeriodSchema,
  amountCentavos: z
    .number()
    .int("Amount must be an integer number of centavos")
    .positive("Amount must be greater than PHP 0.00")
    .max(MAX_FEE_CENTAVOS, "Amount exceeds maximum allowed"),
  confirmationToken: z
    .string()
    .trim()
    .min(1, "Password confirmation is required before creating a fee category")
    .max(128, "Invalid confirmation token")
    .optional(),
});

export type CreateFeeRequest = z.infer<typeof createFeeSchema>;
export type CreateFeeFormInput = Omit<CreateFeeRequest, "confirmationToken">;

export const verifyFeeCreatePasswordSchema = z.object({
  password: z
    .string()
    .min(1, "Password is required")
    .max(128, "Password must be at most 128 characters"),
});

export type VerifyFeeCreatePasswordRequest = z.infer<typeof verifyFeeCreatePasswordSchema>;

export interface VerifyFeeCreatePasswordResponse {
  confirmationToken: string;
  expiresAtUtc: string;
}

export const verifyAdminPasswordSchema = verifyFeeCreatePasswordSchema;
export type VerifyAdminPasswordRequest = VerifyFeeCreatePasswordRequest;
export type VerifyAdminPasswordResponse = VerifyFeeCreatePasswordResponse;

export const updateFeeSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Fee name is required")
      .max(120, "Fee name must be at most 120 characters")
      .optional(),
    amountCentavos: z
      .number()
      .int("Amount must be an integer number of centavos")
      .positive("Amount must be greater than PHP 0.00")
      .max(MAX_FEE_CENTAVOS, "Amount exceeds maximum allowed")
      .optional(),
    isActive: z.boolean().optional(),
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

export type UpdateFeeRequest = z.infer<typeof updateFeeSchema>;
export type UpdateFeeFormInput = Omit<UpdateFeeRequest, "confirmationToken">;

export const listFeesQuerySchema = z.object({
  academicPeriod: z.preprocess(emptyToUndefined, academicPeriodSchema.optional()),
  includeInactive: z
    .enum(["true", "false"])
    .optional()
    .transform((value) => value === "true"),
});

export type ListFeesQuery = z.infer<typeof listFeesQuerySchema>;

export interface FeeCategoryRecord {
  id: string;
  name: string;
  academicPeriod: AcademicPeriod;
  amountCentavos: number;
  isActive: boolean;
  createdByOfficerId: string;
  createdAtUtc: string;
  updatedAtUtc: string;
}

export interface ListFeesResponse {
  fees: FeeCategoryRecord[];
  academicPeriods: AcademicPeriod[];
}

export interface FeeResponse {
  fee: FeeCategoryRecord;
}
