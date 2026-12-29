import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgEnum,
  pgSequence,
  pgTable,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

export const paymentControlSeq = pgSequence("payment_control_seq", {
  startWith: 1,
  increment: 1,
});

export const academicPeriodEnum = pgEnum("academic_period", ["1st Sem", "2nd Sem"]);

export const officers = pgTable(
  "officers",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    username: varchar("username", { length: 64 }).notNull().unique(),
    fullName: varchar("full_name", { length: 120 }).notNull(),
    studentId: varchar("student_id", { length: 40 }),
    schoolEmail: varchar("school_email", { length: 255 }),
    passwordHash: varchar("password_hash", { length: 255 }).notNull(),
    role: varchar("role", { length: 32 }).notNull(),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check("officers_role_check", sql`${table.role} IN ('COUNCIL_COLLECTOR', 'FINANCE_ADMIN')`),
    check(
      "officers_student_id_format_check",
      sql`${table.studentId} IS NULL OR ${table.studentId} ~ '^\\d{4}-\\d{5}$'`
    ),
    check(
      "officers_school_email_format_check",
      sql`${table.schoolEmail} IS NULL OR ${table.schoolEmail} ~ '^hz\\d{9}@wmsu\\.edu\\.ph$'`
    ),
    uniqueIndex("ux_officers_student_id")
      .on(table.studentId)
      .where(sql`${table.studentId} IS NOT NULL`),
    uniqueIndex("ux_officers_school_email")
      .on(table.schoolEmail)
      .where(sql`${table.schoolEmail} IS NOT NULL`),
  ]
);

export const officerSessions = pgTable(
  "officer_sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    officerId: uuid("officer_id")
      .notNull()
      .references(() => officers.id, { onDelete: "cascade" }),
    tokenHash: varchar("token_hash", { length: 64 }).notNull().unique(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    lockedAt: timestamp("locked_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("idx_officer_sessions_officer_id").on(table.officerId)]
);

export const students = pgTable(
  "students",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    studentId: varchar("student_id", { length: 40 }).notNull().unique(),
    fullName: varchar("full_name", { length: 160 }).notNull(),
    schoolEmail: varchar("school_email", { length: 255 }).notNull().unique(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("idx_students_lower_full_name").on(sql`lower(${table.fullName})`)]
);

export const feeCategories = pgTable(
  "fee_categories",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: varchar("name", { length: 120 }).notNull(),
    academicPeriod: academicPeriodEnum("academic_period").notNull(),
    amountCentavos: integer("amount_centavos").notNull(),
    isActive: boolean("is_active").notNull().default(true),
    createdByOfficerId: uuid("created_by_officer_id")
      .notNull()
      .references(() => officers.id, { onDelete: "restrict" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check("fee_categories_amount_positive_check", sql`${table.amountCentavos} > 0`),
    uniqueIndex("ux_fee_categories_name_period").on(
      sql`lower(trim(${table.name}))`,
      table.academicPeriod
    ),
  ]
);

export const officerFeeAssignments = pgTable(
  "officer_fee_assignments",
  {
    officerId: uuid("officer_id")
      .primaryKey()
      .references(() => officers.id, { onDelete: "cascade" }),
    feeCategoryId: uuid("fee_category_id")
      .notNull()
      .references(() => feeCategories.id, { onDelete: "restrict" }),
    assignedByOfficerId: uuid("assigned_by_officer_id").references(() => officers.id, {
      onDelete: "restrict",
    }),
    assignedAt: timestamp("assigned_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("idx_officer_fee_assignments_fee_category_id").on(table.feeCategoryId)]
);

export const payments = pgTable(
  "payments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    controlNumber: varchar("control_number", { length: 32 }).notNull().unique(),
    batchId: uuid("batch_id").notNull(),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "restrict" }),
    feeCategoryId: uuid("fee_category_id")
      .notNull()
      .references(() => feeCategories.id, { onDelete: "restrict" }),
    feeNameSnapshot: varchar("fee_name_snapshot", { length: 120 }).notNull(),
    academicPeriodSnapshot: academicPeriodEnum("academic_period_snapshot").notNull(),
    amountCentavos: integer("amount_centavos").notNull(),
    status: varchar("status", { length: 16 }).notNull().default("PAID"),
    collectedByOfficerId: uuid("collected_by_officer_id")
      .notNull()
      .references(() => officers.id, { onDelete: "restrict" }),
    paidAt: timestamp("paid_at", { withTimezone: true }).notNull().defaultNow(),
    voidedByOfficerId: uuid("voided_by_officer_id").references(() => officers.id, {
      onDelete: "restrict",
    }),
    voidedAt: timestamp("voided_at", { withTimezone: true }),
    voidReason: varchar("void_reason", { length: 500 }),
  },
  (table) => [
    index("idx_payments_batch_id").on(table.batchId),
    index("idx_payments_student_id").on(table.studentId),
    index("idx_payments_fee_category_id").on(table.feeCategoryId),
    index("idx_payments_collected_by_officer_id").on(table.collectedByOfficerId),
    index("idx_payments_paid_at").on(table.paidAt),
    uniqueIndex("ux_payments_active_student_fee")
      .on(table.studentId, table.feeCategoryId)
      .where(sql`${table.status} = 'PAID'`),
    check("payments_amount_positive_check", sql`${table.amountCentavos} > 0`),
    check("payments_status_check", sql`${table.status} IN ('PAID', 'VOIDED')`),
    check(
      "payments_void_integrity_check",
      sql`(${table.status} = 'PAID' AND ${table.voidedByOfficerId} IS NULL AND ${table.voidedAt} IS NULL AND ${table.voidReason} IS NULL) OR (${table.status} = 'VOIDED' AND ${table.voidedByOfficerId} IS NOT NULL AND ${table.voidedAt} IS NOT NULL AND char_length(trim(${table.voidReason})) >= 5)`
    ),
  ]
);

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    eventType: varchar("event_type", { length: 48 }).notNull(),
    entityType: varchar("entity_type", { length: 32 }).notNull(),
    entityId: uuid("entity_id"),
    actorOfficerId: uuid("actor_officer_id")
      .notNull()
      .references(() => officers.id, { onDelete: "restrict" }),
    metadata: jsonb("metadata").notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("idx_audit_logs_created_at_desc").on(table.createdAt.desc())]
);
