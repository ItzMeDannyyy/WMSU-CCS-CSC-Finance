DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'officers_student_id_format_check'
  ) THEN
    ALTER TABLE "officers"
      ADD CONSTRAINT "officers_student_id_format_check"
      CHECK ("student_id" IS NULL OR "student_id" ~ '^\d{4}-\d{5}$');
  END IF;
END $$;
--> statement-breakpoint
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'officers_school_email_format_check'
  ) THEN
    ALTER TABLE "officers"
      ADD CONSTRAINT "officers_school_email_format_check"
      CHECK ("school_email" IS NULL OR "school_email" ~ '^hz\d{9}@wmsu\.edu\.ph$');
  END IF;
END $$;
