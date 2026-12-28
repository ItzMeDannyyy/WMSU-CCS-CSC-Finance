-- Table DDL: "students"
-- Stores the WMSU CCS student roster used for collections and portal lookups.
--
-- Dependencies: none
--
-- Example command:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f apps/api/src/db/tables/students_table.sql

CREATE TABLE IF NOT EXISTS "students" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "student_id" varchar(40) NOT NULL UNIQUE,
  "full_name" varchar(160) NOT NULL,
  "school_email" varchar(255) NOT NULL UNIQUE,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS "idx_students_lower_full_name"
  ON "students" (lower("full_name"));
