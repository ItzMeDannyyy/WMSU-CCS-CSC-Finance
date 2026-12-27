feat: slice 4 student roster import and search

### Added
- [Shared] `packages/shared/src/schemas/student.schema.ts` (`createStudentSchema`, `updateStudentSchema`, `importStudentsSchema`, `listStudentsQuerySchema` with pagination bounds, `StudentFeeStatusItem`, DTO types)
- [API] `student.service.ts` with RFC 4180 CSV parser (UTF-8 BOM stripping, CRLF, quoted commas), isolated per-row validation (intra-CSV duplicates and `school_email` collisions reported in `errors[]`), `skip` vs `update` duplicate policies, SQL `LIKE` wildcard escaping (`%`, `_`, `\`), and batched zero-N+1 `fees[]` projection (active fees + already-`PAID` inactive fees)
- [API] `student.routes.ts` (`POST /api/students/import`, `GET /api/students`, `POST /api/students`, `PATCH /api/students/:id`) with `ROSTER_IMPORTED`, `STUDENT_CREATED`, and `STUDENT_UPDATED` audit logging
- [Desktop] Reusable `StudentSearchBar.tsx`, `CsvImportPanel.tsx` (file retained on retry, `isPending` lock, summary badges, row-level error table), `StudentFormModal.tsx` (`Escape` dismiss, inline field errors), and `StudentsPage.tsx` (all 5 UI states, paginated table, Lucide icons only)

### Changed
- [API] Mounted scoped `express.json({ limit: "6mb" })` strictly on `POST /api/students/import` (keeping `256kb` default elsewhere) and mounted `/api/students` in `apps/api/src/index.ts`
- [Desktop] Added student API helpers to `apps/officer-desktop/src/api/client.ts`; wired `/students` to `<StudentsPage />` in `App.tsx`

### Testing & Verification
- [Static] `pnpm build` (4/4), `pnpm typecheck` (4/4), `pnpm lint` (0 warnings, 0 errors, 49 files, 115 rules), and emoji scan (`EMOJI_HITS=0`) passed with zero suppressions
- [API] Real `curl.exe` verification passed 19/19 cases (`POST` 201/400/409/403, `POST /import` BOM+CRLF+quoted+malformed+intra-dup+email-collision `200`, `skip`/`update` policies, `>6MB` `413 PAYLOAD_TOO_LARGE`, collector `403`, `GET` unauth `401`, invalid `limit=-1` `400`, `?q=dela` explicit `fees[]`, `?q=%_` wildcard escape `0` matches, `PATCH` 200/400/404/409/403); ephemeral test data cleaned up
- [UI] Verified Officer Desktop `/students` served HTTP `200` on locked port `1420`
