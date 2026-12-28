CREATE TABLE IF NOT EXISTS "officer_fee_assignments" (
  "officer_id" uuid PRIMARY KEY NOT NULL REFERENCES "officers"("id") ON DELETE cascade,
  "fee_category_id" uuid NOT NULL REFERENCES "fee_categories"("id") ON DELETE restrict,
  "assigned_by_officer_id" uuid REFERENCES "officers"("id") ON DELETE restrict,
  "assigned_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_officer_fee_assignments_fee_category_id"
  ON "officer_fee_assignments" ("fee_category_id");
--> statement-breakpoint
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
