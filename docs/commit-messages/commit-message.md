feat(desktop): convert collection workspace to shadcn table with alert-dialog payment confirmation

### Added
- [UI Setup] Configured shadcn/ui in `apps/officer-desktop`: `@/*` alias in `tsconfig.json` and `vite.config.ts`, `components.json`, `src/lib/utils.ts` (`clsx` + `tailwind-merge`), and Tailwind v4 semantic tokens in `src/index.css`
- [UI Components] Added shadcn `src/components/ui/table.tsx`, `src/components/ui/alert-dialog.tsx`, and `src/components/ui/button.tsx` via `pnpm dlx shadcn@latest add` (updated `cn` imports to `@/lib/utils`, added `class-variance-authority`, removed unused `cn` package)
- [Collection] Added `apps/officer-desktop/src/components/PaymentConfirmDialog.tsx` using shadcn `AlertDialog` for single-fee (`COUNCIL_COLLECTOR` / filtered admin) and batch (`FINANCE_ADMIN` all-fees) payment confirmation, receipt preview, slip link, and void trigger

### Changed
- [Collection] Refactored `apps/officer-desktop/src/pages/CollectPage.tsx` to a tabular shadcn `<Table>` with **Full Name**, **Student ID**, **Email**, **Payment Status (`<Fee>`)**, and **Slip** columns, row-click and keyboard (`Enter`/`Space`) modal trigger, `PAGE_SIZE = 50` pagination, dismissible receipt banner, and **Fee Category** filter for admins

### Removed
- [Cleanup] Deleted unused `apps/officer-desktop/src/components/StudentFeeChecklist.tsx`

### Verification
- `pnpm lint` passed (`0 warnings, 0 errors`, 78 files, 115 rules)
- `pnpm typecheck` passed (`4/4` workspace packages)
- `pnpm build` passed (`@csc/shared`, `@csc/api`, `@csc/officer-desktop`, `@csc/student-portal`)
