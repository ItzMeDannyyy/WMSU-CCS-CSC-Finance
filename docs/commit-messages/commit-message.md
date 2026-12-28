feat(security): add tamper-proof idle lock mode and update named collector profiles

### Added
- [Idle Lock / DB] Added `officer_sessions.locked_at` column via `apps/api/src/db/migrations/0003_session_idle_lock.sql` and registered in `meta/_journal.json`
- [Idle Lock / Shared] Added `SESSION_LOCKED` error code, `unlockSessionSchema` / `UnlockSessionRequest`, `SessionLockResponse`, and `isLocked` / `lockedAtUtc` on `AuthMeResponse`
- [Idle Lock / API] Added `POST /api/auth/lock` and `POST /api/auth/unlock` (`sessionUnlockRateLimiter`, returning `403 INVALID_CONFIRMATION_PASSWORD` on mismatch so sessions stay locked without logging out), `requireOfficerAllowLocked`, and `423 SESSION_LOCKED` enforcement in `requireOfficer` across all operational routes; revokes pending fee-create confirmation tokens on lock
- [Idle Lock / Desktop] Added `apps/officer-desktop/src/components/IdleLockScreen.tsx` (full-screen opaque non-interactive lock screen + shadcn `AlertDialog` password unlock triggered by `Ctrl + Shift + Alt + Enter`, guarded against `event.repeat`), workspace unmount & capture-phase lock shortcut in `AuthGuard.tsx`, server-synced lock state in `useOfficerAuth.tsx` / `client.ts`, and subtle sidebar shortcut hint in `AppShell.tsx`

### Changed
- [Database / DDL] Added `locked_at` to `apps/api/src/db/tables/officer_sessions_table.sql`
- [Officers / Seed & Rules] Updated named Council Collector profiles (`Paolo Gregory Eubang` — Gender Club Fee, `Francis John Mirayalangkosaase` — CSC Fee, `Paolo Amensantos` — Venom Publication Fee) in `apps/api/src/db/seeds/officers.sql`, `apps/api/src/db/seeds/payments.sql`, and `AGENTS.md`

### Verification
- `pnpm db:migrate` & `pnpm db:verify` passed cleanly
- Backend Idle Lock security checks passed (`login -> isLocked=false`, `lockSession -> isLocked=true`, wrong password -> `403 INVALID_CONFIRMATION_PASSWORD`, correct password -> `isLocked=false`, `officer_sessions_table.sql` verified)
- `pnpm lint` passed (`0 warnings, 0 errors`, 79 files, 115 rules)
- `pnpm typecheck` passed (`4/4` workspace packages)
- `pnpm build` passed (`@csc/shared`, `@csc/api`, `@csc/officer-desktop`, `@csc/student-portal`)
