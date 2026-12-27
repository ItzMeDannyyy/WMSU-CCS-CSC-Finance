import {
  createStudentSchema,
  type CreateStudentRequest,
  type ImportErrorItem,
  type ImportStudentsRequest,
  type ImportStudentsResponse,
  type ListStudentsQuery,
  type ListStudentsResponse,
  type StudentFeeStatusItem,
  type StudentRecord,
  type StudentResponse,
  type UpdateStudentRequest,
} from "@csc/shared";
import { and, asc, desc, eq, inArray, ne, or, sql } from "drizzle-orm";
import { db } from "../db/client.js";
import { auditLogs, feeCategories, officers, payments, students } from "../db/schema.js";
import { AppError } from "../middleware/errorHandler.js";

interface StudentRow {
  id: string;
  studentId: string;
  fullName: string;
  schoolEmail: string;
  createdAt: Date;
  updatedAt: Date;
}

function toStudentRecord(row: StudentRow): StudentRecord {
  return {
    id: row.id,
    studentId: row.studentId,
    fullName: row.fullName,
    schoolEmail: row.schoolEmail,
    createdAtUtc: row.createdAt.toISOString(),
    updatedAtUtc: row.updatedAt.toISOString(),
  };
}

export function escapeLikePattern(raw: string): string {
  return raw.replace(/\\/g, "\\\\").replace(/%/g, "\\%").replace(/_/g, "\\_");
}

function parseRfc4180Csv(rawInput: string): string[][] {
  const input = rawInput.startsWith("\uFEFF") ? rawInput.slice(1) : rawInput;
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    if (inQuotes) {
      if (ch === '"') {
        if (input[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      if (field.length === 0) {
        inQuotes = true;
      } else {
        throw new AppError(400, "VALIDATION_ERROR", "Malformed CSV: unexpected quote inside field");
      }
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\r") {
      if (input[i + 1] === "\n") {
        i += 1;
      }
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (ch === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }

  if (inQuotes) {
    throw new AppError(400, "VALIDATION_ERROR", "Malformed CSV: unclosed quoted field");
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows.filter((cells) => cells.some((cell) => cell.trim().length > 0));
}

function extractPgErrorCode(err: unknown): string | undefined {
  if (typeof err !== "object" || err === null) return undefined;
  const candidate = err as { code?: unknown; cause?: { code?: unknown } };
  if (typeof candidate.code === "string") return candidate.code;
  if (candidate.cause && typeof candidate.cause.code === "string") return candidate.cause.code;
  return undefined;
}

export async function importStudentsCsv(
  input: ImportStudentsRequest,
  actorOfficerId: string
): Promise<ImportStudentsResponse> {
  const rows = parseRfc4180Csv(input.csvText);
  if (rows.length === 0) {
    throw new AppError(400, "VALIDATION_ERROR", "CSV file is empty");
  }

  const headerRow = rows[0];
  if (!headerRow) {
    throw new AppError(400, "VALIDATION_ERROR", "CSV header row is missing");
  }

  const normalizedHeaders = headerRow.map((h) => h.trim().toLowerCase());
  const fullNameIdx = normalizedHeaders.indexOf("full_name");
  const studentIdIdx = normalizedHeaders.indexOf("student_id");
  const emailIdx = normalizedHeaders.indexOf("school_email");

  if (fullNameIdx === -1 || studentIdIdx === -1 || emailIdx === -1) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "CSV header must include full_name, student_id, and school_email columns"
    );
  }

  const dataRows = rows.slice(1);
  if (dataRows.length === 0) {
    throw new AppError(400, "VALIDATION_ERROR", "CSV contains headers but no student rows");
  }

  const summary = {
    inserted: 0,
    updated: 0,
    skipped: 0,
    failed: 0,
  };
  const errors: ImportErrorItem[] = [];
  const seenStudentIds = new Set<string>();
  const seenEmails = new Set<string>();

  for (let i = 0; i < dataRows.length; i += 1) {
    const cells = dataRows[i] ?? [];
    const rowNumber = i + 2;
    const rawStudentId = (cells[studentIdIdx] ?? "").trim();
    const rawFullName = (cells[fullNameIdx] ?? "").trim();
    const rawEmail = (cells[emailIdx] ?? "").trim();

    const parsed = createStudentSchema.safeParse({
      studentId: rawStudentId,
      fullName: rawFullName,
      schoolEmail: rawEmail,
    });

    if (!parsed.success) {
      summary.failed += 1;
      errors.push({
        rowNumber,
        studentId: rawStudentId || undefined,
        message: parsed.error.issues.map((issue) => issue.message).join("; "),
      });
      continue;
    }

    const rowData = parsed.data;

    if (seenStudentIds.has(rowData.studentId)) {
      summary.failed += 1;
      errors.push({
        rowNumber,
        studentId: rowData.studentId,
        message: `Duplicate student_id '${rowData.studentId}' within CSV file`,
      });
      continue;
    }

    if (seenEmails.has(rowData.schoolEmail)) {
      summary.failed += 1;
      errors.push({
        rowNumber,
        studentId: rowData.studentId,
        message: `Duplicate school_email '${rowData.schoolEmail}' within CSV file`,
      });
      continue;
    }

    seenStudentIds.add(rowData.studentId);
    seenEmails.add(rowData.schoolEmail);

    try {
      const [existing] = await db
        .select({
          id: students.id,
          studentId: students.studentId,
          schoolEmail: students.schoolEmail,
        })
        .from(students)
        .where(eq(students.studentId, rowData.studentId))
        .limit(1);

      if (!existing) {
        const [emailOwner] = await db
          .select({ id: students.id, studentId: students.studentId })
          .from(students)
          .where(eq(students.schoolEmail, rowData.schoolEmail))
          .limit(1);

        if (emailOwner) {
          summary.failed += 1;
          errors.push({
            rowNumber,
            studentId: rowData.studentId,
            message: `school_email '${rowData.schoolEmail}' is already assigned to student '${emailOwner.studentId}'`,
          });
          continue;
        }

        await db.insert(students).values({
          studentId: rowData.studentId,
          fullName: rowData.fullName,
          schoolEmail: rowData.schoolEmail,
        });
        summary.inserted += 1;
      } else if (input.duplicatePolicy === "skip") {
        summary.skipped += 1;
      } else {
        const [emailOwner] = await db
          .select({ id: students.id, studentId: students.studentId })
          .from(students)
          .where(and(eq(students.schoolEmail, rowData.schoolEmail), ne(students.id, existing.id)))
          .limit(1);

        if (emailOwner) {
          summary.failed += 1;
          errors.push({
            rowNumber,
            studentId: rowData.studentId,
            message: `school_email '${rowData.schoolEmail}' is already assigned to student '${emailOwner.studentId}'`,
          });
          continue;
        }

        await db
          .update(students)
          .set({
            fullName: rowData.fullName,
            schoolEmail: rowData.schoolEmail,
            updatedAt: new Date(),
          })
          .where(eq(students.id, existing.id));
        summary.updated += 1;
      }
    } catch (err) {
      if (extractPgErrorCode(err) === "23505") {
        summary.failed += 1;
        errors.push({
          rowNumber,
          studentId: rowData.studentId,
          message: "Duplicate student_id or school_email conflict",
        });
      } else {
        throw err;
      }
    }
  }

  await db.insert(auditLogs).values({
    eventType: "ROSTER_IMPORTED",
    entityType: "roster_import",
    entityId: null,
    actorOfficerId,
    metadata: {
      duplicatePolicy: input.duplicatePolicy,
      summary,
      errorCount: errors.length,
    },
  });

  return { summary, errors };
}

export async function createStudent(
  input: CreateStudentRequest,
  actorOfficerId: string
): Promise<StudentResponse> {
  const created = await db.transaction(async (tx) => {
    const existing = await tx
      .select({
        id: students.id,
        studentId: students.studentId,
        schoolEmail: students.schoolEmail,
      })
      .from(students)
      .where(
        or(
          eq(students.studentId, input.studentId),
          eq(students.schoolEmail, input.schoolEmail)
        )
      )
      .limit(1);

    if (existing.length > 0) {
      const match = existing[0];
      const msg =
        match && match.studentId === input.studentId
          ? "A student with that student ID already exists"
          : "A student with that school email already exists";
      throw new AppError(409, "CONFLICT", msg);
    }

    const [inserted] = await tx
      .insert(students)
      .values({
        studentId: input.studentId,
        fullName: input.fullName,
        schoolEmail: input.schoolEmail,
      })
      .returning({
        id: students.id,
        studentId: students.studentId,
        fullName: students.fullName,
        schoolEmail: students.schoolEmail,
        createdAt: students.createdAt,
        updatedAt: students.updatedAt,
      });

    if (!inserted) {
      throw new AppError(500, "INTERNAL_ERROR", "Failed to create student record");
    }

    await tx.insert(auditLogs).values({
      eventType: "STUDENT_CREATED",
      entityType: "student",
      entityId: inserted.id,
      actorOfficerId,
      metadata: {
        studentId: inserted.studentId,
        fullName: inserted.fullName,
        schoolEmail: inserted.schoolEmail,
      },
    });

    return inserted;
  });

  return { student: toStudentRecord(created) };
}

export async function updateStudent(
  id: string,
  input: UpdateStudentRequest,
  actorOfficerId: string
): Promise<StudentResponse> {
  const updated = await db.transaction(async (tx) => {
    const [target] = await tx
      .select({
        id: students.id,
        studentId: students.studentId,
        fullName: students.fullName,
        schoolEmail: students.schoolEmail,
      })
      .from(students)
      .where(eq(students.id, id))
      .for("update")
      .limit(1);

    if (!target) {
      throw new AppError(404, "NOT_FOUND", "Student record not found");
    }

    if (input.schoolEmail !== undefined) {
      const emailOwner = await tx
        .select({ id: students.id })
        .from(students)
        .where(and(eq(students.schoolEmail, input.schoolEmail), ne(students.id, id)))
        .limit(1);

      if (emailOwner.length > 0) {
        throw new AppError(
          409,
          "CONFLICT",
          "Another student already uses that school email address"
        );
      }
    }

    const updateSet: { fullName?: string; schoolEmail?: string; updatedAt: Date } = {
      updatedAt: new Date(),
    };
    const updatedFields: string[] = [];

    if (input.fullName !== undefined) {
      updateSet.fullName = input.fullName;
      updatedFields.push("fullName");
    }
    if (input.schoolEmail !== undefined) {
      updateSet.schoolEmail = input.schoolEmail;
      updatedFields.push("schoolEmail");
    }

    const [saved] = await tx
      .update(students)
      .set(updateSet)
      .where(eq(students.id, id))
      .returning({
        id: students.id,
        studentId: students.studentId,
        fullName: students.fullName,
        schoolEmail: students.schoolEmail,
        createdAt: students.createdAt,
        updatedAt: students.updatedAt,
      });

    if (!saved) {
      throw new AppError(500, "INTERNAL_ERROR", "Failed to update student record");
    }

    await tx.insert(auditLogs).values({
      eventType: "STUDENT_UPDATED",
      entityType: "student",
      entityId: saved.id,
      actorOfficerId,
      metadata: {
        studentId: saved.studentId,
        updatedFields,
        previous: { fullName: target.fullName, schoolEmail: target.schoolEmail },
        current: { fullName: saved.fullName, schoolEmail: saved.schoolEmail },
      },
    });

    return saved;
  });

  return { student: toStudentRecord(updated) };
}

export async function listStudents(query: ListStudentsQuery): Promise<ListStudentsResponse> {
  const searchPattern = query.q ? `%${escapeLikePattern(query.q)}%` : null;
  const searchCondition = searchPattern
    ? or(
        sql`${students.fullName} ILIKE ${searchPattern} ESCAPE '\\'`,
        sql`${students.studentId} ILIKE ${searchPattern} ESCAPE '\\'`,
        sql`${students.schoolEmail} ILIKE ${searchPattern} ESCAPE '\\'`
      )
    : undefined;

  const countRows = searchCondition
    ? await db
        .select({ count: sql<number>`count(*)::int` })
        .from(students)
        .where(searchCondition)
    : await db.select({ count: sql<number>`count(*)::int` }).from(students);

  const total = countRows[0]?.count ?? 0;

  const studentQuery = db
    .select({
      id: students.id,
      studentId: students.studentId,
      fullName: students.fullName,
      schoolEmail: students.schoolEmail,
    })
    .from(students);

  const studentRows = searchCondition
    ? await studentQuery
        .where(searchCondition)
        .orderBy(asc(students.fullName), asc(students.studentId))
        .limit(query.limit)
        .offset(query.offset)
    : await studentQuery
        .orderBy(asc(students.fullName), asc(students.studentId))
        .limit(query.limit)
        .offset(query.offset);

  if (studentRows.length === 0) {
    return { students: [], total };
  }

  const feeConditions = [eq(feeCategories.isActive, true)];
  if (query.academicPeriod) {
    feeConditions.push(
      sql`lower(trim(${feeCategories.academicPeriod})) = lower(trim(${query.academicPeriod}))`
    );
  }

  const activeFees = await db
    .select({
      id: feeCategories.id,
      name: feeCategories.name,
      academicPeriod: feeCategories.academicPeriod,
      isActive: feeCategories.isActive,
      amountCentavos: feeCategories.amountCentavos,
    })
    .from(feeCategories)
    .where(and(...feeConditions))
    .orderBy(desc(feeCategories.academicPeriod), asc(feeCategories.name));

  const studentUuids = studentRows.map((row) => row.id);
  const paymentConditions = [
    eq(payments.status, "PAID"),
    inArray(payments.studentId, studentUuids),
  ];
  if (query.academicPeriod) {
    paymentConditions.push(
      sql`lower(trim(${payments.academicPeriodSnapshot})) = lower(trim(${query.academicPeriod}))`
    );
  }

  const paidRows = await db
    .select({
      paymentId: payments.id,
      studentId: payments.studentId,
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
    .where(and(...paymentConditions));

  const paidByStudent = new Map<string, Map<string, (typeof paidRows)[number]>>();
  for (const paid of paidRows) {
    let inner = paidByStudent.get(paid.studentId);
    if (!inner) {
      inner = new Map();
      paidByStudent.set(paid.studentId, inner);
    }
    inner.set(paid.feeCategoryId, paid);
  }

  const activeFeeIdSet = new Set(activeFees.map((fee) => fee.id));

  const projectedStudents = studentRows.map((student) => {
    const studentPaidMap = paidByStudent.get(student.id);
    const fees: StudentFeeStatusItem[] = activeFees.map((fee) => {
      const paid = studentPaidMap?.get(fee.id);
      if (paid) {
        return {
          feeCategoryId: fee.id,
          name: paid.feeNameSnapshot,
          academicPeriod: paid.academicPeriodSnapshot,
          isActive: fee.isActive,
          amountCentavos: paid.amountCentavos,
          status: "PAID",
          paymentId: paid.paymentId,
          controlNumber: paid.controlNumber,
          paidAtUtc: paid.paidAt.toISOString(),
          collectedByName: paid.collectedByName,
        };
      }
      return {
        feeCategoryId: fee.id,
        name: fee.name,
        academicPeriod: fee.academicPeriod,
        isActive: fee.isActive,
        amountCentavos: fee.amountCentavos,
        status: "UNPAID",
        paymentId: null,
        controlNumber: null,
        paidAtUtc: null,
        collectedByName: null,
      };
    });

    if (studentPaidMap) {
      for (const paid of studentPaidMap.values()) {
        if (!activeFeeIdSet.has(paid.feeCategoryId)) {
          fees.push({
            feeCategoryId: paid.feeCategoryId,
            name: paid.feeNameSnapshot,
            academicPeriod: paid.academicPeriodSnapshot,
            isActive: paid.feeIsActive,
            amountCentavos: paid.amountCentavos,
            status: "PAID",
            paymentId: paid.paymentId,
            controlNumber: paid.controlNumber,
            paidAtUtc: paid.paidAt.toISOString(),
            collectedByName: paid.collectedByName,
          });
        }
      }
    }

    return {
      id: student.id,
      studentId: student.studentId,
      fullName: student.fullName,
      schoolEmail: student.schoolEmail,
      fees,
    };
  });

  return { students: projectedStudents, total };
}
