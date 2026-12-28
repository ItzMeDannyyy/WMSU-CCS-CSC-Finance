import { z } from "zod";
import type { AcademicPeriod, OfficerRole } from "./common.schema.js";

export const loginRequestSchema = z.object({
  username: z
    .string()
    .trim()
    .min(1, "Username is required")
    .max(64, "Username must be at most 64 characters")
    .transform((value) => value.toLowerCase()),
  password: z
    .string()
    .min(1, "Password is required")
    .max(128, "Password must be at most 128 characters"),
});

export type LoginRequest = z.infer<typeof loginRequestSchema>;

export interface LoginOfficer {
  id: string;
  username: string;
  fullName: string;
  role: OfficerRole;
  assignedFeeCategoryId: string | null;
  assignedFeeCategoryName: string | null;
  assignedFeeAcademicPeriod: AcademicPeriod | null;
}

export interface AuthOfficer extends LoginOfficer {
  isActive: boolean;
}

export interface LoginResponse {
  token: string;
  officer: LoginOfficer;
}

export interface AuthMeResponse {
  officer: AuthOfficer;
}

export interface LogoutResponse {
  ok: true;
}
