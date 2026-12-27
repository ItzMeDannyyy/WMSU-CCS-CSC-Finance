feat: slice 6 automatic audit and reconciliation ledger

### Added
- [Shared] `packages/shared/src/schemas/audit.schema.ts` (`auditSummaryQuerySchema`, `auditLogsQuerySchema` with strict 9-event enum & pagination bounds, `AuditCategorySummary`, `AuditOfficerSummary`, `AuditTotals`, `AuditSummaryResponse`, `AuditLogsResponse`)
- [API] `audit.service.ts` (reusable `getAuditSummary` and `getAuditLogs` with `Asia/Manila` `UTC+8` inclusive date bounds, exact SQL `bigint` centavo sums, `unpaidCount`, inactive fee retention when payments exist) and `audit.routes.ts` (`GET /api/audit/summary`, `GET /api/audit/logs`)
- [Desktop] `CategorySummaryCards.tsx`, `AuditLogTable.tsx` (event-type filter, pagination, structured summaries), and `AuditPage.tsx` (all 5 UI states, Collector-safe officer filter sourced strictly from `GET /api/audit/summary` `officers[]` without calling `/api/officers`, Admin-only link to `/slips/audit-summary`, Lucide icons only)

### Changed
- [API] Mounted `/api/audit` in `apps/api/src/index.ts`
- [Desktop] Added `getAuditSummaryApi` and `getAuditLogsApi` to `apps/officer-desktop/src/api/client.ts`; wired `/audit` to `<AuditPage />` and added Admin-guarded `/slips/audit-summary` placeholder for Slice 7 in `App.tsx`

### Testing & Verification
- [Static] `pnpm build` (4/4), `pnpm typecheck` (4/4), `pnpm lint` (0 warnings, 0 errors, 61 files, 115 rules), and emoji scan (`EMOJI_HITS=0`) passed with zero suppressions
- [API] Real `curl.exe` verification passed 8/8 cases (summary unauth `401`, `from > to` `400`, exact centavo reconciliation with `unpaidCount` + `voidedCount` + inactive fee retention `200`, single-day `Asia/Manila` PHT early-morning capture `10000`, logs unauth `401`, invalid `eventType` `400`, `limit=500` `400`, newest-first logs `200`); ephemeral test rows cleaned up
- [UI] Confirmed zero references to `/api/officers` in `AuditPage.tsx`; verified Officer Desktop `/audit` served HTTP `200` on locked port `1420`
