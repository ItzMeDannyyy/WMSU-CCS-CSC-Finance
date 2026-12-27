feat: slice 8 student self-service payment portal

### Added
- [Shared] `packages/shared/src/schemas/portal.schema.ts` (`portalLookupRequestSchema` normalizing `studentId` & `schoolEmail`, `PortalFeeStatusItem`, `PortalLookupResponse` strictly omitting internal UUIDs and voided data)
- [API] `portal.service.ts` (strictly `PAID`-only queries, retains student's already-`PAID` inactive fees, never leaks `students.id` UUID, `VOIDED` rows, or `void_reason`, generic `401 STUDENT_LOOKUP_FAILED` parity) and `portal.routes.ts` (`POST /api/portal/lookup` protected by `portalRateLimiter` with `skipSuccessfulRequests: true`)
- [Portal] Mobile-first `apps/student-portal` UI: `api/client.ts`, `StudentStatusCard.tsx` (period filter, total paid, itemized `PAID`/`UNPAID`), `PortalSlipView.tsx` (print/PDF personal slip), and `PortalLookupPage.tsx` (all 5 UI states, `isPending` lock, Lucide icons only)
- [Scripts] Repeatable full-MVP regression script `scripts/verify-api.ps1` testing Slices 0–8 via real `curl.exe` calls with automatic ephemeral test-data cleanup

### Changed
- [API] Mounted `/api/portal` in `apps/api/src/index.ts`
- [Portal] Added `@media print` rules in `apps/student-portal/src/index.css`; replaced walking-skeleton `App.tsx` with `<PortalLookupPage />`

### Testing & Verification
- [Static] `pnpm build` (4/4), `pnpm typecheck` (4/4), `pnpm lint` (0 warnings, 0 errors, 74 files, 115 rules), and dual-app emoji scan (`EMOJI_HITS=0`) passed with zero suppressions
- [API] Repeatable `scripts/verify-api.ps1` passed **35/35** assertions (exit code `0`) covering Health/404, Auth, Officers, Fees, Students/CSV Import, Payments/Void, Audit Summary/Logs, Slips, and Portal Lookup (malformed email `400`, normalized lookup `200` retaining inactive paid fee without UUID/`VOIDED`/`void_reason`, non-enumerating `401` parity, and `429 RATE_LIMITED`)
- [UI] Verified Student Web Portal served HTTP `200` on locked port `5173`
