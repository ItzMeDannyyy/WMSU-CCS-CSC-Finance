CREATE SEQUENCE IF NOT EXISTS "payment_control_seq" START WITH 1 INCREMENT BY 1;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "officers" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "username" varchar(64) NOT NULL UNIQUE,
  "full_name" varchar(120) NOT NULL,
  "password_hash" varchar(255) NOT NULL,
  "role" varchar(32) NOT NULL,
  "is_active" boolean DEFAULT true NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "officers_role_check" CHECK ("role" IN ('COUNCIL_COLLECTOR', 'FINANCE_ADMIN'))
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "officer_sessions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "officer_id" uuid NOT NULL REFERENCES "officers"("id") ON DELETE cascade,
  "token_hash" varchar(64) NOT NULL UNIQUE,
  "expires_at" timestamp with time zone NOT NULL,
  "revoked_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_officer_sessions_officer_id" ON "officer_sessions" ("officer_id");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "students" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "student_id" varchar(40) NOT NULL UNIQUE,
  "full_name" varchar(160) NOT NULL,
  "school_email" varchar(255) NOT NULL UNIQUE,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_students_lower_full_name" ON "students" (lower("full_name"));
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "fee_categories" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "name" varchar(120) NOT NULL,
  "academic_period" varchar(64) NOT NULL,
  "amount_centavos" integer NOT NULL,
  "is_active" boolean DEFAULT true NOT NULL,
  "created_by_officer_id" uuid NOT NULL REFERENCES "officers"("id") ON DELETE restrict,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "fee_categories_amount_positive_check" CHECK ("amount_centavos" > 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "ux_fee_categories_name_period"
  ON "fee_categories" (lower(trim("name")), lower(trim("academic_period")));
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "payments" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "control_number" varchar(32) NOT NULL UNIQUE,
  "batch_id" uuid NOT NULL,
  "student_id" uuid NOT NULL REFERENCES "students"("id") ON DELETE restrict,
  "fee_category_id" uuid NOT NULL REFERENCES "fee_categories"("id") ON DELETE restrict,
  "fee_name_snapshot" varchar(120) NOT NULL,
  "academic_period_snapshot" varchar(64) NOT NULL,
  "amount_centavos" integer NOT NULL,
  "status" varchar(16) DEFAULT 'PAID' NOT NULL,
  "collected_by_officer_id" uuid NOT NULL REFERENCES "officers"("id") ON DELETE restrict,
  "paid_at" timestamp with time zone DEFAULT now() NOT NULL,
  "voided_by_officer_id" uuid REFERENCES "officers"("id") ON DELETE restrict,
  "voided_at" timestamp with time zone,
  "void_reason" varchar(500),
  CONSTRAINT "payments_amount_positive_check" CHECK ("amount_centavos" > 0),
  CONSTRAINT "payments_status_check" CHECK ("status" IN ('PAID', 'VOIDED')),
  CONSTRAINT "payments_void_integrity_check" CHECK (
    ("status" = 'PAID' AND "voided_by_officer_id" IS NULL AND "voided_at" IS NULL AND "void_reason" IS NULL)
    OR
    ("status" = 'VOIDED' AND "voided_by_officer_id" IS NOT NULL AND "voided_at" IS NOT NULL AND char_length(trim("void_reason")) >= 5)
  )
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_payments_batch_id" ON "payments" ("batch_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_payments_student_id" ON "payments" ("student_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_payments_fee_category_id" ON "payments" ("fee_category_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_payments_collected_by_officer_id" ON "payments" ("collected_by_officer_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_payments_paid_at" ON "payments" ("paid_at");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "ux_payments_active_student_fee"
  ON "payments" ("student_id", "fee_category_id")
  WHERE "status" = 'PAID';
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "audit_logs" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "event_type" varchar(48) NOT NULL,
  "entity_type" varchar(32) NOT NULL,
  "entity_id" uuid,
  "actor_officer_id" uuid NOT NULL REFERENCES "officers"("id") ON DELETE restrict,
  "metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_audit_logs_created_at_desc" ON "audit_logs" ("created_at" DESC);
