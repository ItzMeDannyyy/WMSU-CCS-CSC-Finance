import { z } from "zod";

export const uuidSchema = z.string().uuid("Must be a valid UUID");

export const WMSU_STUDENT_ID_REGEX = /^\d{4}-\d{5}$/;
export const WMSU_SCHOOL_EMAIL_REGEX = /^hz\d{9}@wmsu\.edu\.ph$/i;

export const WMSU_STUDENT_ID_ERROR =
  "Student ID must follow YYYY-NNNNN format (e.g. 2023-00349)";
export const WMSU_SCHOOL_EMAIL_ERROR =
  "School email must follow hzYYYYNNNNN@wmsu.edu.ph format (e.g. hz202300349@wmsu.edu.ph)";

export const wmsuStudentIdSchema = z
  .string()
  .trim()
  .regex(WMSU_STUDENT_ID_REGEX, WMSU_STUDENT_ID_ERROR);

export const wmsuSchoolEmailSchema = z
  .string()
  .trim()
  .regex(WMSU_SCHOOL_EMAIL_REGEX, WMSU_SCHOOL_EMAIL_ERROR)
  .transform((value) => value.toLowerCase());

export const manilaDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be in YYYY-MM-DD format")
  .refine((value) => {
    const [yearStr, monthStr, dayStr] = value.split("-");
    const year = Number(yearStr);
    const month = Number(monthStr);
    const day = Number(dayStr);
    const probe = new Date(Date.UTC(year, month - 1, day));
    return (
      probe.getUTCFullYear() === year &&
      probe.getUTCMonth() === month - 1 &&
      probe.getUTCDate() === day
    );
  }, "Date must be a valid calendar date");

export const officerRoleSchema = z.enum(["COUNCIL_COLLECTOR", "FINANCE_ADMIN"]);
export type OfficerRole = z.infer<typeof officerRoleSchema>;

export const paymentStatusSchema = z.enum(["PAID", "VOIDED"]);
export type PaymentStatus = z.infer<typeof paymentStatusSchema>;

export const ACADEMIC_PERIODS = ["1st Sem", "2nd Sem"] as const;
export const academicPeriodSchema = z.enum(ACADEMIC_PERIODS);
export type AcademicPeriod = z.infer<typeof academicPeriodSchema>;

export function isAcademicPeriod(value: string): value is AcademicPeriod {
  return (ACADEMIC_PERIODS as readonly string[]).includes(value);
}

export const auditEventTypeSchema = z.enum([
  "PAYMENT_RECORDED",
  "PAYMENT_VOIDED",
  "FEE_CREATED",
  "FEE_UPDATED",
  "ROSTER_IMPORTED",
  "STUDENT_CREATED",
  "STUDENT_UPDATED",
  "OFFICER_CREATED",
  "OFFICER_UPDATED",
]);
export type AuditEventType = z.infer<typeof auditEventTypeSchema>;
