-- LOCAL DEVELOPMENT TEST SEED ONLY — DO NOT RUN IN PRODUCTION
-- Seeds test Finance Head officer account:
--   username: csc_dan
--   password: password123
--   role:     FINANCE_ADMIN
--
-- Re-run manually with psql:
--   psql -U csc_dan -d wmsu_ccs_csc_finance -f apps/api/src/db/seed-dev-admin.sql

INSERT INTO "officers" ("username", "full_name", "password_hash", "role", "is_active")
VALUES (
  'csc_dan',
  'CSC Finance Head',
  '$2b$12$Nx8P4yjfpxVEhz52iqEoRulVdgqDNWhYrYJeGCsRQh9PXCCcH0MDe',
  'FINANCE_ADMIN',
  true
)
ON CONFLICT ("username") DO UPDATE SET
  "full_name" = EXCLUDED."full_name",
  "password_hash" = EXCLUDED."password_hash",
  "role" = 'FINANCE_ADMIN',
  "is_active" = true,
  "updated_at" = now();
