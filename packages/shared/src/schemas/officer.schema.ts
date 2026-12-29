import { z } from "zod";
import {
  officerRoleSchema,
  uuidSchema,
  wmsuSchoolEmailSchema,
  wmsuStudentIdSchema,
  type AcademicPeriod,
  type OfficerRole,
} from "./common.schema.js";

export const createOfficerSchema = z
  .object({
    username: z
      .string()
      .trim()
      .min(3, "Username must be at least 3 characters")
      .max(64, "Username must be at most 64 characters")
      .regex(
        /^[a-zA-Z0-9._-]+$/,
        "Username may only contain letters, numbers, dots, underscores, and hyphens"
      )
      .transform((value) => value.toLowerCase()),
    fullName: z
      .string()
      .trim()
      .min(2, "Full name must be at least 2 characters")
      .max(120, "Full name must be at most 120 characters"),
    studentId: wmsuStudentIdSchema,
    schoolEmail: wmsuSchoolEmailSchema,
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .max(128, "Password must be at most 128 characters"),
    role: officerRoleSchema,
    assignedFeeCategoryId: uuidSchema.nullable().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.role === "COUNCIL_COLLECTOR" && !data.assignedFeeCategoryId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["assignedFeeCategoryId"],
        message: "Assigned fee category is required for Council Collector accounts",
      });
    }
  });

export type CreateOfficerRequest = z.infer<typeof createOfficerSchema>;

export const updateOfficerSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, "Full name must be at least 2 characters")
      .max(120, "Full name must be at most 120 characters")
      .optional(),
    studentId: wmsuStudentIdSchema.optional(),
    schoolEmail: wmsuSchoolEmailSchema.optional(),
    role: officerRoleSchema.optional(),
    isActive: z.boolean().optional(),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .max(128, "Password must be at most 128 characters")
      .optional(),
    assignedFeeCategoryId: uuidSchema.nullable().optional(),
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

export type UpdateOfficerRequest = z.infer<typeof updateOfficerSchema>;
export type UpdateOfficerFormInput = Omit<UpdateOfficerRequest, "confirmationToken">;

export interface OfficerRecord {
  id: string;
  username: string;
  fullName: string;
  studentId: string | null;
  schoolEmail: string | null;
  role: OfficerRole;
  isActive: boolean;
  assignedFeeCategoryId: string | null;
  assignedFeeCategoryName: string | null;
  assignedFeeAcademicPeriod: AcademicPeriod | null;
  createdAtUtc: string;
  updatedAtUtc: string;
}

export interface ListOfficersResponse {
  officers: OfficerRecord[];
}

export interface OfficerResponse {
  officer: OfficerRecord;
}
