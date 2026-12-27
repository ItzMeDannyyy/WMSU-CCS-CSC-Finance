import { z } from "zod";
import { officerRoleSchema, type OfficerRole } from "./common.schema.js";

export const createOfficerSchema = z.object({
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
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128, "Password must be at most 128 characters"),
  role: officerRoleSchema,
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
    role: officerRoleSchema.optional(),
    isActive: z.boolean().optional(),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .max(128, "Password must be at most 128 characters")
      .optional(),
  })
  .refine((obj) => Object.values(obj).some((value) => value !== undefined), {
    message: "At least one field must be provided for update",
  });

export type UpdateOfficerRequest = z.infer<typeof updateOfficerSchema>;

export interface OfficerRecord {
  id: string;
  username: string;
  fullName: string;
  role: OfficerRole;
  isActive: boolean;
  createdAtUtc: string;
  updatedAtUtc: string;
}

export interface ListOfficersResponse {
  officers: OfficerRecord[];
}

export interface OfficerResponse {
  officer: OfficerRecord;
}
