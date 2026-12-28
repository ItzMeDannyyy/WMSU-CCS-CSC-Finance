-- Table DDL: "officer_fee_assignments"
-- Maps each COUNCIL_COLLECTOR officer to a single assigned fee category.
--
-- Dependencies:
--   - officers_table.sql
--   - fee_categories_table.sql
--
-- Example command:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f apps/api/src/db/tables/officer_fee_assignments_table.sql

CREATE TABLE IF NOT EXISTS "officer_fee_assignments" (
  "officer_id" uuid PRIMARY KEY NOT NULL REFERENCES "officers"("id") ON DELETE cascade,
  "fee_category_id" uuid NOT NULL REFERENCES "fee_categories"("id") ON DELETE restrict,
  "assigned_by_officer_id" uuid REFERENCES "officers"("id") ON DELETE restrict,
  "assigned_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS "idx_officer_fee_assignments_fee_category_id"
  ON "officer_fee_assignments" ("fee_category_id");
