-- Seed data: Assign the 3 named Council Collectors to their respective 1st Sem fee categories.
-- Target table: "officer_fee_assignments"
--
-- Dependencies:
--   - Import officers.sql and fee_categories.sql first.
--
-- Assignments:
--   1. csc_fee_collector     -> CSC Fee (1st Sem)
--   2. gender_club_collector -> Gender Club Fee (1st Sem)
--   3. venom_pub_collector   -> Venom Publication Fee (1st Sem)
--
-- Note: Re-running safely skips any officer that already has an assignment.
--
-- Example import command:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f apps/api/src/db/seeds/officer_fee_assignments.sql

INSERT INTO "officer_fee_assignments" (
  "officer_id",
  "fee_category_id",
  "assigned_by_officer_id"
)
SELECT
  o."id",
  fc."id",
  admin."id"
FROM (
  VALUES
    ('csc_fee_collector', 'CSC Fee', '1st Sem'),
    ('gender_club_collector', 'Gender Club Fee', '1st Sem'),
    ('venom_pub_collector', 'Venom Publication Fee', '1st Sem')
) AS v("username", "fee_name", "academic_period")
INNER JOIN "officers" AS o
  ON o."username" = v."username"
INNER JOIN "fee_categories" AS fc
  ON lower(trim(fc."name")) = lower(trim(v."fee_name"))
 AND fc."academic_period" = v."academic_period"::"academic_period"
LEFT JOIN "officers" AS admin
  ON admin."username" = 'csc_dan'
ON CONFLICT ("officer_id") DO NOTHING;
