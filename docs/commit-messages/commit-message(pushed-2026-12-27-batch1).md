chore: phase 5 mvp diff cleanup and spec sync (DONE MVP)

### Removed
- [Desktop] Deleted orphaned Slice 1 placeholder `apps/officer-desktop/src/pages/SlicePlaceholderPage.tsx` (zero references)
- [API] Deleted leftover dev-only credential seed `apps/api/src/db/seed-dev-admin.sql` (superseded by env-driven `apps/api/src/db/seed-admin.ts`)
- [Desktop] Removed unused `HealthResponse` import and unused helpers `getApiBaseUrl()` / `getHealthApi()` from `apps/officer-desktop/src/api/client.ts`
- [Scripts] Removed unused `$fee2PayId` variable assignment in `scripts/verify-api.ps1`

### Changed
- [Git] Added `.tmp-verify-api/` to `.gitignore` so interrupted API regression runs cannot leave untracked temp artifacts
- [Docs] Synchronized `SPEC.md` header status (Phase 5 Complete / MVP Synchronized), `GET /api/slips/student/:id` (`filters: { academicPeriod, batchId }`), `POST /api/portal/lookup` (`generatedAtUtc`), and Section 5 `apps/api/src/db/` entries (`migrate.ts`, `verify-schema.ts`)

### Milestone & Verification
- Completed **DONE MVP** across Slices 0–8 with zero suppressions, zero debug logs, zero emojis, and `.env` secrets properly gitignored
- `pnpm lint` passed (`0 warnings, 0 errors`, 73 files, 115 rules)
- `pnpm typecheck` passed (`4/4` workspace packages)
- `pnpm build` passed (`@csc/shared`, `@csc/api`, `@csc/officer-desktop`, `@csc/student-portal`)
- `cargo check` and `cargo test` passed (`apps/officer-desktop/src-tauri/Cargo.toml`)
- `scripts/verify-api.ps1` passed (`35 passed, 0 failed`, exit `0`)
