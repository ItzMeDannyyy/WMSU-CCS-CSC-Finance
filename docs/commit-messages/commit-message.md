feat: slice 3 individual fee category management

### Added
- [Shared] `parsePesosToCentavos` exact integer-string parser in `packages/shared/src/money.ts` and `packages/shared/src/schemas/fee.schema.ts` (`createFeeSchema`, `updateFeeSchema`, `listFeesQuerySchema`, DTO types) finalized before Slice 3B & UI
- [API] `fee.service.ts` and `fee.routes.ts` (`GET /api/fees` for any active officer; `POST /api/fees` and `PATCH /api/fees/:id` restricted to `FINANCE_ADMIN`) with case/whitespace-insensitive duplicate checks, transactional `FOR UPDATE` edits, non-empty `PATCH` validation, and `FEE_CREATED` / `FEE_UPDATED` audit logging
- [Desktop] `pages/FeesPage.tsx` (all 5 UI states, academic period filter, inactive toggle, PHP formatting, per-row `isPending` lock) and `components/FeeFormModal.tsx` (Create & Edit with `BC-02` snapshot notice, `Escape` dismissal, inline field errors, Lucide icons only)

### Changed
- [API] Mounted `/api/fees` in `apps/api/src/index.ts`
- [Desktop] Added `listFeesApi`, `createFeeApi`, and `updateFeeApi` to `apps/officer-desktop/src/api/client.ts`; wired `/fees` to `<FeesPage />` in `App.tsx`

### Testing & Verification
- [Static] `pnpm build` (4/4), `pnpm typecheck` (4/4), `pnpm lint` (0 warnings, 0 errors, 42 files, 115 rules), and emoji scan (`EMOJI_HITS=0`) passed with zero suppressions
- [API] Real `curl.exe` verification passed 16/16 cases across Slice 3A & 3B (unauth `401`, admin create `201`, zero/negative amount `400`, case/whitespace duplicate `409`, collector create/patch `403`, collector list `200`, invalid `includeInactive` `400`, malformed UUID `400`, missing ID `404`, empty `{}` `400`, admin patch `200`, inactive visibility filter) and verified `FEE_CREATED` + `FEE_UPDATED` audit logs
- [UI] Verified Officer Desktop `/fees` served HTTP `200` on locked port `1420`
