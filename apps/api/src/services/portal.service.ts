import type {
  PortalFeeStatusItem,
  PortalLookupRequest,
  PortalLookupResponse,
} from "@csc/shared";
import { and, asc, desc, eq } from "drizzle-orm";
import { db } from "../db/client.js";
import { feeCategories, officers, payments, students } from "../db/schema.js";
import { AppError } from "../middleware/errorHandler.js";

const GENERIC_LOOKUP_FAILURE_MESSAGE =
  "No matching student record was found. Please check your Student ID and School Email.";

export async function lookupStudentStatus(
  input: PortalLookupRequest
): Promise<PortalLookupResponse> {
  const [student] = await db
    .select({
      internalId: students.id,
      studentId: students.studentId,
      fullName: students.fullName,
      schoolEmail: students.schoolEmail,
    })
    .from(students)
    .where(
      and(
        eq(students.studentId, input.studentId),
        eq(students.schoolEmail, input.schoolEmail)
      )
    )
    .limit(1);

  if (!student) {
    throw new AppError(401, "STUDENT_LOOKUP_FAILED", GENERIC_LOOKUP_FAILURE_MESSAGE);
  }

  const allActiveFees = await db
    .select({
      id: feeCategories.id,
      name: feeCategories.name,
      academicPeriod: feeCategories.academicPeriod,
      isActive: feeCategories.isActive,
      amountCentavos: feeCategories.amountCentavos,
    })
    .from(feeCategories)
    .where(eq(feeCategories.isActive, true))
    .orderBy(desc(feeCategories.academicPeriod), asc(feeCategories.name));

  // Strictly query PAID-only records; never read or return VOIDED rows or void_reason.
  const allPaidRows = await db
    .select({
      feeCategoryId: payments.feeCategoryId,
      feeNameSnapshot: payments.feeNameSnapshot,
      academicPeriodSnapshot: payments.academicPeriodSnapshot,
      amountCentavos: payments.amountCentavos,
      controlNumber: payments.controlNumber,
      paidAt: payments.paidAt,
      feeIsActive: feeCategories.isActive,
      collectedByName: officers.fullName,
    })
    .from(payments)
    .innerJoin(feeCategories, eq(payments.feeCategoryId, feeCategories.id))
    .innerJoin(officers, eq(payments.collectedByOfficerId, officers.id))
    .where(and(eq(payments.studentId, student.internalId), eq(payments.status, "PAID")))
    .orderBy(desc(payments.academicPeriodSnapshot), asc(payments.feeNameSnapshot));

  const periodSet = new Set<string>();
  for (const fee of allActiveFees) {
    periodSet.add(fee.academicPeriod);
  }
  for (const paid of allPaidRows) {
    periodSet.add(paid.academicPeriodSnapshot);
  }
  const academicPeriods = Array.from(periodSet).sort((a, b) => b.localeCompare(a));

  const targetPeriodNormalized = input.academicPeriod?.trim().toLowerCase() ?? null;
  const matchesPeriod = (period: string): boolean => {
    if (!targetPeriodNormalized) return true;
    return period.trim().toLowerCase() === targetPeriodNormalized;
  };

  const filteredActiveFees = allActiveFees.filter((fee) => matchesPeriod(fee.academicPeriod));
  const paidByFeeId = new Map<string, (typeof allPaidRows)[number]>();
  for (const paid of allPaidRows) {
    if (matchesPeriod(paid.academicPeriodSnapshot)) {
      paidByFeeId.set(paid.feeCategoryId, paid);
    }
  }

  const activeFeeIdSet = new Set(filteredActiveFees.map((fee) => fee.id));
  const fees: PortalFeeStatusItem[] = [];
  let totalPaidCentavos = 0;

  for (const fee of filteredActiveFees) {
    const paid = paidByFeeId.get(fee.id);
    if (paid) {
      totalPaidCentavos += paid.amountCentavos;
      fees.push({
        feeCategoryId: fee.id,
        name: paid.feeNameSnapshot,
        academicPeriod: paid.academicPeriodSnapshot,
        isActive: fee.isActive,
        amountCentavos: paid.amountCentavos,
        status: "PAID",
        controlNumber: paid.controlNumber,
        paidAtUtc: paid.paidAt.toISOString(),
        collectedByName: paid.collectedByName,
      });
    } else {
      fees.push({
        feeCategoryId: fee.id,
        name: fee.name,
        academicPeriod: fee.academicPeriod,
        isActive: fee.isActive,
        amountCentavos: fee.amountCentavos,
        status: "UNPAID",
        controlNumber: null,
        paidAtUtc: null,
        collectedByName: null,
      });
    }
  }

  // Retain already-PAID inactive fees for historical visibility (EC-07).
  for (const paid of paidByFeeId.values()) {
    if (!activeFeeIdSet.has(paid.feeCategoryId)) {
      totalPaidCentavos += paid.amountCentavos;
      fees.push({
        feeCategoryId: paid.feeCategoryId,
        name: paid.feeNameSnapshot,
        academicPeriod: paid.academicPeriodSnapshot,
        isActive: paid.feeIsActive,
        amountCentavos: paid.amountCentavos,
        status: "PAID",
        controlNumber: paid.controlNumber,
        paidAtUtc: paid.paidAt.toISOString(),
        collectedByName: paid.collectedByName,
      });
    }
  }

  return {
    student: {
      studentId: student.studentId,
      fullName: student.fullName,
      schoolEmail: student.schoolEmail,
    },
    academicPeriods,
    fees,
    totalPaidCentavos,
    generatedAtUtc: new Date().toISOString(),
  };
}
