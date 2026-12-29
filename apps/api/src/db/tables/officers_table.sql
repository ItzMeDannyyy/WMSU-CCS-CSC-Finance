-- Table DDL: "officers"
-- Stores officer accounts (COUNCIL_COLLECTOR and FINANCE_ADMIN).
--
-- Dependencies: none
--
-- Example command:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f apps/api/src/db/tables/officers_table.sql

CREATE TABLE IF NOT EXISTS "officers" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "username" varchar(64) NOT NULL UNIQUE,
  "full_name" varchar(120) NOT NULL,
  "student_id" varchar(40),
  "school_email" varchar(255),
  "password_hash" varchar(255) NOT NULL,
  "role" varchar(32) NOT NULL,
  "is_active" boolean DEFAULT true NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "officers_role_check" CHECK ("role" IN ('COUNCIL_COLLECTOR', 'FINANCE_ADMIN')),
  CONSTRAINT "officers_student_id_format_check" CHECK ("student_id" IS NULL OR "student_id" ~ '^\d{4}-\d{5}$'),
  CONSTRAINT "officers_school_email_format_check" CHECK ("school_email" IS NULL OR "school_email" ~ '^hz\d{9}@wmsu\.edu\.ph$')
);

CREATE UNIQUE INDEX IF NOT EXISTS "ux_officers_student_id"
  ON "officers" ("student_id")
  WHERE "student_id" IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS "ux_officers_school_email"
  ON "officers" ("school_email")
  WHERE "school_email" IS NOT NULL;
