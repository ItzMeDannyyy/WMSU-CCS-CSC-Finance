DO $$ BEGIN
  CREATE TYPE "academic_period" AS ENUM ('1st Sem', '2nd Sem');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DROP INDEX IF EXISTS "ux_fee_categories_name_period";
--> statement-breakpoint
ALTER TABLE "fee_categories"
  ALTER COLUMN "academic_period" TYPE "academic_period"
  USING (
    CASE
      WHEN lower(trim("academic_period"::text)) LIKE '%2nd%'
        OR lower(trim("academic_period"::text)) LIKE '%second%'
      THEN '2nd Sem'::"academic_period"
      ELSE '1st Sem'::"academic_period"
    END
  );
--> statement-breakpoint
ALTER TABLE "payments"
  ALTER COLUMN "academic_period_snapshot" TYPE "academic_period"
  USING (
    CASE
      WHEN lower(trim("academic_period_snapshot"::text)) LIKE '%2nd%'
        OR lower(trim("academic_period_snapshot"::text)) LIKE '%second%'
      THEN '2nd Sem'::"academic_period"
      ELSE '1st Sem'::"academic_period"
    END
  );
--> statement-breakpoint
UPDATE "audit_logs"
SET "metadata" = jsonb_set(
  "metadata",
  '{academicPeriod}',
  to_jsonb(
    CASE
      WHEN lower(trim("metadata"->>'academicPeriod')) LIKE '%2nd%'
        OR lower(trim("metadata"->>'academicPeriod')) LIKE '%second%'
      THEN '2nd Sem'::text
      ELSE '1st Sem'::text
    END
  )
)
WHERE "metadata" ? 'academicPeriod';
--> statement-breakpoint
DELETE FROM "fee_categories" AS fc
WHERE fc."id" IN (
  SELECT ranked."id"
  FROM (
    SELECT
      f."id",
      ROW_NUMBER() OVER (
        PARTITION BY lower(trim(f."name")), f."academic_period"
        ORDER BY
          (SELECT count(*) FROM "payments" p WHERE p."fee_category_id" = f."id") DESC,
          f."is_active" DESC,
          f."created_at" ASC,
          f."id" ASC
      ) AS rn
    FROM "fee_categories" AS f
  ) AS ranked
  WHERE ranked.rn > 1
)
AND NOT EXISTS (
  SELECT 1 FROM "payments" AS p WHERE p."fee_category_id" = fc."id"
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "ux_fee_categories_name_period"
  ON "fee_categories" (lower(trim("name")), "academic_period");
