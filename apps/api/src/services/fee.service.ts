import type {
  CreateFeeRequest,
  FeeCategoryRecord,
  FeeResponse,
  ListFeesQuery,
  ListFeesResponse,
  UpdateFeeRequest,
} from "@csc/shared";
import { and, asc, desc, eq, ne, sql } from "drizzle-orm";
import { db } from "../db/client.js";
import { auditLogs, feeCategories } from "../db/schema.js";
import { AppError } from "../middleware/errorHandler.js";

interface FeeRow {
  id: string;
  name: string;
  academicPeriod: string;
  amountCentavos: number;
  isActive: boolean;
  createdByOfficerId: string;
  createdAt: Date;
  updatedAt: Date;
}

function toFeeRecord(row: FeeRow): FeeCategoryRecord {
  return {
    id: row.id,
    name: row.name,
    academicPeriod: row.academicPeriod,
    amountCentavos: row.amountCentavos,
    isActive: row.isActive,
    createdByOfficerId: row.createdByOfficerId,
    createdAtUtc: row.createdAt.toISOString(),
    updatedAtUtc: row.updatedAt.toISOString(),
  };
}

export async function listFees(query: ListFeesQuery): Promise<ListFeesResponse> {
  const periodRows = await db
    .selectDistinct({ academicPeriod: feeCategories.academicPeriod })
    .from(feeCategories)
    .orderBy(desc(feeCategories.academicPeriod));

  const conditions = [];
  if (query.academicPeriod) {
    conditions.push(
      sql`lower(trim(${feeCategories.academicPeriod})) = lower(trim(${query.academicPeriod}))`
    );
  }
  if (!query.includeInactive) {
    conditions.push(eq(feeCategories.isActive, true));
  }

  const baseQuery = db
    .select({
      id: feeCategories.id,
      name: feeCategories.name,
      academicPeriod: feeCategories.academicPeriod,
      amountCentavos: feeCategories.amountCentavos,
      isActive: feeCategories.isActive,
      createdByOfficerId: feeCategories.createdByOfficerId,
      createdAt: feeCategories.createdAt,
      updatedAt: feeCategories.updatedAt,
    })
    .from(feeCategories);

  const rows =
    conditions.length > 0
      ? await baseQuery
          .where(and(...conditions))
          .orderBy(desc(feeCategories.academicPeriod), asc(feeCategories.name))
      : await baseQuery.orderBy(desc(feeCategories.academicPeriod), asc(feeCategories.name));

  return {
    fees: rows.map(toFeeRecord),
    academicPeriods: periodRows.map((row) => row.academicPeriod),
  };
}

export async function createFee(
  input: CreateFeeRequest,
  actorOfficerId: string
): Promise<FeeResponse> {
  const created = await db.transaction(async (tx) => {
    const existing = await tx
      .select({ id: feeCategories.id })
      .from(feeCategories)
      .where(
        and(
          sql`lower(trim(${feeCategories.name})) = lower(trim(${input.name}))`,
          sql`lower(trim(${feeCategories.academicPeriod})) = lower(trim(${input.academicPeriod}))`
        )
      )
      .limit(1);

    if (existing.length > 0) {
      throw new AppError(
        409,
        "CONFLICT",
        "A fee category with this name already exists for that academic period"
      );
    }

    const [inserted] = await tx
      .insert(feeCategories)
      .values({
        name: input.name,
        academicPeriod: input.academicPeriod,
        amountCentavos: input.amountCentavos,
        isActive: true,
        createdByOfficerId: actorOfficerId,
      })
      .returning({
        id: feeCategories.id,
        name: feeCategories.name,
        academicPeriod: feeCategories.academicPeriod,
        amountCentavos: feeCategories.amountCentavos,
        isActive: feeCategories.isActive,
        createdByOfficerId: feeCategories.createdByOfficerId,
        createdAt: feeCategories.createdAt,
        updatedAt: feeCategories.updatedAt,
      });

    if (!inserted) {
      throw new AppError(500, "INTERNAL_ERROR", "Failed to create fee category");
    }

    await tx.insert(auditLogs).values({
      eventType: "FEE_CREATED",
      entityType: "fee_category",
      entityId: inserted.id,
      actorOfficerId,
      metadata: {
        name: inserted.name,
        academicPeriod: inserted.academicPeriod,
        amountCentavos: inserted.amountCentavos,
        isActive: inserted.isActive,
      },
    });

    return inserted;
  });

  return { fee: toFeeRecord(created) };
}

export async function updateFee(
  feeId: string,
  input: UpdateFeeRequest,
  actorOfficerId: string
): Promise<FeeResponse> {
  const updated = await db.transaction(async (tx) => {
    const [target] = await tx
      .select({
        id: feeCategories.id,
        name: feeCategories.name,
        academicPeriod: feeCategories.academicPeriod,
        amountCentavos: feeCategories.amountCentavos,
        isActive: feeCategories.isActive,
      })
      .from(feeCategories)
      .where(eq(feeCategories.id, feeId))
      .for("update")
      .limit(1);

    if (!target) {
      throw new AppError(404, "NOT_FOUND", "Fee category not found");
    }

    if (input.name !== undefined) {
      const duplicate = await tx
        .select({ id: feeCategories.id })
        .from(feeCategories)
        .where(
          and(
            ne(feeCategories.id, feeId),
            sql`lower(trim(${feeCategories.name})) = lower(trim(${input.name}))`,
            sql`lower(trim(${feeCategories.academicPeriod})) = lower(trim(${target.academicPeriod}))`
          )
        )
        .limit(1);

      if (duplicate.length > 0) {
        throw new AppError(
          409,
          "CONFLICT",
          "Another fee category with this name already exists for that academic period"
        );
      }
    }

    const updateSet: {
      name?: string;
      amountCentavos?: number;
      isActive?: boolean;
      updatedAt: Date;
    } = {
      updatedAt: new Date(),
    };
    const updatedFields: string[] = [];

    if (input.name !== undefined) {
      updateSet.name = input.name;
      updatedFields.push("name");
    }
    if (input.amountCentavos !== undefined) {
      updateSet.amountCentavos = input.amountCentavos;
      updatedFields.push("amountCentavos");
    }
    if (input.isActive !== undefined) {
      updateSet.isActive = input.isActive;
      updatedFields.push("isActive");
    }

    const [saved] = await tx
      .update(feeCategories)
      .set(updateSet)
      .where(eq(feeCategories.id, feeId))
      .returning({
        id: feeCategories.id,
        name: feeCategories.name,
        academicPeriod: feeCategories.academicPeriod,
        amountCentavos: feeCategories.amountCentavos,
        isActive: feeCategories.isActive,
        createdByOfficerId: feeCategories.createdByOfficerId,
        createdAt: feeCategories.createdAt,
        updatedAt: feeCategories.updatedAt,
      });

    if (!saved) {
      throw new AppError(500, "INTERNAL_ERROR", "Failed to update fee category");
    }

    await tx.insert(auditLogs).values({
      eventType: "FEE_UPDATED",
      entityType: "fee_category",
      entityId: saved.id,
      actorOfficerId,
      metadata: {
        previous: {
          name: target.name,
          amountCentavos: target.amountCentavos,
          isActive: target.isActive,
        },
        current: {
          name: saved.name,
          amountCentavos: saved.amountCentavos,
          isActive: saved.isActive,
        },
        updatedFields,
      },
    });

    return saved;
  });

  return { fee: toFeeRecord(updated) };
}
