import { z } from "zod";
import { uuidSchema, type AcademicPeriod, type PaymentStatus } from "./common.schema.js";

export const createPaymentsSchema = z.object({
  studentId: uuidSchema,
  feeCategoryIds: z
    .array(uuidSchema)
    .min(1, "Select at least one fee category")
    .max(50, "Cannot record more than 50 fees in a single batch")
    .refine((ids) => new Set(ids).size === ids.length, {
      message: "Duplicate feeCategoryIds are not allowed in the same request",
    }),
});

export type CreatePaymentsRequest = z.infer<typeof createPaymentsSchema>;

export const voidPaymentSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(5, "Void reason must be at least 5 characters")
    .max(500, "Void reason must be at most 500 characters"),
  confirmationToken: z
    .string()
    .trim()
    .min(1, "Password confirmation is required")
    .max(128, "Invalid confirmation token")
    .optional(),
});

export type VoidPaymentRequest = z.infer<typeof voidPaymentSchema>;
export type VoidPaymentFormInput = Omit<VoidPaymentRequest, "confirmationToken">;

export interface PaymentRecord {
  id: string;
  controlNumber: string;
  batchId: string;
  studentId: string;
  feeCategoryId: string;
  feeNameSnapshot: string;
  academicPeriodSnapshot: AcademicPeriod;
  amountCentavos: number;
  status: PaymentStatus;
  collectedByOfficerId: string;
  paidAtUtc: string;
  voidedByOfficerId: string | null;
  voidedAtUtc: string | null;
  voidReason: string | null;
}

export interface CreatePaymentsResponse {
  batchId: string;
  payments: PaymentRecord[];
  totalCentavos: number;
}

export interface VoidPaymentResponse {
  payment: PaymentRecord;
}
