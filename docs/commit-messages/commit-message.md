feat: slice 7 student and audited collection slips

### Added
- [Shared] `packages/shared/src/schemas/slip.schema.ts` (`studentSlipQuerySchema`, `StudentSlipResponse`, `AuditSummarySlipResponse`, signatory types)
- [API] `slip.service.ts` (`getStudentSlip` returning `200` empty `items: []` for students with zero paid fees and retaining already-`PAID` inactive fees; `getAuditSummarySlip` reusing `getAuditSummary` for exact-centavo reconciliation with `AUD-YYYYMMDD-XXXXXX` report numbers and 3 signatories) and `slip.routes.ts` (`GET /api/slips/student/:id`, Admin-only `GET /api/slips/audit-summary`)
- [Desktop] `StudentSlipView.tsx`, `AuditSummarySlipView.tsx`, and `SlipPrintPage.tsx` (all 5 UI states, Print/Save PDF button via `window.print()`, Lucide icons only)

### Changed
- [API] Mounted `/api/slips` in `apps/api/src/index.ts`
- [Desktop] Added `@media print` rules in `index.css`; added `print:hidden` to sidebar and notice banner in `AppShell.tsx`; added `getStudentSlipApi` and `getAuditSummarySlipApi` to `client.ts`; wired `/slips/student/:id` and `/slips/audit-summary` in `App.tsx`

### Testing & Verification
- [Static] `pnpm build` (4/4), `pnpm typecheck` (4/4), `pnpm lint` (0 warnings, 0 errors, 67 files, 115 rules), and emoji scan (`EMOJI_HITS=0`) passed with zero suppressions
- [API] Real `curl.exe` verification passed 9/9 cases (unauth `401`, bad UUID `400`, bad `batchId` `400`, missing student `404`, student slip `200` with 2 items incl. inactive fee & `25000`, unpaid student `200` `items: []`, collector audit slip `403`, admin `from > to` `400`, admin audit slip reconciling exact centavo `25000` with `GET /api/audit/summary` + 3 signatories); ephemeral test rows cleaned up
- [UI] Verified Officer Desktop `/slips/audit-summary` returned HTTP `200` on port `1420` (already running with `strictPort: true`)
