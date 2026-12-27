feat: slice 1 officer authentication and sessions

### Added
- [Shared] `packages/shared/src/schemas/auth.schema.ts` with `loginRequestSchema`, `LoginResponse`, `AuthMeResponse`, and `LogoutResponse` DTO contracts
- [API] Idempotent `seed-admin.ts` script with production placeholder-password guard (`NODE_ENV=production`)
- [API] `rateLimit.ts` (`loginRateLimiter` & `portalRateLimiter`) with `skipSuccessfulRequests: true` and JSON `429 RATE_LIMITED` handler
- [API] `auth.service.ts` with constant-time dummy-hash `bcryptjs.compare`, generic login `401 UNAUTHORIZED`, SHA-256 hashed opaque session tokens, live `officer_sessions` + `officers` join (`401 ACCOUNT_DEACTIVATED`), and session revocation on logout
- [API] `requireAuth.ts` (`requireOfficer`, `requireAdmin`) and `auth.routes.ts` (`POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`)
- [Desktop] `api/client.ts` typed Bearer-token client with global `401` auto-logout handler, `hooks/useOfficerAuth.tsx`, `components/AuthGuard.tsx` (`RequireAuth` + `RequireAdmin`), `components/AppShell.tsx` role-scoped sidebar, `pages/LoginPage.tsx` (all 5 states, `isPending` submit lock, Lucide icons only), and `pages/SlicePlaceholderPage.tsx`

### Changed
- [Root/API] Added `seed:admin` script to root and `apps/api/package.json`; mounted `/api/auth` router in `apps/api/src/index.ts`
- [Desktop] Added `react-router-dom` v7 and wired `/login` plus role-guarded routes in `apps/officer-desktop/src/App.tsx`

### Testing & Verification
- [DB] `pnpm seed:admin` verified idempotent (1st run seeded `csc_treasurer`, 2nd run skipped)
- [Static] `pnpm build` (4/4), `pnpm typecheck` (4/4), `pnpm lint` (0 warnings, 0 errors, 32 files, 115 rules), and emoji scan (`EMOJI_HITS=0`) passed with zero suppressions
- [API] Real `curl.exe` verification passed 9/9 cases (empty login `400`, bad password `401`, unknown user identical `401`, valid login `200` without `password_hash`, `/me` no token `401`, `/me` valid `200`, logout no token `401`, logout valid `200`, `/me` revoked token `401`)
- [UI] Verified Officer Desktop `/login` served HTTP `200` on locked port `1420`
