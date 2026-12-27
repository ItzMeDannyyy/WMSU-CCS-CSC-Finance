feat: slice 2 officer account and role management

### Added
- [Shared] `packages/shared/src/schemas/officer.schema.ts` finalizing `createOfficerSchema`, `updateOfficerSchema` (non-empty `PATCH` refinement), and officer DTO types before parallel Slice 2B + UI work
- [API] `officer.service.ts` and `officer.routes.ts` (`GET /api/officers`, `POST /api/officers`, `PATCH /api/officers/:id`) strictly guarded by `requireOfficer` + `requireAdmin`
- [API] Transactional `FOR UPDATE` guards blocking self-deactivation, self-demotion, and last-active-`FINANCE_ADMIN` removal; automatic `officer_sessions` revocation on deactivation or password reset; secret-free `OFFICER_CREATED` / `OFFICER_UPDATED` audit logging
- [Desktop] `pages/OfficersPage.tsx` (all 5 UI states, role/status badges, per-row `isPending` lock, self-deactivation disabled) and `components/OfficerFormModal.tsx` (Create & Edit/Reset Password, `Escape` dismissal, inline field errors, Lucide icons only)

### Changed
- [API] Mounted `/api/officers` in `apps/api/src/index.ts`
- [Desktop] Added `listOfficersApi`, `createOfficerApi`, and `updateOfficerApi` to `apps/officer-desktop/src/api/client.ts`; wired `/officers` to `<OfficersPage />` in `App.tsx`

### Fixed
- [API/Auth] Reordered `authenticateBearerToken` in `auth.service.ts` so deactivated officers return `401 ACCOUNT_DEACTIVATED` rather than `401 UNAUTHORIZED` even though deactivation revokes active sessions

### Testing & Verification
- [Static] `pnpm build` (4/4), `pnpm typecheck` (4/4), `pnpm lint` (0 warnings, 0 errors, 37 files, 115 rules), and emoji scan (`EMOJI_HITS=0`) passed with zero suppressions
- [API] Real `curl.exe` verification passed 15/15 cases across Slice 2A & 2B (unauth `401`, admin create `201`, admin list `200`, duplicate `409`, collector `403`, bad UUID `400`, missing ID `404`, empty `{}` `400`, self-deactivate `400`, self-demote `400`, password-reset revocation `401 UNAUTHORIZED`, deactivation revocation `401 ACCOUNT_DEACTIVATED`, deactivated login generic `401 UNAUTHORIZED`, zero `password_hash` leaks, zero secret leaks in `audit_logs`)
- [UI] Verified Officer Desktop `/officers` served HTTP `200` on locked port `1420`
