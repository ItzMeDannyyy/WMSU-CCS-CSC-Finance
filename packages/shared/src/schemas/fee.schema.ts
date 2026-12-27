import { z } from "zod";

const MAX_FEE_CENTAVOS = 100_000_000;

export const createFeeSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Fee name is required")
    .max(120, "Fee name must be at most 120 characters"),
  academicPeriod: z
    .string()
    .trim()
    .min(1, "Academic period is required")
    .max(64, "Academic period must be at most 64 characters"),
  amountCentavos: z
    .number()
    .int("Amount must be an integer number of centavos")
    .positive("Amount must be greater than PHP 0.00")
    .max(MAX_FEE_CENTAVOS, "Amount exceeds maximum allowed"),
});

export type CreateFeeRequest = z.infer<typeof createFeeSchema>;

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
  })
  .refine((obj) => Object.values(obj).some((value) => value !== undefined), {
    message: "At least one field must be provided for update",
  });

export type UpdateFeeRequest = z.infer<typeof updateFeeSchema>;

export const listFeesQuerySchema = z.object({
  academicPeriod: z
    .string()
    .trim()
    .max(64, "Academic period must be at most 64 characters")
    .optional()
    .transform((value) => (value && value.length > 0 ? value : undefined)),
  includeInactive: z
    .enum(["true", "false"])
    .optional()
    .transform((value) => value === "true"),
});

export type ListFeesQuery = z.infer<typeof listFeesQuerySchema>;

export interface FeeCategoryRecord {
  id: string;
  name: string;
  academicPeriod: string;
  amountCentavos: number;
  isActive: boolean;
  createdByOfficerId: string;
  createdAtUtc: string;
  updatedAtUtc: string;
}

export interface ListFeesResponse {
  fees: FeeCategoryRecord[];
  academicPeriods: string[];
}

export interface FeeResponse {
  fee: FeeCategoryRecord;
}
