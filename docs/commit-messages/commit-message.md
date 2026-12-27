chore: slice 0 monorepo and database bootstrap

### Added
- [Docs] Approved `REQUIREMENTS.md` and Phase 3 audited/patched `SPEC.md` (`EC-01`..`EC-11`)
- [Root] Initialized `pnpm` workspace monorepo (`packages/*`, `apps/*`), `tsconfig.base.json`, `.oxlintrc.json`, `.gitignore`, and `docs/commit-messages/commit-message.md`
- [Shared] `@csc/shared` locked to `zod@3.x` with integer-centavo PHP formatting (`money.ts`), `Asia/Manila` date/year/bound helpers (`time.ts`), error envelope types (`errors.ts`), and shared schemas (`common.schema.ts`)
- [API] `@csc/api` Express 5 server with strict `CORS_ORIGINS` allowlist, Zod-validated env loader, deterministic JSON `errorHandler`, `GET /api/health`, full Drizzle schema (`schema.ts`), initial SQL migration (`0000_initial_schema.sql`), migrator (`migrate.ts`), and catalog verifier (`verify-schema.ts`)
- [Desktop] `@csc/officer-desktop` React 19 + Vite (`port: 1420, strictPort: true`) + Tailwind v4 + `lucide-react` shell and Tauri v2 Rust shell (`src-tauri/`) with strict CSP and Windows icons
- [Portal] `@csc/student-portal` mobile-first React 19 + Vite (`port: 5173, strictPort: true`) + Tailwind v4 + `lucide-react` shell

### Testing & Verification
- [Static] `pnpm build` (4/4 packages), `pnpm typecheck` (4/4 packages), `pnpm lint` (0 warnings, 0 errors, 20 files, 115 rules), and `cargo check` (exit 0 in 10.89s) passed with zero suppressions
- [DB] `pnpm db:migrate` applied `0000_initial_schema.sql` cleanly; `pnpm db:verify` confirmed `payment_control_seq`, all 5 required indexes (incl. `ux_fee_categories_name_period` and partial unique `ux_payments_active_student_fee`), and all 5 required `CHECK` constraints (incl. `payments_void_integrity_check`)
- [API] Real `curl.exe` verification passed 4/4 cases (`GET /api/health` 200, `GET /api/nonexistent` 404 `NOT_FOUND`, allowed CORS preflight 204 with `Authorization` header, disallowed CORS preflight omitting `Access-Control-Allow-Origin`)
- [UI] Both Vite dev shells verified serving HTTP 200 on locked ports `1420` and `5173`
