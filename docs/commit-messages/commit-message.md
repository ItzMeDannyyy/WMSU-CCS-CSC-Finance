feat(security): add WMSU officer profile validation, Finance Head seed, and password-gated mutations

### Added
- [DB / Migrations] Added `0004_officer_profile_fields.sql` (nullable `student_id` & `school_email` columns + partial unique indexes `ux_officers_student_id`, `ux_officers_school_email`) and `0005_officer_format_checks.sql` (`officers_student_id_format_check` & `officers_school_email_format_check`), registered in `meta/_journal.json`, `schema.ts`, `tables/officers_table.sql`, and `verify-schema.ts`
- [Shared / Validation] Exported `WMSU_STUDENT_ID_REGEX` (`^\d{4}-\d{5}$`), `WMSU_SCHOOL_EMAIL_REGEX` (`^hz\d{9}@wmsu\.edu\.ph$/i`), `wmsuStudentIdSchema`, and `wmsuSchoolEmailSchema` in `packages/shared/src/schemas/common.schema.ts`; added `confirmationToken` support and form input types across fee, officer, payment, and student update/void schemas plus `verifyAdminPasswordSchema`
- [API / Auth] Added `POST /api/auth/verify-password` (`requireOfficer`, `requireAdmin`, `feePasswordConfirmRateLimiter`) and generalized `feeConfirmation.service.ts` (`verifyAdminActionPassword`, `assertAdminConfirmationTokenValid`, `consumeAdminConfirmationToken`)

### Changed
- [Seed / Finance Head] Updated `apps/api/src/db/seeds/officers.sql` with `csc_dan` (`Danny D.P. Dinglasa Jr.`, `2023-00349`, `hz202300349@wmsu.edu.ph`, bcrypt cost-12 hash)
- [Auth & Officers] Enabled sign-in by either `schoolEmail` or `username` in `auth.service.ts` and `LoginPage.tsx`; persisted/validated unique `studentId` and `schoolEmail` in `officer.service.ts`, `OfficerFormModal.tsx` (with strict format validation & hints), and `OfficersPage.tsx`
- [Security / Password Confirmation] Enforced single-use session-bound `confirmationToken` on `PATCH /api/fees/:id`, `PATCH /api/officers/:id`, `POST /api/payments/:id/void`, and `PATCH /api/students/:id` (consumed strictly after DB mutation succeeds), and generalized `PasswordConfirmModal.tsx` (`tone`, `confirmLabel`, `description`, `z-[70]`) across `FeesPage.tsx`/`FeeFormModal.tsx`, `OfficersPage.tsx`/`OfficerFormModal.tsx`, `CollectPage.tsx`/`VoidPaymentModal.tsx`, and `StudentsPage.tsx`/`StudentFormModal.tsx`

### Verification
- `oxlint --deny-warnings -c .oxlintrc.json packages apps` passed (`0 warnings, 0 errors`, 91 files, 115 rules)
- `pnpm -r --if-present typecheck` passed (`4/4` workspace packages)
- `pnpm build` passed (`@csc/shared`, `@csc/api`, `@csc/officer-desktop`, `@csc/student-portal`)
