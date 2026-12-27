feat: slice 5 atomic fee collection and payment voiding

### Added
- [Shared] `packages/shared/src/schemas/payment.schema.ts` (`createPaymentsSchema` rejecting duplicate `feeCategoryIds`, `voidPaymentSchema`, `PaymentRecord`, DTO types)
- [API] `payment.service.ts` and `payment.routes.ts` (`POST /api/payments` for active officers, `POST /api/payments/:id/void` restricted to `FINANCE_ADMIN`, zero `DELETE` routes)
- [API] Single-transaction atomic batch checkout with `Asia/Manila`-year sequential control numbers (`payment_control_seq`), frozen fee snapshots (`BC-02`), inactive fee rejection (`400`), PG `23505` -> `409 DUPLICATE_PAYMENT`, atomic conditional `UPDATE ... WHERE status = 'PAID'` voiding, and `PAYMENT_RECORDED` / `PAYMENT_VOIDED` audit logs
- [Desktop] `CollectPage.tsx` (all 5 UI states, search + period filter), `StudentFeeChecklist.tsx` (keyboard-navigable `Tab`/`Space`/`Enter`, per-fee `PAID`/`UNPAID` itemization, `isPending` lock, Admin-only Void trigger, Print/Save Slip link), and `VoidPaymentModal.tsx` (`Escape` dismiss, mandatory reason, Lucide icons only)

### Changed
- [API] Mounted `/api/payments` in `apps/api/src/index.ts`
- [Desktop] Added `recordPaymentsApi` and `voidPaymentApi` to `apps/officer-desktop/src/api/client.ts`; wired `/collect` to `<CollectPage />` and added `/slips/student/:id` placeholder for Slice 7 in `App.tsx`

### Testing & Verification
- [Static] `pnpm build` (4/4), `pnpm typecheck` (4/4), `pnpm lint` (0 warnings, 0 errors, 55 files, 115 rules), and emoji scan (`EMOJI_HITS=0`) passed with zero suppressions
- [API] Real `curl.exe` verification passed 14/14 cases (`POST` 201 with `CSC-2026-000001`, duplicate `409 DUPLICATE_PAYMENT`, inactive fee `400`, duplicate UUIDs `400`, unknown student `404`, mixed batch atomic rollback `409`, `BC-02` frozen snapshot `15000` after fee price edit to `25000`, collector void `403`, short reason `400`, bad UUID `400`, missing payment `404`, admin void `200`, double-void `409`, re-pay after void `201` with `CSC-2026-000002` and `25000`); ephemeral test rows cleaned up
- [UI] Verified Officer Desktop `/collect` served HTTP `200` on locked port `1420`
