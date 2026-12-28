-- Seed data: Officer sessions (intentionally empty).
-- Target table: "officer_sessions"
--
-- Notes:
--   - "officer_sessions" stores ephemeral SHA-256 hashed bearer tokens generated
--     dynamically by POST /api/auth/login and revoked on logout or expiry.
--   - Do not pre-seed static session tokens in version control.
--   - This file is kept so every database table has a dedicated .sql file and runs
--     cleanly as a no-op with psql.
--
-- Example import command:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f apps/api/src/db/seeds/officer_sessions.sql

SELECT 0 AS officer_sessions_seeded;
