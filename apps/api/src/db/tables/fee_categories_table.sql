-- Table DDL: "fee_categories"
-- Stores independent fixed-amount fee categories per academic period enum.
--
-- Dependencies:
--   - officers_table.sql
--
-- Example command:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f apps/api/src/db/tables/fee_categories_table.sql

DO $$ BEGIN
  CREATE TYPE "academic_period" AS ENUM ('1st Sem', '2nd Sem');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "fee_categories" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "name" varchar(120) NOT NULL,
  "academic_period" "academic_period" NOT NULL,
  "amount_centavos" integer NOT NULL,
  "is_active" boolean DEFAULT true NOT NULL,
  "created_by_officer_id" uuid NOT NULL REFERENCES "officers"("id") ON DELETE restrict,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "fee_categories_amount_positive_check" CHECK ("amount_centavos" > 0)
);

CREATE UNIQUE INDEX IF NOT EXISTS "ux_fee_categories_name_period"
  ON "fee_categories" (lower(trim("name")), "academic_period");
