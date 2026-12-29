ALTER TABLE "officers"
  ADD COLUMN IF NOT EXISTS "student_id" varchar(40),
  ADD COLUMN IF NOT EXISTS "school_email" varchar(255);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "ux_officers_student_id"
  ON "officers" ("student_id")
  WHERE "student_id" IS NOT NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "ux_officers_school_email"
  ON "officers" ("school_email")
  WHERE "school_email" IS NOT NULL;
