feat(ui): vectorize CCS logo, integrate branding/icons across apps, and add Esc slip shortcut

### Added
- [Branding] Vectorized `CCS-Logo.svg` (`viewBox="0 0 512 512"`, transparent exterior, `#0b380b`, 85 subpaths) from `CCS-Logo.jpg` and placed copies at `apps/officer-desktop/public/ccs-logo.svg` and `apps/student-portal/public/ccs-logo.svg`
- [UX] Added `Esc` keyboard shortcut and `<kbd>Esc</kbd>` hint on `apps/officer-desktop/src/pages/SlipPrintPage.tsx` to return straight to Collection Workspace (`/collect`) or Audit Ledger (`/audit`)

### Changed
- [Favicons] Wired `/ccs-logo.svg` in `apps/officer-desktop/index.html` and `apps/student-portal/index.html`
- [Branding] Replaced placeholder icon emblems with `/ccs-logo.svg` in `AppShell.tsx`, `LoginPage.tsx`, `StudentSlipView.tsx`, `AuditSummarySlipView.tsx`, `PortalLookupPage.tsx`, and `PortalSlipView.tsx` (removed unused Lucide imports)
- [Tauri Icons] Regenerated 32-bit RGBA `apps/officer-desktop/src-tauri/icons/icon.png` (`512x512`, transparent corners) and multi-resolution `icon.ico` (`16`–`256` px)

### Verification
- `oxlint --deny-warnings -c .oxlintrc.json packages apps` passed (`0 warnings, 0 errors`, 79 files, 115 rules)
- `pnpm -r --if-present typecheck` passed (`4/4` workspace packages)
- `pnpm build` passed (`@csc/shared`, `@csc/api`, `@csc/officer-desktop`, `@csc/student-portal`)
- `cargo check --manifest-path apps/officer-desktop/src-tauri/Cargo.toml` passed
- `cargo test --manifest-path apps/officer-desktop/src-tauri/Cargo.toml` passed (`0 failed`)
