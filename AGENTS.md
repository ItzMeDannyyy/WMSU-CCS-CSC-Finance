# Project Rules — WMSU-CCS-CSC-Finance

These rules apply to all agents and contributors working in this repository.

## 1. No Seeding Scripts
- Never create, add, or run programmatic database seeding scripts (TypeScript, JavaScript, PowerShell, or `package.json` `seed:*` scripts).
- Any reference or bootstrap data intended for manual loading must be stored strictly as standalone `.sql` files under `apps/api/src/db/seeds/` (e.g., `students.sql`, `officers.sql`).
- Do not execute seed `.sql` files automatically; only run them via `psql` when explicitly requested by the user.

## 2. Named Officer Accounts Only (No Generic or Regression Collectors)
- Never create or leave generic/test collector accounts such as `"Regression Collector"` or `verify_rv*` users in the database.
- All fee collections displayed in the Student Portal and Officer Desktop must be attributed to properly named officer accounts:
  - `Paolo Gregory Eubang` (`gender_club_collector` — Gender Club Fee)
  - `Francis John Mirayalangkosaase` (`csc_fee_collector` — CSC Fee)
  - `Paolo Amensantos` (`venom_pub_collector` — Venom Publication Fee)
- Do not run regression/verification scripts (such as `scripts/verify-api.ps1`) against the live working database; use an isolated test database if automated API verification is ever needed.
