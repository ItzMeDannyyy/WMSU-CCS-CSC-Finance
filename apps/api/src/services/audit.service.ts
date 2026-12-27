import type {
  AuditCategorySummary,
  AuditEventType,
  AuditLogEntry,
  AuditLogsQuery,
  AuditLogsResponse,
  AuditOfficerSummary,
  AuditSummaryQuery,
  AuditSummaryResponse,
  OfficerRole,
} from "@csc/shared";
import { and, asc, desc, eq, gte, lte, sql } from "drizzle-orm";
import { db } from "../db/client.js";
import { auditLogs, feeCategories, officers, payments, students } from "../db/schema.js";
import { AppError } from "../middleware/errorHandler.js";

function toSafeInteger(value: string | number | null | undefined): number {
  const num = typeof value === "number" ? value : Number(value ?? 0);
  if (!Number.isSafeInteger(num)) {
    throw new AppError(500, "INTERNAL_ERROR", "Aggregate integer overflow detected");
  }
  return num;
}

function asOfficerRole(role: string): OfficerRole {
  if (role === "FINANCE_ADMIN" || role === "COUNCIL_COLLECTOR") {
    return role;
  }
  throw new AppError(500, "INTERNAL_ERROR", "Invalid officer role state");
}

function asAuditEventType(eventType: string): AuditEventType {
  switch (eventType) {
    case "PAYMENT_RECORDED":
    case "PAYMENT_VOIDED":
    case "FEE_CREATED":
    case "FEE_UPDATED":
    case "ROSTER_IMPORTED":
    case "STUDENT_CREATED":
    case "STUDENT_UPDATED":
    case "OFFICER_CREATED":
    case "OFFICER_UPDATED":
      return eventType;
    default:
      throw new AppError(500, "INTERNAL_ERROR", `Unexpected audit event type: ${eventType}`);
  }
}

export function buildPaymentFilterConditions(query: AuditSummaryQuery) {
  const conditions = [];
  if (query.academicPeriod) {
    conditions.push(
      sql`lower(trim(${payments.academicPeriodSnapshot})) = lower(trim(${query.academicPeriod}))`
    );
  }
  if (query.from) {
    conditions.push(gte(payments.paidAt, new Date(`${query.from}T00:00:00.000+08:00`)));
  }
  if (query.to) {
    conditions.push(lte(payments.paidAt, new Date(`${query.to}T23:59:59.999+08:00`)));
  }
  if (query.feeCategoryId) {
    conditions.push(eq(payments.feeCategoryId, query.feeCategoryId));
  }
  if (query.officerId) {
    conditions.push(eq(payments.collectedByOfficerId, query.officerId));
  }
  return conditions;
}

export async function getAuditSummary(
  query: AuditSummaryQuery
): Promise<AuditSummaryResponse> {
  const paymentConditions = buildPaymentFilterConditions(query);
  const paymentWhere = paymentConditions.length > 0 ? and(...paymentConditions) : undefined;

  const studentCountRows = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(students);
  const totalStudents = studentCountRows[0]?.count ?? 0;

  const categoryAggBase = db
    .select({
      feeCategoryId: payments.feeCategoryId,
      paidCount: sql<number>`COALESCE(COUNT(*) FILTER (WHERE ${payments.status} = 'PAID'), 0)::int`,
      collectedCentavos: sql<string>`COALESCE(SUM(${payments.amountCentavos}) FILTER (WHERE ${payments.status} = 'PAID'), 0)::bigint`,
      voidedCount: sql<number>`COALESCE(COUNT(*) FILTER (WHERE ${payments.status} = 'VOIDED'), 0)::int`,
      voidedCentavos: sql<string>`COALESCE(SUM(${payments.amountCentavos}) FILTER (WHERE ${payments.status} = 'VOIDED'), 0)::bigint`,
    })
    .from(payments);

  const categoryAggRows = paymentWhere
    ? await categoryAggBase.where(paymentWhere).groupBy(payments.feeCategoryId)
    : await categoryAggBase.groupBy(payments.feeCategoryId);

  const aggByFeeId = new Map<string, (typeof categoryAggRows)[number]>();
  for (const row of categoryAggRows) {
    aggByFeeId.set(row.feeCategoryId, row);
  }

  const feeConditions = [];
  if (query.academicPeriod) {
    feeConditions.push(
      sql`lower(trim(${feeCategories.academicPeriod})) = lower(trim(${query.academicPeriod}))`
    );
  }
  if (query.feeCategoryId) {
    feeConditions.push(eq(feeCategories.id, query.feeCategoryId));
  }

  const feeRowsBase = db
    .select({
      id: feeCategories.id,
      name: feeCategories.name,
      academicPeriod: feeCategories.academicPeriod,
      isActive: feeCategories.isActive,
      amountCentavos: feeCategories.amountCentavos,
    })
    .from(feeCategories);

  const feeRows =
    feeConditions.length > 0
      ? await feeRowsBase
          .where(and(...feeConditions))
          .orderBy(desc(feeCategories.academicPeriod), asc(feeCategories.name))
      : await feeRowsBase.orderBy(desc(feeCategories.academicPeriod), asc(feeCategories.name));

  const categories: AuditCategorySummary[] = [];
  let collectedCentavos = 0;
  let voidedCentavos = 0;
  let paidCount = 0;
  let voidedCount = 0;

  for (const fee of feeRows) {
    const agg = aggByFeeId.get(fee.id);
    const hasPayments =
      agg !== undefined && (agg.paidCount > 0 || agg.voidedCount > 0);
    if (!fee.isActive && !hasPayments) {
      continue;
    }

    const catPaidCount = toSafeInteger(agg?.paidCount);
    const catCollected = toSafeInteger(agg?.collectedCentavos);
    const catVoidedCount = toSafeInteger(agg?.voidedCount);
    const catVoided = toSafeInteger(agg?.voidedCentavos);

    categories.push({
      feeCategoryId: fee.id,
      name: fee.name,
      academicPeriod: fee.academicPeriod,
      isActive: fee.isActive,
      amountCentavos: fee.amountCentavos,
      paidCount: catPaidCount,
      unpaidCount: Math.max(0, totalStudents - catPaidCount),
      collectedCentavos: catCollected,
      voidedCount: catVoidedCount,
      voidedCentavos: catVoided,
    });

    paidCount += catPaidCount;
    collectedCentavos += catCollected;
    voidedCount += catVoidedCount;
    voidedCentavos += catVoided;
  }

  const officerAggBase = db
    .select({
      officerId: officers.id,
      fullName: officers.fullName,
      role: officers.role,
      paidCount: sql<number>`COALESCE(COUNT(*) FILTER (WHERE ${payments.status} = 'PAID'), 0)::int`,
      collectedCentavos: sql<string>`COALESCE(SUM(${payments.amountCentavos}) FILTER (WHERE ${payments.status} = 'PAID'), 0)::bigint`,
      voidedCount: sql<number>`COALESCE(COUNT(*) FILTER (WHERE ${payments.status} = 'VOIDED'), 0)::int`,
      voidedCentavos: sql<string>`COALESCE(SUM(${payments.amountCentavos}) FILTER (WHERE ${payments.status} = 'VOIDED'), 0)::bigint`,
    })
    .from(payments)
    .innerJoin(officers, eq(payments.collectedByOfficerId, officers.id));

  const officerAggRows = paymentWhere
    ? await officerAggBase
        .where(paymentWhere)
        .groupBy(officers.id, officers.fullName, officers.role)
    : await officerAggBase.groupBy(officers.id, officers.fullName, officers.role);

  const officerSummaries: AuditOfficerSummary[] = officerAggRows
    .map((row) => ({
      officerId: row.officerId,
      fullName: row.fullName,
      role: asOfficerRole(row.role),
      paidCount: toSafeInteger(row.paidCount),
      collectedCentavos: toSafeInteger(row.collectedCentavos),
      voidedCount: toSafeInteger(row.voidedCount),
      voidedCentavos: toSafeInteger(row.voidedCentavos),
    }))
    .sort((a, b) => {
      if (b.collectedCentavos !== a.collectedCentavos) {
        return b.collectedCentavos - a.collectedCentavos;
      }
      return a.fullName.localeCompare(b.fullName);
    });

  return {
    categories,
    officers: officerSummaries,
    totals: {
      collectedCentavos,
      voidedCentavos,
      paidCount,
      voidedCount,
    },
  };
}

export async function getAuditLogs(query: AuditLogsQuery): Promise<AuditLogsResponse> {
  const whereClause = query.eventType ? eq(auditLogs.eventType, query.eventType) : undefined;

  const countRows = whereClause
    ? await db
        .select({ count: sql<number>`count(*)::int` })
        .from(auditLogs)
        .where(whereClause)
    : await db.select({ count: sql<number>`count(*)::int` }).from(auditLogs);
  const total = countRows[0]?.count ?? 0;

  const baseQuery = db
    .select({
      id: auditLogs.id,
      eventType: auditLogs.eventType,
      entityType: auditLogs.entityType,
      entityId: auditLogs.entityId,
      actorOfficerId: auditLogs.actorOfficerId,
      actorFullName: officers.fullName,
      actorUsername: officers.username,
      metadata: auditLogs.metadata,
      createdAt: auditLogs.createdAt,
    })
    .from(auditLogs)
    .innerJoin(officers, eq(auditLogs.actorOfficerId, officers.id));

  const rows = whereClause
    ? await baseQuery
        .where(whereClause)
        .orderBy(desc(auditLogs.createdAt), desc(auditLogs.id))
        .limit(query.limit)
        .offset(query.offset)
    : await baseQuery
        .orderBy(desc(auditLogs.createdAt), desc(auditLogs.id))
        .limit(query.limit)
        .offset(query.offset);

  const logs: AuditLogEntry[] = rows.map((row) => ({
    id: row.id,
    eventType: asAuditEventType(row.eventType),
    entityType: row.entityType,
    entityId: row.entityId,
    actorOfficerId: row.actorOfficerId,
    actorFullName: row.actorFullName,
    actorUsername: row.actorUsername,
    metadata:
      typeof row.metadata === "object" && row.metadata !== null
        ? (row.metadata as Record<string, unknown>)
        : {},
    createdAtUtc: row.createdAt.toISOString(),
  }));

  return { logs, total };
}
