-- Table DDL: "payments"
-- Stores immutable payment records (PAID or VOIDED with reason/actor integrity).
-- Also creates "payment_control_seq" used to generate CSC-YYYY-NNNNNN control numbers.
--
-- Dependencies:
--   - officers_table.sql
--   - students_table.sql
--   - fee_categories_table.sql
--
-- Example command:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f apps/api/src/db/tables/payments_table.sql

CREATE SEQUENCE IF NOT EXISTS "payment_control_seq" START WITH 1 INCREMENT BY 1;

DO $$ BEGIN
  CREATE TYPE "academic_period" AS ENUM ('1st Sem', '2nd Sem');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "payments" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "control_number" varchar(32) NOT NULL UNIQUE,
  "batch_id" uuid NOT NULL,
  "student_id" uuid NOT NULL REFERENCES "students"("id") ON DELETE restrict,
  "fee_category_id" uuid NOT NULL REFERENCES "fee_categories"("id") ON DELETE restrict,
  "fee_name_snapshot" varchar(120) NOT NULL,
  "academic_period_snapshot" "academic_period" NOT NULL,
  "amount_centavos" integer NOT NULL,
  "status" varchar(16) DEFAULT 'PAID' NOT NULL,
  "collected_by_officer_id" uuid NOT NULL REFERENCES "officers"("id") ON DELETE restrict,
  "paid_at" timestamp with time zone DEFAULT now() NOT NULL,
  "voided_by_officer_id" uuid REFERENCES "officers"("id") ON DELETE restrict,
  "voided_at" timestamp with time zone,
  "void_reason" varchar(500),
  CONSTRAINT "payments_amount_positive_check" CHECK ("amount_centavos" > 0),
  CONSTRAINT "payments_status_check" CHECK ("status" IN ('PAID', 'VOIDED')),
  CONSTRAINT "payments_void_integrity_check" CHECK (
    ("status" = 'PAID' AND "voided_by_officer_id" IS NULL AND "voided_at" IS NULL AND "void_reason" IS NULL)
    OR
    ("status" = 'VOIDED' AND "voided_by_officer_id" IS NOT NULL AND "voided_at" IS NOT NULL AND char_length(trim("void_reason")) >= 5)
  )
);

CREATE INDEX IF NOT EXISTS "idx_payments_batch_id"
  ON "payments" ("batch_id");

CREATE INDEX IF NOT EXISTS "idx_payments_student_id"
  ON "payments" ("student_id");

CREATE INDEX IF NOT EXISTS "idx_payments_fee_category_id"
  ON "payments" ("fee_category_id");

CREATE INDEX IF NOT EXISTS "idx_payments_collected_by_officer_id"
  ON "payments" ("collected_by_officer_id");

CREATE INDEX IF NOT EXISTS "idx_payments_paid_at"
  ON "payments" ("paid_at");

CREATE UNIQUE INDEX IF NOT EXISTS "ux_payments_active_student_fee"
  ON "payments" ("student_id", "fee_category_id")
  WHERE "status" = 'PAID';
