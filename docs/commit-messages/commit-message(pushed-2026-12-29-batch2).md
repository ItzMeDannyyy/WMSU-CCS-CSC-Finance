feat(ui): add shadcn selects, date range picker, action toasts, and responsive officers table

### Added
- [Desktop / Toast] Installed shadcn Radix toast (`src/components/ui/toast.tsx`, `src/components/ui/toaster.tsx`, `src/hooks/use-toast.ts`, `@radix-ui/react-toast`), styled with `success`/`default`/`destructive` emerald-slate variants, print-safe `z-[120]` viewport, and mounted `<Toaster />` in `apps/officer-desktop/src/App.tsx`
- [Desktop / Date Range] Added `apps/officer-desktop/src/components/DatePickerWithRange.tsx` and shadcn `calendar.tsx`, `popover.tsx`, `field.tsx`, `label.tsx`, and `separator.tsx` (`date-fns`, `react-day-picker`)
- [UI Components] Added shadcn `select.tsx` in `apps/officer-desktop/src/components/ui/select.tsx` and configured shadcn/ui (`components.json`, `src/lib/utils.ts`, `@/*` alias, semantic tokens, `src/components/ui/select.tsx`) in `apps/student-portal`

### Changed
- [Desktop / Toasts] Wired completion toasts across sign-in (`useOfficerAuth.tsx`, `LoginPage.tsx`), sign-out (`AppShell.tsx`), workstation unlock (`IdleLockScreen.tsx`), payment recording & voiding (`CollectPage.tsx`), student create/edit (`StudentsPage.tsx`), CSV roster import (`CsvImportPanel.tsx`), fee create/update/toggle (`FeesPage.tsx`), and officer create/update/password-reset/toggle (`OfficersPage.tsx`)
- [Desktop / Officers Table] Redesigned `/officers` (`apps/officer-desktop/src/pages/OfficersPage.tsx`) to `max-w-6xl` using shadcn `<Table>` with directory summary header, two-line assigned fee & PHT timestamp stacks, compact actions, deactivated row styling, and a mobile card layout (`md:hidden`)
- [Desktop & Portal / Selects & Filters] Migrated native `<select>` controls to shadcn `<Select>` in `AuditLogTable.tsx`, `CsvImportPanel.tsx`, `FeeFormModal.tsx`, `OfficerFormModal.tsx`, `AuditPage.tsx`, `CollectPage.tsx`, `FeesPage.tsx`, and `StudentStatusCard.tsx`; replaced audit `from`/`to` date inputs with `DatePickerWithRange` in `AuditPage.tsx`

### Verification
- `oxlint --deny-warnings -c .oxlintrc.json packages apps` passed (`0 warnings, 0 errors`, 91 files, 115 rules)
- `pnpm -r --if-present typecheck` passed (`4/4` workspace packages)
- `pnpm build` passed (`@csc/shared`, `@csc/api`, `@csc/officer-desktop`, `@csc/student-portal`)
