import crypto from "node:crypto";
import {
  formatManilaDate,
  type AuditSummaryQuery,
  type AuditSummarySlipResponse,
  type AuthOfficer,
  type StudentSlipItem,
  type StudentSlipQuery,
  type StudentSlipResponse,
} from "@csc/shared";
import { and, asc, eq, sql } from "drizzle-orm";
import { db } from "../db/client.js";
import { officers, payments, students } from "../db/schema.js";
import { AppError } from "../middleware/errorHandler.js";
import { getAuditSummary } from "./audit.service.js";

export async function getStudentSlip(
  studentUuid: string,
  query: StudentSlipQuery
): Promise<StudentSlipResponse> {
  const [student] = await db
    .select({
      id: students.id,
      studentId: students.studentId,
      fullName: students.fullName,
      schoolEmail: students.schoolEmail,
    })
    .from(students)
    .where(eq(students.id, studentUuid))
    .limit(1);

  if (!student) {
    throw new AppError(404, "NOT_FOUND", "Student record not found");
  }

  const conditions = [eq(payments.studentId, studentUuid), eq(payments.status, "PAID")];
  if (query.academicPeriod) {
    conditions.push(
      sql`lower(trim(${payments.academicPeriodSnapshot})) = lower(trim(${query.academicPeriod}))`
    );
  }
  if (query.batchId) {
    conditions.push(eq(payments.batchId, query.batchId));
  }

  const rows = await db
    .select({
      paymentId: payments.id,
      controlNumber: payments.controlNumber,
      batchId: payments.batchId,
      feeCategoryId: payments.feeCategoryId,
      feeName: payments.feeNameSnapshot,
      academicPeriod: payments.academicPeriodSnapshot,
      amountCentavos: payments.amountCentavos,
      paidAt: payments.paidAt,
      collectedByName: officers.fullName,
      collectedByUsername: officers.username,
    })
    .from(payments)
    .innerJoin(officers, eq(payments.collectedByOfficerId, officers.id))
    .where(and(...conditions))
    .orderBy(asc(payments.paidAt), asc(payments.controlNumber));

  let totalCentavos = 0;
  const items: StudentSlipItem[] = rows.map((row) => {
    totalCentavos += row.amountCentavos;
    return {
      paymentId: row.paymentId,
      controlNumber: row.controlNumber,
      batchId: row.batchId,
      feeCategoryId: row.feeCategoryId,
      feeName: row.feeName,
      academicPeriod: row.academicPeriod,
      amountCentavos: row.amountCentavos,
      paidAtUtc: row.paidAt.toISOString(),
      collectedByName: row.collectedByName,
      collectedByUsername: row.collectedByUsername,
    };
  });

  return {
    slip: {
      generatedAtUtc: new Date().toISOString(),
      student,
      filters: {
        academicPeriod: query.academicPeriod ?? null,
        batchId: query.batchId ?? null,
      },
      items,
      totalCentavos,
    },
  };
}

export async function getAuditSummarySlip(
  query: AuditSummaryQuery,
  actor: AuthOfficer
): Promise<AuditSummarySlipResponse> {
  const summary = await getAuditSummary(query);
  const now = new Date();
  const compactDate = formatManilaDate(now).replace(/-/g, "");
  const suffix = crypto.randomBytes(3).toString("hex").toUpperCase();
  const reportNumber = `AUD-${compactDate}-${suffix}`;

  return {
    slip: {
      reportNumber,
      generatedAtUtc: now.toISOString(),
      generatedBy: {
        id: actor.id,
        fullName: actor.fullName,
        username: actor.username,
      },
      filters: {
        academicPeriod: query.academicPeriod ?? null,
        from: query.from ?? null,
        to: query.to ?? null,
        feeCategoryId: query.feeCategoryId ?? null,
        officerId: query.officerId ?? null,
      },
      categories: summary.categories,
      officers: summary.officers,
      totals: summary.totals,
      signatories: [
        { roleLabel: "Prepared By (CSC Treasurer)", namePlaceholder: actor.fullName },
        { roleLabel: "Verified By (CSC Auditor)", namePlaceholder: "Signature Over Printed Name" },
        { roleLabel: "Noted By (CSC Adviser / President)", namePlaceholder: "Signature Over Printed Name" },
      ],
    },
  };
}
