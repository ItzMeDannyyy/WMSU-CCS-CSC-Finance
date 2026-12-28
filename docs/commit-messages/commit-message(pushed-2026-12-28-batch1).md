feat: post-mvp security guardrails, academic period enum, collector scoping, per-table sql, and ui polish

### Added
- [Security / Fees] Two-layer Finance Head (`FINANCE_ADMIN`) password confirmation for creating fee categories: `POST /api/fees/verify-password`, `apps/api/src/services/feeConfirmation.service.ts` (5-minute single-use session-bound SHA-256 tokens revoked on logout), `feePasswordConfirmRateLimiter`, `PASSWORD_CONFIRMATION_REQUIRED` / `INVALID_CONFIRMATION_PASSWORD` (`403`) error codes, and `apps/officer-desktop/src/components/PasswordConfirmModal.tsx` (pre-modal gate + `z-[60]` submit-time anti-bypass guardrail)
- [Security / Collectors] Fee-scoped `COUNCIL_COLLECTOR` assignments via new `officer_fee_assignments` table (`apps/api/src/db/migrations/0002_officer_fee_assignments.sql`, backfilling `csc_fee_collector`, `gender_club_collector`, and `venom_pub_collector`), required **Assigned Fee Category** dropdown in `OfficerFormModal.tsx`, **Assigned Fee** column in `OfficersPage.tsx`, server-side `403 FORBIDDEN` enforcement in `payment.service.ts`, and scope banner + `Restricted` locked rows in `CollectPage.tsx` / `StudentFeeChecklist.tsx`
- [Schema / Enum] PostgreSQL `academic_period` ENUM (`'1st Sem'`, `'2nd Sem'`) migration (`apps/api/src/db/migrations/0001_academic_period_enum.sql`), Drizzle `pgEnum` in `schema.ts`, `@csc/shared` `ACADEMIC_PERIODS` / `academicPeriodSchema` / `isAcademicPeriod`, direct `eq(...)` comparisons across all API services, and `1st Sem`/`2nd Sem` dropdowns across Officer Desktop and Student Portal
- [Database / SQL] Standalone idempotent per-table DDL files under `apps/api/src/db/tables/*_table.sql` (7 files) and manual per-table SQL seed files under `apps/api/src/db/seeds/*.sql` (7 files, including 60 fictional WMSU students)
- [Rules] Added `AGENTS.md` enforcing no programmatic seeding scripts and named officer accounts only

### Changed
- [UI] MLP visual polish across `apps/officer-desktop` and `apps/student-portal` layouts, forms, cards, and print slip views
- [DB Verify] Updated `apps/api/src/db/verify-schema.ts` to verify `academic_period` enum labels and `idx_officer_fee_assignments_fee_category_id`
- [Docs] Synchronized `SPEC.md` with all post-MVP security, schema, API, and folder structure updates

### Removed
- [Cleanup] Deleted `apps/api/src/db/seed-admin.ts`, removed `seed:admin` scripts from `package.json` and `apps/api/package.json`, and removed `INITIAL_ADMIN_*` placeholders from `apps/api/.env.example`

### Verification
- `oxlint --deny-warnings -c .oxlintrc.json packages apps` passed (`0 warnings, 0 errors`, 74 files, 115 rules)
- `pnpm -r --if-present typecheck` passed (`4/4` workspace packages)
- `pnpm build` passed (`@csc/shared`, `@csc/api`, `@csc/officer-desktop`, `@csc/student-portal`)
- `cargo check --manifest-path apps/officer-desktop/src-tauri/Cargo.toml` passed
- `cargo test --manifest-path apps/officer-desktop/src-tauri/Cargo.toml` passed (`0 failed`)
