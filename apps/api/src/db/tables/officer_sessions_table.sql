-- Table DDL: "officer_sessions"
-- Stores SHA-256 hashed bearer tokens for authenticated officer sessions.
--
-- Dependencies:
--   - officers_table.sql
--
-- Example command:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f apps/api/src/db/tables/officer_sessions_table.sql

CREATE TABLE IF NOT EXISTS "officer_sessions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "officer_id" uuid NOT NULL REFERENCES "officers"("id") ON DELETE cascade,
  "token_hash" varchar(64) NOT NULL UNIQUE,
  "expires_at" timestamp with time zone NOT NULL,
  "revoked_at" timestamp with time zone,
  "locked_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS "idx_officer_sessions_officer_id"
  ON "officer_sessions" ("officer_id");
