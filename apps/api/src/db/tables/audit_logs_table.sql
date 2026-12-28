-- Table DDL: "audit_logs"
-- Stores immutable audit trail entries for officer, fee, student, and payment actions.
--
-- Dependencies:
--   - officers_table.sql
--
-- Example command:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f apps/api/src/db/tables/audit_logs_table.sql

CREATE TABLE IF NOT EXISTS "audit_logs" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "event_type" varchar(48) NOT NULL,
  "entity_type" varchar(32) NOT NULL,
  "entity_id" uuid,
  "actor_officer_id" uuid NOT NULL REFERENCES "officers"("id") ON DELETE restrict,
  "metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS "idx_audit_logs_created_at_desc"
  ON "audit_logs" ("created_at" DESC);
