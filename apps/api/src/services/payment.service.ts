import crypto from "node:crypto";
import {
  getManilaYear,
  type AcademicPeriod,
  type CreatePaymentsRequest,
  type CreatePaymentsResponse,
  type PaymentRecord,
  type PaymentStatus,
  type VoidPaymentRequest,
  type VoidPaymentResponse,
} from "@csc/shared";
import { and, eq, inArray, sql } from "drizzle-orm";
import { db } from "../db/client.js";
import {
  auditLogs,
  feeCategories,
  officerFeeAssignments,
  officers,
  payments,
  students,
} from "../db/schema.js";
import { AppError } from "../middleware/errorHandler.js";

interface PaymentRow {
  id: string;
  controlNumber: string;
  batchId: string;
  studentId: string;
  feeCategoryId: string;
  feeNameSnapshot: string;
  academicPeriodSnapshot: AcademicPeriod;
  amountCentavos: number;
  status: string;
  collectedByOfficerId: string;
  paidAt: Date;
  voidedByOfficerId: string | null;
  voidedAt: Date | null;
  voidReason: string | null;
}

function asPaymentStatus(status: string): PaymentStatus {
  if (status === "PAID" || status === "VOIDED") {
    return status;
  }
  throw new AppError(500, "INTERNAL_ERROR", "Invalid payment status state");
}

function toPaymentRecord(row: PaymentRow): PaymentRecord {
  return {
    id: row.id,
    controlNumber: row.controlNumber,
    batchId: row.batchId,
    studentId: row.studentId,
    feeCategoryId: row.feeCategoryId,
    feeNameSnapshot: row.feeNameSnapshot,
    academicPeriodSnapshot: row.academicPeriodSnapshot,
    amountCentavos: row.amountCentavos,
    status: asPaymentStatus(row.status),
    collectedByOfficerId: row.collectedByOfficerId,
    paidAtUtc: row.paidAt.toISOString(),
    voidedByOfficerId: row.voidedByOfficerId,
    voidedAtUtc: row.voidedAt ? row.voidedAt.toISOString() : null,
    voidReason: row.voidReason,
  };
}

export async function recordPayments(
  input: CreatePaymentsRequest,
  actorOfficerId: string
): Promise<CreatePaymentsResponse> {
  return db.transaction(async (tx) => {
    const [actor] = await tx
      .select({
        id: officers.id,
        role: officers.role,
        isActive: officers.isActive,
        assignedFeeCategoryId: officerFeeAssignments.feeCategoryId,
      })
      .from(officers)
      .leftJoin(officerFeeAssignments, eq(officerFeeAssignments.officerId, officers.id))
      .where(eq(officers.id, actorOfficerId))
      .limit(1);

    if (!actor || !actor.isActive) {
      throw new AppError(401, "ACCOUNT_DEACTIVATED", "Officer account has been deactivated");
    }

    if (actor.role === "COUNCIL_COLLECTOR") {
      if (!actor.assignedFeeCategoryId) {
        throw new AppError(
          403,
          "FORBIDDEN",
          "Your Council Collector account has no assigned fee category. Contact a Finance Admin."
        );
      }
      const hasUnauthorizedFee = input.feeCategoryIds.some(
        (feeId) => feeId !== actor.assignedFeeCategoryId
      );
      if (hasUnauthorizedFee) {
        throw new AppError(
          403,
          "FORBIDDEN",
          "You are only authorized to collect payments for your assigned fee category."
        );
      }
    }

    const [student] = await tx
      .select({
        id: students.id,
        studentId: students.studentId,
        fullName: students.fullName,
      })
      .from(students)
      .where(eq(students.id, input.studentId))
      .limit(1);

    if (!student) {
      throw new AppError(404, "NOT_FOUND", "Student record not found");
    }

    const selectedFees = await tx
      .select({
        id: feeCategories.id,
        name: feeCategories.name,
        academicPeriod: feeCategories.academicPeriod,
        amountCentavos: feeCategories.amountCentavos,
        isActive: feeCategories.isActive,
      })
      .from(feeCategories)
      .where(inArray(feeCategories.id, input.feeCategoryIds));

    if (selectedFees.length !== input.feeCategoryIds.length) {
      throw new AppError(
        404,
        "NOT_FOUND",
        "One or more selected fee categories were not found"
      );
    }

    for (const fee of selectedFees) {
      if (!fee.isActive) {
        throw new AppError(
          400,
          "VALIDATION_ERROR",
          `Fee category '${fee.name}' is inactive and cannot accept new payments`
        );
      }
    }

    selectedFees.sort((a, b) => {
      const nameCmp = a.name.localeCompare(b.name);
      return nameCmp !== 0 ? nameCmp : a.id.localeCompare(b.id);
    });

    const existingPaid = await tx
      .select({
        feeCategoryId: payments.feeCategoryId,
        feeNameSnapshot: payments.feeNameSnapshot,
        controlNumber: payments.controlNumber,
      })
      .from(payments)
      .where(
        and(
          eq(payments.studentId, input.studentId),
          eq(payments.status, "PAID"),
          inArray(payments.feeCategoryId, input.feeCategoryIds)
        )
      );

    if (existingPaid.length > 0) {
      const names = existingPaid.map((row) => row.feeNameSnapshot).join(", ");
      throw new AppError(
        409,
        "DUPLICATE_PAYMENT",
        `Student already has an active PAID record for: ${names}`
      );
    }

    const batchId = crypto.randomUUID();
    const paidAt = new Date();
    const manilaYear = getManilaYear(paidAt);
    const createdPayments: PaymentRecord[] = [];
    let totalCentavos = 0;

    for (const fee of selectedFees) {
      const seqResult = await tx.execute<{ seq: string }>(
        sql`SELECT nextval('payment_control_seq')::text AS seq`
      );
      const seqValue = seqResult.rows[0]?.seq;
      if (!seqValue) {
        throw new AppError(500, "INTERNAL_ERROR", "Failed to generate payment control number");
      }
      const controlNumber = `CSC-${manilaYear}-${seqValue.padStart(6, "0")}`;

      const [inserted] = await tx
        .insert(payments)
        .values({
          controlNumber,
          batchId,
          studentId: student.id,
          feeCategoryId: fee.id,
          feeNameSnapshot: fee.name,
          academicPeriodSnapshot: fee.academicPeriod,
          amountCentavos: fee.amountCentavos,
          status: "PAID",
          collectedByOfficerId: actorOfficerId,
          paidAt,
        })
        .returning({
          id: payments.id,
          controlNumber: payments.controlNumber,
          batchId: payments.batchId,
          studentId: payments.studentId,
          feeCategoryId: payments.feeCategoryId,
          feeNameSnapshot: payments.feeNameSnapshot,
          academicPeriodSnapshot: payments.academicPeriodSnapshot,
          amountCentavos: payments.amountCentavos,
          status: payments.status,
          collectedByOfficerId: payments.collectedByOfficerId,
          paidAt: payments.paidAt,
          voidedByOfficerId: payments.voidedByOfficerId,
          voidedAt: payments.voidedAt,
          voidReason: payments.voidReason,
        });

      if (!inserted) {
        throw new AppError(500, "INTERNAL_ERROR", "Failed to record payment");
      }

      await tx.insert(auditLogs).values({
        eventType: "PAYMENT_RECORDED",
        entityType: "payment",
        entityId: inserted.id,
        actorOfficerId,
        metadata: {
          controlNumber: inserted.controlNumber,
          batchId,
          studentCode: student.studentId,
          studentName: student.fullName,
          feeCategoryId: fee.id,
          feeName: fee.name,
          academicPeriod: fee.academicPeriod,
          amountCentavos: fee.amountCentavos,
        },
      });

      totalCentavos += inserted.amountCentavos;
      createdPayments.push(toPaymentRecord(inserted));
    }

    return {
      batchId,
      payments: createdPayments,
      totalCentavos,
    };
  });
}

export async function voidPayment(
  paymentId: string,
  input: VoidPaymentRequest,
  actorOfficerId: string
): Promise<VoidPaymentResponse> {
  return db.transaction(async (tx) => {
    const voidedAt = new Date();

    const [updated] = await tx
      .update(payments)
      .set({
        status: "VOIDED",
        voidedByOfficerId: actorOfficerId,
        voidedAt,
        voidReason: input.reason,
      })
      .where(and(eq(payments.id, paymentId), eq(payments.status, "PAID")))
      .returning({
        id: payments.id,
        controlNumber: payments.controlNumber,
        batchId: payments.batchId,
        studentId: payments.studentId,
        feeCategoryId: payments.feeCategoryId,
        feeNameSnapshot: payments.feeNameSnapshot,
        academicPeriodSnapshot: payments.academicPeriodSnapshot,
        amountCentavos: payments.amountCentavos,
        status: payments.status,
        collectedByOfficerId: payments.collectedByOfficerId,
        paidAt: payments.paidAt,
        voidedByOfficerId: payments.voidedByOfficerId,
        voidedAt: payments.voidedAt,
        voidReason: payments.voidReason,
      });

    if (!updated) {
      const [existing] = await tx
        .select({ id: payments.id, status: payments.status })
        .from(payments)
        .where(eq(payments.id, paymentId))
        .limit(1);

      if (!existing) {
        throw new AppError(404, "NOT_FOUND", "Payment record not found");
      }
      throw new AppError(409, "CONFLICT", "Payment has already been voided");
    }

    await tx.insert(auditLogs).values({
      eventType: "PAYMENT_VOIDED",
      entityType: "payment",
      entityId: updated.id,
      actorOfficerId,
      metadata: {
        controlNumber: updated.controlNumber,
        batchId: updated.batchId,
        feeCategoryId: updated.feeCategoryId,
        feeName: updated.feeNameSnapshot,
        academicPeriod: updated.academicPeriodSnapshot,
        amountCentavos: updated.amountCentavos,
        voidReason: input.reason,
      },
    });

    return { payment: toPaymentRecord(updated) };
  });
}
