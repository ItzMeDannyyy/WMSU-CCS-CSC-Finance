# Technical Specification: WMSU-CCS CSC Finance & Fee Audit System

> **Source of Truth:** Derived from `REQUIREMENTS.md`  
> **Phase:** Phase 5+ — Post-MVP Security & Schema Synchronization  
> **Status:** Synchronized with Implemented Post-MVP Security & Schema Updates

---

## 1. Product Discovery & End-to-End MVP Flows

### 1.1 End-to-End User Journeys
- **Flow 1 (Officer Sign-In & Role Session):** Officer opens the **Officer Desktop App (Tauri)** -> enters username and password -> `POST /api/auth/login` validates via Zod, verifies `bcryptjs` hash and `is_active = true`, creates a hashed opaque session row in `officer_sessions` -> returns bearer token + role (`COUNCIL_COLLECTOR` or `FINANCE_ADMIN`) + assigned fee scope (`assignedFeeCategoryId`, `assignedFeeCategoryName`, `assignedFeeAcademicPeriod`, populated for `COUNCIL_COLLECTOR` and `null` for `FINANCE_ADMIN`) -> unlocks role-scoped navigation.
- **Flow 2 (Fee Category & Officer Setup — Finance Admin):** Finance Admin opens **Fee Categories** -> clicks **Add Fee Category** -> Guardrail 1 opens `PasswordConfirmModal` **before** the fee modal -> `POST /api/fees/verify-password` checks `FINANCE_ADMIN` password and issues a 5-minute single-use session-bound `confirmationToken` -> creates independent fee fields (`CSC Fee`, `Gender Club Fee`, `Venom Publication Fee`) with uniform fixed PHP amounts (`amount_centavos > 0`) and strict `academic_period` enum dropdown (`1st Sem` | `2nd Sem`) -> `POST /api/fees` validates and consumes `confirmationToken` (Guardrail 2 re-prompts password on submit if missing, expired, or tampered) and appends `FEE_CREATED` to `audit_logs`. Admin also creates/edits/deactivates officer accounts via `POST /api/officers` and `PATCH /api/officers/:id`, selecting a mandatory active **Assigned Fee Category** dropdown (`officer_fee_assignments`) for every `COUNCIL_COLLECTOR` (deactivating or resetting a password immediately revokes all active `officer_sessions`).
- **Flow 3 (Student Roster Import — Finance Admin):** Finance Admin selects the college-provided `.csv` roster (`full_name,student_id,school_email`) and picks duplicate policy (`skip` or `update`) -> `POST /api/students/import` parses and validates every row -> inserts valid students, safely skips or updates existing `student_id` rows without disturbing payments, logs `ROSTER_IMPORTED`, and displays an itemized summary of inserted, updated, skipped, and malformed rows.
- **Flow 4 (Student Search & Mark Fee as Paid — Collector / Admin):** Collector types a student's name, `student_id`, or `school_email` in the **Collection Workspace** -> `GET /api/students?q=...&academicPeriod=...` returns matching students with live `PAID`/`UNPAID` status per active fee category. For `COUNCIL_COLLECTOR` accounts, a scope banner identifies their assigned fee and unassigned unpaid fees are locked (`Restricted`); `POST /api/payments` enforces this server-side (`403 FORBIDDEN` if unassigned or if any fee in the batch does not match `officer_fee_assignments.fee_category_id`), while `FINANCE_ADMIN` may collect all active fees. Checking eligible unpaid fees and clicking **Confirm Payment** atomically creates one `payments` row per checked fee with frozen fee amount snapshots (`academic_period_snapshot` enum), system-generated sequential `control_number` (`CSC-2026-000001`), shared `batch_id`, and `PAYMENT_RECORDED` audit entries -> UI immediately updates statuses and offers **Print / Save Student Slip**.
- **Flow 5 (Non-Destructive Payment Voiding — Finance Admin):** Finance Admin locates a mistaken `PAID` record -> clicks **Void Payment** and enters a mandatory reason (`>= 5` chars) -> `POST /api/payments/:id/void` sets `status = 'VOIDED'`, records `voided_by_officer_id`, `voided_at`, and `void_reason`, appends `PAYMENT_VOIDED` to `audit_logs` -> fee reverts to `UNPAID` (allowing re-collection) and live audit totals recalculate immediately.
- **Flow 6 (Automatic Audit Ledger & Official Slips):** Collector or Finance Admin opens **Audit Ledger** -> `GET /api/audit/summary` and `GET /api/audit/logs` show live exact-centavo totals per fee category, per officer, void summaries, and chronological events -> Officer generates a **Student Payment Slip** (`GET /api/slips/student/:id`) or Finance Admin generates an **Audited Collection Summary Slip** (`GET /api/slips/audit-summary`) and prints or saves to PDF via clean print layout.
- **Flow 7 (Optional Student Self-Service Status Lookup — Web Portal):** Student opens the **Student Web Portal** on mobile or desktop -> enters their `student_id` and `school_email` -> `POST /api/portal/lookup` (normalizing `studentId` trim+uppercase and `schoolEmail` trim+lowercase; rate-limiting failed attempts only via `skipSuccessfulRequests: true`) verifies an exact match -> displays strictly that student's read-only `PAID`/`UNPAID` status per active fee category plus any already-`PAID` inactive fees with amounts, timestamps (Asia/Manila), control numbers, and a **Print / Save Payment Slip** action while omitting internal UUIDs and voided records/`void_reason`; mismatches return a generic non-enumerating error.

### 1.2 Screen UI State Matrix
| Screen / View | Loading | Empty | Success | Validation Error | Server / Network Error |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Desktop: Officer Login** (`/login`) | Disabled submit button + spinner | Clean credential form | Redirects to `/collect` with officer badge | Inline invalid credentials / rate-limit message (`400`/`401`/`429`) | Dismissible banner ("Cannot reach finance server — retry") |
| **Desktop: Collection Workspace** (`/collect`) | Search skeleton rows + disabled pay button | "No students imported yet" or "No matching students found" | Student list + collector assigned-fee scope banner (unassigned unpaid fees locked as `Restricted`) + per-fee `PAID`/`UNPAID` toggles + Confirm Payment + Slip button (keyboard-navigable per `NFR-02`; Confirm/Void locked while `isPending`) | Inline duplicate/selection/scope error (`400`/`403`/`409`) | Top error alert + Retry button |
| **Desktop: Student Roster & Import** (`/students`) | Table skeleton / import progress spinner | "No students in roster — import CSV or add student" | Paginated student table + CSV import result report (inserted/skipped/errors) | Row-level CSV/field validation table (`400`/`409`/`413`) | Error banner + Retry without losing selected file |
| **Desktop: Fee Categories** (`/fees`) | Card/table skeleton | "No fee categories configured — create your first fee" | Active/inactive fee cards (PHP formatted) + two-layer Finance Head `PasswordConfirmModal` gate (pre-modal + submit guardrail) + Create/Edit modal with `1st Sem`/`2nd Sem` dropdown | Inline positive amount / duplicate fee name / password confirmation error (`400`/`403`/`409`/`429`) | Error banner + Retry |
| **Desktop: Audit Ledger & Logs** (`/audit`) | Summary KPI + log row skeletons | "No collections recorded for selected filters" | Reconciled per-fee cards, per-officer table, grand total, chronological audit log (Officer filter populated from `GET /api/audit/summary` `officers[]` — never calls `GET /api/officers` as Collector; `from`/`to` dates are `YYYY-MM-DD` in `Asia/Manila`) | Inline invalid date range filter (`400`) | Error banner + Retry |
| **Desktop: Slip Preview (Student & Audit)** (`/slips/...`) | Slip layout skeleton | "No paid fees / collections match this slip" (rendered on `200` empty payload `items: []`; `404` applies strictly to non-existent student UUIDs) | Print-ready system slip + "Print / Save PDF" CTA | Inline missing/invalid filter error (`400`/`404`) | Error banner + Retry |
| **Desktop: Officer Management** (`/officers`, Admin) | Officer table skeleton | "Only your admin account exists — add collectors" | Officer table with role badges + **Assigned Fee** column (`All Fees`, `<Fee> (<Period>)`, or `Unassigned`) + Create/Edit modal with mandatory **Assigned Fee Category** dropdown for `COUNCIL_COLLECTOR` + Deactivate actions | Inline duplicate username / missing collector fee assignment / self-deactivation, self-demotion, or last-active-admin removal blocked (`400`/`409`) | Error banner + Retry |
| **Web Portal: Student Lookup** (`/`) | Lookup button spinner + status skeleton | Clean lookup form ("Enter Student ID and School Email") | Read-only student card, itemized `PAID`/`UNPAID` fee list, Print/Save personal slip | Generic non-enumerating lookup failure or rate-limit notice (`400`/`401`/`429`) | Mobile-friendly alert banner + Retry |

- **Cross-Screen Desktop Client Guardrails:** All mutating forms and action buttons disable while `isPending === true` to prevent double-submission; `AuthGuard.tsx` enforces role-based route protection client-side; any `401` API response clears the stored bearer token and redirects immediately to `/login`.

### 1.3 Scope Boundaries & Traceability Matrix
- **In MVP Scope:** `FR-01` through `FR-13`, `NFR-01` through `NFR-03`, `BC-01` through `BC-09`.
- **Deferred to MLP:** `FR-14` (Customizable slip templates & physical OR numbering), `FR-15` (Automated email slip delivery), `FR-16` (Partial / installment payments), `FR-17` (Multi-term comparison & full ledger export).

| Requirement ID | Mapped API Route(s) / Logic | Mapped UI Component(s) | Target Slice |
| :--- | :--- | :--- | :--- |
| `NFR-03`, `BC-09` | `GET /api/health`, monorepo workspaces, Drizzle migrations, lint/TS/build configs | Desktop & Portal app shells | Slice 0 |
| `FR-01`, `FR-12` (auth/hash/rate-limit) | `POST /api/auth/login`, `/logout`, `GET /api/auth/me`, `requireOfficer`, `requireAdmin` | `LoginPage.tsx`, `AuthGuard.tsx`, `useOfficerAuth.ts` | Slice 1 |
| `FR-02`, `FR-12` (role revoke) | `POST /api/officers`, `GET /api/officers`, `PATCH /api/officers/:id` | `OfficersPage.tsx`, `OfficerFormModal.tsx` | Slice 2 (CRUD A+B) |
| `FR-04`, `BC-02`, `BC-06` | `POST /api/fees`, `GET /api/fees`, `PATCH /api/fees/:id` | `FeesPage.tsx`, `FeeFormModal.tsx` | Slice 3 (CRUD A+B) |
| `FR-03`, `FR-05`, `BC-04`, `NFR-01` | `POST /api/students/import`, `POST /api/students`, `GET /api/students`, `PATCH /api/students/:id` | `StudentsPage.tsx`, `CsvImportPanel.tsx`, `StudentSearchBar.tsx` | Slice 4 |
| `FR-06`, `FR-07`, `FR-13`, `BC-01`, `BC-02`, `BC-03`, `BC-05`, `BC-07` | `POST /api/payments`, `POST /api/payments/:id/void`, partial unique index, integer centavos | `CollectPage.tsx`, `StudentFeeChecklist.tsx`, `VoidPaymentModal.tsx` | Slice 5 |
| `FR-08`, `BC-05`, `BC-07` | `GET /api/audit/summary`, `GET /api/audit/logs` | `AuditPage.tsx`, `CategorySummaryCards.tsx`, `AuditLogTable.tsx` | Slice 6 |
| `FR-09`, `FR-10`, `BC-05`, `BC-07`, `NFR-01` | `GET /api/slips/student/:id`, `GET /api/slips/audit-summary` | `StudentSlipView.tsx`, `AuditSummarySlipView.tsx` | Slice 7 |
| `FR-11`, `FR-12` (isolation/rate-limit), `BC-08`, `NFR-02` | `POST /api/portal/lookup` | `apps/student-portal`: `PortalLookupPage.tsx`, `StudentStatusCard.tsx`, `PortalSlipView.tsx` | Slice 8 |

---

## 2. System Architecture Visualization

```mermaid
flowchart LR
    Desktop["Officer Desktop App (Tauri v2 + React 19)"] -->|"HTTPS / Bearer Token"| API["Central Backend API (Express + TypeScript)"]
    Portal["Student Web Portal (React 19 + Vite)"] -->|"HTTPS / Student Lookup"| API
    API --> Guard["Auth, Role & Rate-Limit Middleware"]
    Guard --> Valid["Zod Runtime Validators (Shared Package)"]
    Valid --> Svc["Finance, Roster, Audit & Slip Services"]
    Svc --> DB[("PostgreSQL 17 + Drizzle ORM")]
```

### Component Responsibilities
- **Officer Desktop App (`apps/officer-desktop`):** Tauri v2 desktop wrapper running React 19 + TypeScript + Tailwind CSS; manages officer session token, keyboard-friendly collection workflow, CSV roster import, fee/officer administration, live audit views, and native print/save-as-PDF slips.
- **Student Web Portal (`apps/student-portal`):** Lightweight mobile-first React 19 + Vite web app serving the optional read-only student status lookup (`student_id` + `school_email`) and printable personal payment slip.
- **Central Backend API (`apps/api`):** Authoritative Express + TypeScript REST API enforcing opaque bearer token auth (`officer_sessions`), role checks (`COUNCIL_COLLECTOR` vs `FINANCE_ADMIN`), IP/identity rate limiting, Zod validation, and uniform JSON error envelopes.
- **Domain Services (`apps/api/src/services`):** Encapsulates financial invariants (`BC-01`..`BC-08`), exact integer-centavo math, atomic multi-fee checkout transactions, sequential control numbers, non-destructive voiding, and append-only audit logging.
- **PostgreSQL 17 + Drizzle ORM:** Durable ACID persistence with strict `NOT NULL`, `CHECK`, `UNIQUE`, partial unique (`WHERE status = 'PAID'`), and `ON DELETE RESTRICT` integrity constraints.
- **Shared Package (`packages/shared`):** Shared Zod schemas, PHP centavo formatter (`formatPhp`), `Asia/Manila` date formatter, and typed API/error contracts shared across API, desktop app, and student web portal.

---

## 3. Tech Stack, Tooling & Environment Variables

| Layer | Locked Choice | Notes |
| :--- | :--- | :--- |
| Monorepo & Package Manager | `pnpm` Workspaces (`pnpm 12.x`, Node `24.x`) | Shared `@csc/shared` package across apps |
| Officer Desktop Client | Tauri v2 (`rustc 1.99`, `cargo 1.99`) + React 19 + Vite + TypeScript + Tailwind CSS | Icons strictly via `lucide-react`; native print/PDF; Vite `server: { port: 1420, strictPort: true }`; bearer token persisted in isolated Tauri WebView `localStorage` (cleared on logout/any `401`); strict `tauri.conf.json` CSP |
| Student Web Portal | React 19 + Vite + TypeScript + Tailwind CSS | Mobile-first (360px+); icons strictly via `lucide-react`; Vite `server: { port: 5173, strictPort: true }` |
| Backend API | Node.js 24 + Express 5 + TypeScript | Strict `tsc --noEmit`; bearer session auth |
| Database / ORM | PostgreSQL 17 + Drizzle ORM + `drizzle-kit` | Append-only SQL migrations + partial unique indexes |
| Runtime Validation | `Zod` (`zod@3.x` locked across all workspace packages) | Validates all body, query, param, and CSV inputs |
| Auth, Crypto & Rate Limiting | `bcryptjs` + `crypto.randomBytes` hashed opaque tokens (`sha256`) + `express-rate-limit` | Instant revocation on logout, deactivation, or password reset; `skipSuccessfulRequests: true` on login, portal, and `feePasswordConfirmRateLimiter` limiters returning JSON `429 RATE_LIMITED`; strict comma-separated `CORS_ORIGINS` allowlist with `allowedHeaders: ['Content-Type', 'Authorization']` and `methods: ['GET', 'POST', 'PATCH', 'OPTIONS']` |
| Linter & Type-Check | `OXlint` + `tsc --noEmit` | Zero `any`, `@ts-ignore`, or lint bypasses |
| API Verification | `curl.exe` + `scripts/verify-api.ps1` | Saved repeatable Phase 5 regression suite |

### Required `.env` Variables (Placeholders Only)
```dotenv
# apps/api/.env
PORT=3001
NODE_ENV="development"
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/wmsu_ccs_csc_finance"
CORS_ORIGINS="http://localhost:1420,http://localhost:5173,http://tauri.localhost,tauri://localhost"
SESSION_TTL_HOURS=12
PORTAL_RATE_LIMIT_MAX=10
PORTAL_RATE_LIMIT_WINDOW_MS=60000
LOGIN_RATE_LIMIT_MAX=10
LOGIN_RATE_LIMIT_WINDOW_MS=60000

# Programmatic seeding scripts are forbidden per AGENTS.md.
# Load manual schema/bootstrap data via psql using apps/api/src/db/tables/*.sql
# and apps/api/src/db/seeds/*.sql.

# apps/officer-desktop/.env & apps/student-portal/.env
VITE_API_BASE_URL="http://localhost:3001"
```

---

## 4. Database Schema & API Contracts

### 4.1 Entity Relationship Diagram
```mermaid
erDiagram
    OFFICERS ||--o{ OFFICER_SESSIONS : holds
    OFFICERS ||--o| OFFICER_FEE_ASSIGNMENTS : assigned_to
    OFFICERS ||--o{ OFFICER_FEE_ASSIGNMENTS : assigns
    OFFICERS ||--o{ FEE_CATEGORIES : creates
    OFFICERS ||--o{ PAYMENTS : collects
    OFFICERS ||--o{ PAYMENTS : voids
    OFFICERS ||--o{ AUDIT_LOGS : triggers
    FEE_CATEGORIES ||--o{ OFFICER_FEE_ASSIGNMENTS : scopes
    STUDENTS ||--o{ PAYMENTS : pays
    FEE_CATEGORIES ||--o{ PAYMENTS : billed_for

    OFFICERS {
        uuid id PK
        varchar username UK
        varchar full_name
        varchar password_hash
        varchar role
        boolean is_active
        timestamptz created_at
        timestamptz updated_at
    }
    OFFICER_SESSIONS {
        uuid id PK
        uuid officer_id FK
        varchar token_hash UK
        timestamptz expires_at
        timestamptz revoked_at
        timestamptz created_at
    }
    OFFICER_FEE_ASSIGNMENTS {
        uuid officer_id PK_FK
        uuid fee_category_id FK
        uuid assigned_by_officer_id FK
        timestamptz assigned_at
    }
    STUDENTS {
        uuid id PK
        varchar student_id UK
        varchar full_name
        varchar school_email UK
        timestamptz created_at
        timestamptz updated_at
    }
    FEE_CATEGORIES {
        uuid id PK
        varchar name
        academic_period academic_period
        integer amount_centavos
        boolean is_active
        uuid created_by_officer_id FK
        timestamptz created_at
        timestamptz updated_at
    }
    PAYMENTS {
        uuid id PK
        varchar control_number UK
        uuid batch_id
        uuid student_id FK
        uuid fee_category_id FK
        varchar fee_name_snapshot
        academic_period academic_period_snapshot
        integer amount_centavos
        varchar status
        uuid collected_by_officer_id FK
        timestamptz paid_at
        uuid voided_by_officer_id FK
        timestamptz voided_at
        varchar void_reason
    }
    AUDIT_LOGS {
        uuid id PK
        varchar event_type
        varchar entity_type
        uuid entity_id
        uuid actor_officer_id FK
        jsonb metadata
        timestamptz created_at
    }
```

### 4.2 Table Definitions & Constraints
| Table | Column | Type | Constraints / Defaults |
| :--- | :--- | :--- | :--- |
| `officers` | `id` | `uuid` | `PK`, `DEFAULT gen_random_uuid()` |
| `officers` | `username` | `varchar(64)` | `NOT NULL`, `UNIQUE` (stored lowercase, trimmed) |
| `officers` | `full_name` | `varchar(120)` | `NOT NULL` (trimmed 2..120 chars) |
| `officers` | `password_hash` | `varchar(255)` | `NOT NULL` (`bcryptjs`, never returned in API) |
| `officers` | `role` | `varchar(32)` | `NOT NULL`, `CHECK (role IN ('COUNCIL_COLLECTOR', 'FINANCE_ADMIN'))` |
| `officers` | `is_active` | `boolean` | `NOT NULL DEFAULT true` |
| `officers` | `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` |
| `officers` | `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()` |
| `officer_sessions` | `id` | `uuid` | `PK`, `DEFAULT gen_random_uuid()` |
| `officer_sessions` | `officer_id` | `uuid` | `NOT NULL`, `FK -> officers.id ON DELETE CASCADE`, indexed |
| `officer_sessions` | `token_hash` | `varchar(64)` | `NOT NULL`, `UNIQUE` (SHA-256 hex of bearer token) |
| `officer_sessions` | `expires_at` | `timestamptz` | `NOT NULL` |
| `officer_sessions` | `revoked_at` | `timestamptz` | `NULLABLE` |
| `officer_sessions` | `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` |
| `officer_fee_assignments` | `officer_id` | `uuid` | `PK`, `FK -> officers.id ON DELETE CASCADE` (enforces 1 assigned fee per collector) |
| `officer_fee_assignments` | `fee_category_id` | `uuid` | `NOT NULL`, `FK -> fee_categories.id ON DELETE RESTRICT`, indexed (`idx_officer_fee_assignments_fee_category_id`) |
| `officer_fee_assignments` | `assigned_by_officer_id` | `uuid` | `NULLABLE`, `FK -> officers.id ON DELETE RESTRICT` |
| `officer_fee_assignments` | `assigned_at` | `timestamptz` | `NOT NULL DEFAULT now()` |
| `students` | `id` | `uuid` | `PK`, `DEFAULT gen_random_uuid()` |
| `students` | `student_id` | `varchar(40)` | `NOT NULL`, `UNIQUE` (stored uppercase, trimmed), indexed |
| `students` | `full_name` | `varchar(160)` | `NOT NULL`, indexed on `lower(full_name)` for fast search (`NFR-01`) |
| `students` | `school_email` | `varchar(255)` | `NOT NULL`, `UNIQUE` (stored lowercase, trimmed) |
| `students` | `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` |
| `students` | `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()` |
| `fee_categories` | `id` | `uuid` | `PK`, `DEFAULT gen_random_uuid()` |
| `fee_categories` | `name` | `varchar(120)` | `NOT NULL` |
| `fee_categories` | `academic_period` | `academic_period` (ENUM) | `NOT NULL`, PostgreSQL ENUM `('1st Sem', '2nd Sem')` |
| `fee_categories` | `amount_centavos` | `integer` | `NOT NULL`, `CHECK (amount_centavos > 0)` (`BC-06`, `BC-07`) |
| `fee_categories` | `is_active` | `boolean` | `NOT NULL DEFAULT true` |
| `fee_categories` | `created_by_officer_id` | `uuid` | `NOT NULL`, `FK -> officers.id ON DELETE RESTRICT` |
| `fee_categories` | `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` |
| `fee_categories` | `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()` |
| `fee_categories` | *(Composite Unique)* | — | `UNIQUE (lower(trim(name)), academic_period)` (`ux_fee_categories_name_period`) |
| `payments` | `id` | `uuid` | `PK`, `DEFAULT gen_random_uuid()` |
| `payments` | `control_number` | `varchar(32)` | `NOT NULL`, `UNIQUE` (generated from PostgreSQL sequence `payment_control_seq`, e.g. `CSC-2026-000001`; `YYYY` derived from `Asia/Manila` `UTC+8` time of `paid_at`) |
| `payments` | `batch_id` | `uuid` | `NOT NULL`, indexed (groups multi-fee checkout into one slip) |
| `payments` | `student_id` | `uuid` | `NOT NULL`, `FK -> students.id ON DELETE RESTRICT`, indexed |
| `payments` | `fee_category_id` | `uuid` | `NOT NULL`, `FK -> fee_categories.id ON DELETE RESTRICT`, indexed |
| `payments` | `fee_name_snapshot` | `varchar(120)` | `NOT NULL` (`BC-02`) |
| `payments` | `academic_period_snapshot` | `academic_period` (ENUM) | `NOT NULL`, PostgreSQL ENUM `('1st Sem', '2nd Sem')` (`BC-02`) |
| `payments` | `amount_centavos` | `integer` | `NOT NULL`, `CHECK (amount_centavos > 0)` (`BC-02`, `FR-13`) |
| `payments` | `status` | `varchar(16)` | `NOT NULL DEFAULT 'PAID'`, `CHECK (status IN ('PAID', 'VOIDED'))` |
| `payments` | `collected_by_officer_id` | `uuid` | `NOT NULL`, `FK -> officers.id ON DELETE RESTRICT`, indexed |
| `payments` | `paid_at` | `timestamptz` | `NOT NULL DEFAULT now()`, indexed |
| `payments` | `voided_by_officer_id` | `uuid` | `NULLABLE`, `FK -> officers.id ON DELETE RESTRICT` |
| `payments` | `voided_at` | `timestamptz` | `NULLABLE` |
| `payments` | `void_reason` | `varchar(500)` | `NULLABLE` |
| `payments` | *(Partial Unique Index)* | — | `CREATE UNIQUE INDEX ux_payments_active_student_fee ON payments (student_id, fee_category_id) WHERE status = 'PAID'` (`BC-01`, `FR-13`) |
| `payments` | *(Void Integrity Check)* | — | `CHECK ((status = 'PAID' AND voided_by_officer_id IS NULL AND voided_at IS NULL AND void_reason IS NULL) OR (status = 'VOIDED' AND voided_by_officer_id IS NOT NULL AND voided_at IS NOT NULL AND char_length(trim(void_reason)) >= 5))` (`BC-03`) |
| `audit_logs` | `id` | `uuid` | `PK`, `DEFAULT gen_random_uuid()` |
| `audit_logs` | `event_type` | `varchar(48)` | `NOT NULL` (`PAYMENT_RECORDED`, `PAYMENT_VOIDED`, `FEE_CREATED`, `FEE_UPDATED`, `ROSTER_IMPORTED`, `STUDENT_CREATED`, `STUDENT_UPDATED`, `OFFICER_CREATED`, `OFFICER_UPDATED`) |
| `audit_logs` | `entity_type` | `varchar(32)` | `NOT NULL` (`payment`, `fee_category`, `student`, `officer`, `roster_import`) |
| `audit_logs` | `entity_id` | `uuid` | `NULLABLE` (null for bulk roster import) |
| `audit_logs` | `actor_officer_id` | `uuid` | `NOT NULL`, `FK -> officers.id ON DELETE RESTRICT` |
| `audit_logs` | `metadata` | `jsonb` | `NOT NULL DEFAULT '{}'` (structured snapshot, never secrets) |
| `audit_logs` | `created_at` | `timestamptz` | `NOT NULL DEFAULT now()`, indexed DESC |

### 4.3 Standard JSON Error Envelope
Every non-2xx response must follow this exact structure (`NFR-03`):
```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Human-readable error summary",
    "details": [{ "field": "voidReason", "issue": "Void reason must be at least 5 characters" }]
  }
}
```
Standard error codes: `VALIDATION_ERROR` (`400`), `UNAUTHORIZED` (`401`), `ACCOUNT_DEACTIVATED` (`401`), `STUDENT_LOOKUP_FAILED` (`401`), `FORBIDDEN` (`403`), `PASSWORD_CONFIRMATION_REQUIRED` (`403`), `INVALID_CONFIRMATION_PASSWORD` (`403`), `NOT_FOUND` (`404`), `DUPLICATE_PAYMENT` (`409`), `CONFLICT` (`409`), `PAYLOAD_TOO_LARGE` (`413`), `RATE_LIMITED` (`429`), `INTERNAL_ERROR` (`500`).

`errorHandler.ts` maps framework and database errors deterministically: `ZodError` -> `400 VALIDATION_ERROR`, malformed JSON `SyntaxError` -> `400 VALIDATION_ERROR`, `PayloadTooLargeError` -> `413 PAYLOAD_TOO_LARGE`, PG `23505` on `ux_payments_active_student_fee` -> `409 DUPLICATE_PAYMENT` (other `23505` -> `409 CONFLICT`), PG `22P02` -> `400 VALIDATION_ERROR`, and rate limit exceeded -> `429 RATE_LIMITED`.

### 4.4 API Route Contracts
| Method | Path | Auth & Ownership Rule | Request Schema | Success Response | Error Codes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | None | `200` `{ ok: true, db: "connected", serverTimeUtc }` | `500` |
| `POST` | `/api/auth/login` | Public (rate-limited, `skipSuccessfulRequests: true`) | `{ username, password }` | `200` `{ token, officer: { id, username, fullName, role, assignedFeeCategoryId, assignedFeeCategoryName, assignedFeeAcademicPeriod } }` (always runs `bcryptjs.compare` using dummy hash when username missing; returns generic `401 UNAUTHORIZED` for invalid credentials or deactivated accounts) | `400`, `401`, `429` |
| `POST` | `/api/auth/logout` | Officer (`requireOfficer`: live join `officer_sessions` + `officers` where `revoked_at IS NULL AND expires_at > now()`, live `role`, `is_active = true`; returns `401 ACCOUNT_DEACTIVATED` if deactivated) | None (`Bearer` token) | `200` `{ ok: true }` (also revokes any pending fee-create confirmation tokens for the session) | `401` |
| `GET` | `/api/auth/me` | Officer (`requireOfficer` live session + active-officer check) | None | `200` `{ officer: { id, username, fullName, role, isActive, assignedFeeCategoryId, assignedFeeCategoryName, assignedFeeAcademicPeriod } }` | `401` |
| `GET` | `/api/officers` | `FINANCE_ADMIN` only | None | `200` `{ officers: [...] }` (includes `assignedFeeCategoryId`, `assignedFeeCategoryName`, `assignedFeeAcademicPeriod`; no `password_hash`) | `401`, `403` |
| `POST` | `/api/officers` | `FINANCE_ADMIN` only | `{ username, fullName, password(>=8), role, assignedFeeCategoryId? }` (`assignedFeeCategoryId` required & must be an active fee when `role === "COUNCIL_COLLECTOR"`) | `201` `{ officer }` | `400`, `401`, `403`, `409` |
| `PATCH` | `/api/officers/:id` | `FINANCE_ADMIN` only (blocks self-deactivation, self-demotion, and deactivating/demoting last active `FINANCE_ADMIN` inside transaction) | `{ fullName?, role?, isActive?, password?(>=8), assignedFeeCategoryId? }` (>=1 defined field required; `{}` -> `400`; clears assignment when role becomes `FINANCE_ADMIN`; requires active fee assignment when `role === "COUNCIL_COLLECTOR"`; revokes all active `officer_sessions` when `isActive` -> `false` or `password` changes) | `200` `{ officer }` | `400`, `401`, `403`, `404`, `409` |
| `GET` | `/api/fees` | Officer (`COLLECTOR` or `ADMIN`) | Query: `?academicPeriod="1st Sem"\|"2nd Sem"&includeInactive=true\|false` | `200` `{ fees: [...], academicPeriods: ["1st Sem", "2nd Sem"] }` | `400`, `401` |
| `POST` | `/api/fees/verify-password` | `FINANCE_ADMIN` only (`feePasswordConfirmRateLimiter`, `skipSuccessfulRequests: true`) | `{ password }` | `200` `{ confirmationToken, expiresAtUtc }` (issues 5-minute single-use session-bound SHA-256 token; wrong password returns `403 INVALID_CONFIRMATION_PASSWORD` so client is not logged out) | `400`, `401`, `403`, `429` |
| `POST` | `/api/fees` | `FINANCE_ADMIN` only + valid `confirmationToken` | `{ name(1..120), academicPeriod("1st Sem"\|"2nd Sem"), amountCentavos(int > 0), confirmationToken? }` (missing/expired/reused/wrong-session token -> `403 PASSWORD_CONFIRMATION_REQUIRED`; consumed after fee creation succeeds) | `201` `{ fee }` | `400`, `401`, `403`, `409` |
| `PATCH` | `/api/fees/:id` | `FINANCE_ADMIN` only | `{ name?, amountCentavos?(int > 0), isActive? }` (>=1 defined field required; `{}` -> `400`) | `200` `{ fee }` | `400`, `401`, `403`, `404`, `409` |
| `POST` | `/api/students/import` | `FINANCE_ADMIN` only (scoped `express.json({ limit: '6mb' })`; `256kb` default elsewhere) | `{ csvText(<=5MB), duplicatePolicy: "skip" \| "update" }` (RFC 4180 parser stripping UTF-8 BOM, handling CRLF & quoted commas; normalizes `student_id` trim+uppercase & `school_email` trim+lowercase; isolates per-row failures so intra-CSV duplicates & `school_email` collisions go to `errors[]` without aborting valid rows) | `200` `{ summary: { inserted, updated, skipped, failed }, errors: [...] }` | `400`, `401`, `403`, `413` |
| `GET` | `/api/students` | Officer (`COLLECTOR` or `ADMIN`) | Query: `?q=&academicPeriod="1st Sem"\|"2nd Sem"&limit=50(1..100)&offset=0(>=0)` (escapes SQL `%`, `_`, `\` in `q`) | `200` `{ students: [{ id, studentId, fullName, schoolEmail, fees: [{ feeCategoryId, name, academicPeriod, isActive, amountCentavos, status: "PAID" \| "UNPAID", paymentId, controlNumber, paidAtUtc, collectedByName }] }], total }` (`fees[]` includes active fees + any already-`PAID` inactive fees) | `400`, `401` |
| `POST` | `/api/students` | `FINANCE_ADMIN` only | `{ studentId, fullName, schoolEmail }` | `201` `{ student }` | `400`, `401`, `403`, `409` |
| `PATCH` | `/api/students/:id` | `FINANCE_ADMIN` only | `{ fullName?, schoolEmail? }` (>=1 defined field required; `{}` -> `400`; normalizes `schoolEmail` trim+lowercase; duplicate `schoolEmail` -> `409 CONFLICT`) | `200` `{ student }` | `400`, `401`, `403`, `404`, `409` |
| `POST` | `/api/payments` | Officer (`COLLECTOR` scoped to assigned fee; `ADMIN` all active fees) | `{ studentId: uuid, feeCategoryIds: uuid[](min 1, no duplicates) }` (`COUNCIL_COLLECTOR` rejected with `403 FORBIDDEN` if unassigned or if any `feeCategoryId` does not match `officer_fee_assignments.fee_category_id`; rejects inactive fee categories `400`; single DB transaction with all-or-nothing rollback on partial conflict; PG `23505` on `ux_payments_active_student_fee` -> `409 DUPLICATE_PAYMENT`; `control_number` year from `Asia/Manila`) | `201` `{ batchId, payments: [...], totalCentavos }` | `400`, `401`, `403`, `404`, `409` |
| `POST` | `/api/payments/:id/void` | `FINANCE_ADMIN` only | `{ reason: string(5..500) }` (atomic conditional `UPDATE payments SET ... WHERE id = $1 AND status = 'PAID' RETURNING *` inside transaction; 0 rows -> `404 NOT_FOUND` or `409 CONFLICT` if already voided) | `200` `{ payment }` | `400`, `401`, `403`, `404`, `409` |
| `GET` | `/api/audit/summary` | Officer (`COLLECTOR` or `ADMIN`) | Query: `?academicPeriod="1st Sem"\|"2nd Sem"&from=YYYY-MM-DD&to=YYYY-MM-DD&feeCategoryId=&officerId=` (`from`/`to` interpreted in `Asia/Manila` `UTC+8`, converted to inclusive `[00:00:00.000+08:00, 23:59:59.999+08:00]` UTC bounds against `payments.paid_at`) | `200` `{ categories: [{ feeCategoryId, name, academicPeriod, isActive, amountCentavos, paidCount, unpaidCount, collectedCentavos, voidedCount, voidedCentavos }], officers: [{ officerId, fullName, role, paidCount, collectedCentavos, voidedCount, voidedCentavos }], totals: { collectedCentavos, voidedCentavos, paidCount, voidedCount } }` (includes inactive categories with `>= 1` payment; `unpaidCount = max(0, totalStudents - paidCount)`) | `400`, `401` |
| `GET` | `/api/audit/logs` | Officer (`COLLECTOR` or `ADMIN`) | Query: `?eventType=&limit=50(1..200)&offset=0(>=0)` (`eventType` strict enum of the 9 audit event types in Sec 4.2) | `200` `{ logs: [...], total }` | `400`, `401` |
| `GET` | `/api/slips/student/:id` | Officer (`COLLECTOR` or `ADMIN`; `:id` is `students.id` UUID) | Query: `?academicPeriod="1st Sem"\|"2nd Sem"&batchId=` (optional `batchId` validated as UUID) | `200` `{ slip: { generatedAtUtc, student, filters: { academicPeriod, batchId }, items: [...], totalCentavos } }` (`404 NOT_FOUND` only if student UUID does not exist; `200` with `{ items: [], totalCentavos: 0 }` when zero active paid fees; includes already-`PAID` inactive fees) | `400`, `401`, `404` |
| `GET` | `/api/slips/audit-summary` | `FINANCE_ADMIN` only | Query: `?academicPeriod="1st Sem"\|"2nd Sem"&from=YYYY-MM-DD&to=YYYY-MM-DD&feeCategoryId=&officerId=` (same `Asia/Manila` bounds as `GET /api/audit/summary`) | `200` `{ slip: { reportNumber, generatedAtUtc, generatedBy, filters, categories: [...], officers: [...], totals, signatories } }` (same `categories[]` & `officers[]` schemas as `GET /api/audit/summary`) | `400`, `401`, `403` |
| `POST` | `/api/portal/lookup` | Public (rate-limited, `skipSuccessfulRequests: true`; strict self-isolation `student_id + school_email`) | `{ studentId, schoolEmail, academicPeriod?("1st Sem"\|"2nd Sem") }` (normalizes `studentId` trim+uppercase, `schoolEmail` trim+lowercase) | `200` `{ student: { studentId, fullName, schoolEmail }, academicPeriods, fees: [...], totalPaidCentavos, generatedAtUtc }` (includes active fees + student's already-`PAID` inactive fees; strictly excludes `students.id` UUID, `VOIDED` rows, and `void_reason`) | `400`, `401`, `429` |

---

## 5. Folder Structure

```text
WMSU-CCS-CSC-Finance/
├── AGENTS.md                           # Project rules (no seed scripts, named officers only)
├── REQUIREMENTS.md
├── SPEC.md
├── package.json
├── pnpm-workspace.yaml
├── .gitignore
├── scripts/
│   └── verify-api.ps1                  # Saved repeatable Phase 5 regression suite
├── packages/
│   └── shared/
│       ├── package.json
│       ├── tsconfig.json
│       └── src/
│           ├── index.ts
│           ├── money.ts                # Integer centavo <-> PHP formatting
│           ├── time.ts                 # UTC -> Asia/Manila formatting
│           ├── errors.ts               # Uniform error envelope types
│           └── schemas/                # Shared Zod DTO schemas
├── apps/
│   ├── api/
│   │   ├── .env.example
│   │   ├── drizzle.config.ts
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   └── src/
│   │       ├── index.ts                # Express server & middleware wiring
│   │       ├── env.ts                  # Zod-validated environment loader
│   │       ├── db/
│   │       │   ├── client.ts
│   │       │   ├── migrate.ts
│   │       │   ├── schema.ts
│   │       │   ├── verify-schema.ts
│   │       │   ├── migrations/         # 0000_initial_schema, 0001_academic_period_enum, 0002_officer_fee_assignments
│   │       │   ├── tables/             # Standalone per-table DDL (*_table.sql, 7 files)
│   │       │   └── seeds/              # Manual per-table SQL seed files (*.sql, 7 files)
│   │       ├── middleware/
│   │       │   ├── requireAuth.ts      # requireOfficer + requireAdmin
│   │       │   ├── rateLimit.ts        # Login, portal & fee password confirm limiters
│   │       │   └── errorHandler.ts     # Maps Zod/PG/AppError -> JSON envelope
│   │       ├── services/
│   │       │   ├── auth.service.ts
│   │       │   ├── officer.service.ts
│   │       │   ├── fee.service.ts
│   │       │   ├── feeConfirmation.service.ts  # 5-min single-use fee-create confirmation tokens
│   │       │   ├── student.service.ts
│   │       │   ├── payment.service.ts
│   │       │   ├── audit.service.ts
│   │       │   ├── slip.service.ts
│   │       │   └── portal.service.ts
│   │       └── routes/
│   │           ├── health.routes.ts
│   │           ├── auth.routes.ts
│   │           ├── officer.routes.ts
│   │           ├── fee.routes.ts
│   │           ├── student.routes.ts
│   │           ├── payment.routes.ts
│   │           ├── audit.routes.ts
│   │           ├── slip.routes.ts
│   │           └── portal.routes.ts
│   ├── officer-desktop/
│   │   ├── .env.example
│   │   ├── package.json
│   │   ├── src-tauri/                  # Tauri v2 Rust shell & capabilities
│   │   │   ├── Cargo.toml
│   │   │   ├── tauri.conf.json
│   │   │   └── src/main.rs
│   │   └── src/
│   │       ├── api/client.ts           # Typed Bearer-token HTTP client
│   │       ├── hooks/
│   │       ├── components/             # Lucide icons only, print-styled slips, PasswordConfirmModal.tsx
│   │       └── pages/
│   │           ├── LoginPage.tsx
│   │           ├── CollectPage.tsx
│   │           ├── StudentsPage.tsx
│   │           ├── FeesPage.tsx
│   │           ├── AuditPage.tsx
│   │           ├── OfficersPage.tsx
│   │           └── SlipPrintPage.tsx
│   └── student-portal/
│       ├── .env.example
│       ├── package.json
│       └── src/
│           ├── api/client.ts
│           ├── components/             # Mobile-first (360px+), Lucide icons only
│           └── pages/
│               └── PortalLookupPage.tsx
```

---

## 6. Coding Guardrails
1. **Runtime Validation at Every Boundary:** Validate every request body, query param (with explicit pagination bounds and strict enum checks), UUID `:id` param, and CSV import row with `zod@3.x`; require at least one defined field on every `PATCH` payload (`{}` -> `400`); malformed UUIDs, invalid inputs, or malformed JSON `SyntaxError` must return `400`, and oversized JSON bodies must return `413 PAYLOAD_TOO_LARGE` (mount `express.json({ limit: '6mb' })` strictly on `POST /api/students/import` with `256kb` default elsewhere). Escape `%`, `_`, and `\` before constructing SQL `LIKE`/`ILIKE` search filters.
2. **Strict AuthZ, Role Boundaries, CORS & Student Isolation:** Enforce a strict comma-separated `CORS_ORIGINS` allowlist with `allowedHeaders: ['Content-Type', 'Authorization']` and `methods: ['GET', 'POST', 'PATCH', 'OPTIONS']`. Use `skipSuccessfulRequests: true` on login, portal, and `feePasswordConfirmRateLimiter` limiters (returning JSON `429 RATE_LIMITED`). On `POST /api/auth/login`, run constant-time `bcryptjs.compare` (using a dummy hash when the username is missing) and return generic `401 UNAUTHORIZED` for invalid credentials or deactivated accounts. Every officer route requires `requireOfficer` (live join on `officer_sessions` + `officers` enforcing `revoked_at IS NULL`, `expires_at > now()`, live `role`, and `is_active = true`, returning `401 ACCOUNT_DEACTIVATED` if deactivated); every admin route additionally enforces `requireAdmin`. Creating a fee category (`POST /api/fees`) additionally requires a 5-minute single-use session-bound SHA-256 `confirmationToken` issued by `POST /api/fees/verify-password` (returning HTTP `403 INVALID_CONFIRMATION_PASSWORD` on mistyped password so the session is never terminated, and revoked on logout). `COUNCIL_COLLECTOR` payment creation (`POST /api/payments`) is strictly scoped to `officer_fee_assignments.fee_category_id` (`403 FORBIDDEN` if unassigned or if any fee in the batch mismatches). Block self-deactivation, self-demotion, and deactivating/demoting the last active `FINANCE_ADMIN` inside a transaction; revoke all active `officer_sessions` on deactivation or password reset. Never return `password_hash` or session tokens in logs/responses. `/api/portal/lookup` must never accept a raw UUID, list students, or expose `students.id` UUIDs, `VOIDED` rows, or `void_reason` — it requires an exact normalized `student_id` + `school_email` match and returns a single generic error on mismatch.
3. **Exact Financial Arithmetic, Timezone Bounds & Immutability:** Store and sum all monetary values strictly as integer centavos (`amount_centavos`); never use floating-point addition for totals. Interpret audit/slip `from`/`to` dates strictly as `YYYY-MM-DD` in `Asia/Manila` (`UTC+8`) converted to inclusive UTC bounds against `payments.paid_at`, and derive the `YYYY` in `control_number` from `Asia/Manila` time. Reject duplicate UUIDs in `feeCategoryIds` and inactive fee categories on `POST /api/payments`; execute multi-fee checkout and `PAYMENT_RECORDED` logs in a single transaction (rolling back atomically on any conflict, mapping PG `23505` on `ux_payments_active_student_fee` -> `409 DUPLICATE_PAYMENT`). Execute voids via conditional `UPDATE payments SET ... WHERE id = $1 AND status = 'PAID' RETURNING *` inside a transaction. Never expose `DELETE` routes for `payments` or `audit_logs`; enforce `BC-01` and `BC-03` in both services and PostgreSQL constraints.
4. **Zero Silent Shortcuts:** Never use `any`, `@ts-ignore`, `@ts-expect-error`, `eslint-disable`, `oxlint-disable`, or weakened curl/UI verification assertions to force checks green.
5. **2–3 Retry Circuit Breaker:** If any lint, type-check, Tauri build, or verification failure loops 2–3 attempts without resolving cleanly, pause for human diagnosis or revert to the last clean slice commit.
6. **Spec Sync Rule:** If implementation requires changing any DB column, constraint, or API contract, update `SPEC.md` immediately before starting the next slice.
7. **UI Resilience & Client Guardrails:** Disable all mutating submit/action buttons while `isPending === true` to prevent double-submission. In `apps/officer-desktop`, configure strict `tauri.conf.json` CSP, persist bearer tokens in isolated WebView `localStorage` (cleared on logout and on any `401` API response with immediate redirect to `/login`), enforce client-side role route guards in `AuthGuard.tsx`, populate the `AuditPage` officer filter solely from `GET /api/audit/summary` `officers[]` (never calling `GET /api/officers` as `COUNCIL_COLLECTOR`), and support desktop keyboard navigation (`NFR-02`) across search, fee checkboxes, confirmation, and modal dismissal.
8. **Data Hygiene, Per-Table SQL & Named Officer Policy (`AGENTS.md`):** Never create or run programmatic seeding scripts (TypeScript, JavaScript, PowerShell, or `package.json` `seed:*` scripts). Store standalone per-table DDL strictly under `apps/api/src/db/tables/*_table.sql` and manual seed data strictly under `apps/api/src/db/seeds/*.sql`, executed via `psql` only when explicitly requested by the user. Never leave generic/test accounts (e.g., `"Regression Collector"` or `verify_rv*`) in the live database; attribute collections strictly to named officer accounts (`gender_club_collector`, `csc_fee_collector`, `venom_pub_collector`), and run `scripts/verify-api.ps1` only against an isolated test database.

---

## 7. Vertical Slice Plan (`Slice 0 -> Slice 8`)

### Slice 0: Foundation ("Walking Skeleton")
- **Goal:** Prove monorepo plumbing, PostgreSQL 17 + Drizzle migrations, `OXlint` + `tsc`, Express `/api/health`, Tauri v2 Officer Desktop shell, and Student Portal shell build and run cleanly.
- **Mapped Requirements:** `NFR-03`, `BC-09`
- **Owned Files/Routes:** Root workspace configs (lock `zod@3.x` across workspace packages), `.gitignore`, `.env.example` files, `packages/shared`, `apps/api/src/db/schema.ts` + initial SQL migration (explicitly creating and verifying `payment_control_seq`, functional unique index on `(lower(trim(name)), lower(trim(academic_period)))`, `lower(full_name)` index, partial unique index `ux_payments_active_student_fee`, and the multi-column Void Integrity `CHECK` constraint — using a custom SQL migration if needed), `GET /api/health`, blank shells for `apps/officer-desktop` (`server: { port: 1420, strictPort: true }`) and `apps/student-portal` (`server: { port: 5173, strictPort: true }`).
- **Curl Verification Cases:** `GET /api/health` -> `200 {"ok":true,"db":"connected",...}`; `GET /api/nonexistent` -> `404` JSON error envelope.
- **DB Schema Verification:** Query PostgreSQL catalog (`pg_sequences`, `pg_indexes`, `pg_constraint`) to confirm `payment_control_seq`, functional/partial unique indexes, and Void Integrity `CHECK` exist before committing.
- **Live UI Check:** Both Vite/Tauri dev shells render on locked ports `1420` and `5173` without console errors and reach `/api/health`.
- **Checkpoint:** `OXlint` + `tsc --noEmit` + production build + DB constraint check + `curl` pass -> `git commit` (`chore: slice 0 monorepo and database bootstrap`).

### Slice 1: Officer Authentication & Role Sessions (Custom 1-Goal Non-CRUD Slice)
- **Goal:** Enable secure officer sign-in, session persistence, rate-limited failed login protection, strict CORS, and logout across the API and Officer Desktop App.
- **Mapped Requirements:** `FR-01`, `FR-12`
- **Owned Files/Routes:** `seed-admin.ts` (idempotent; aborts in `NODE_ENV=production` if `INITIAL_ADMIN_PASSWORD` is the placeholder or `< 8` chars), `auth.service.ts`, `auth.routes.ts`, `requireAuth.ts` (live join on `officer_sessions` + `officers`), `rateLimit.ts` (`skipSuccessfulRequests: true`), strict `CORS_ORIGINS` middleware (`allowedHeaders: ['Content-Type', 'Authorization']`, `methods: ['GET', 'POST', 'PATCH', 'OPTIONS']`), `apps/officer-desktop/src-tauri/tauri.conf.json` CSP, `apps/officer-desktop/src/api/client.ts` (`401` auto-logout redirect), `AuthGuard.tsx` (role route guards), `LoginPage.tsx`, `useOfficerAuth.ts` (`localStorage` bearer token).
- **Curl Verification Cases:** `POST /api/auth/login` with malformed body -> `400 VALIDATION_ERROR`; with seeded admin -> `200` + bearer token; bad password (or unknown/deactivated user) -> generic `401 UNAUTHORIZED`; `GET /api/auth/me` without token -> `401`; with token -> `200`; `POST /api/auth/logout` without token -> `401`; with token -> `200`, subsequent `/me` with old token -> `401`.
- **Live UI Check:** Sign in on Officer Desktop, reload window (session persists), sign out -> returned to `/login`; verify role-guard redirect and `401` auto-logout clearing stored token.
- **Checkpoint:** `lint` + `tsc` + `curl` -> `git commit` (`feat: slice 1 officer authentication and sessions`).

### Slice 2: Officer Role Management (CRUD 2-Slice Split + Parallelism)
- **Goal:** Let Finance Admins create `Council Collector` / `Finance Admin` accounts and deactivate or reset officers with immediate session revocation (ordered before Slice 3 so authentic `COUNCIL_COLLECTOR` `403` tests work from Slice 2 onward).
- **Mapped Requirements:** `FR-02`, `FR-12`
- **Slice 2A Backend (`POST` + `GET /api/officers`):** Finalize **all** `packages/shared` officer Zod schemas (including `PATCH` DTOs) before starting the parallel lane. Verify via `/api-curl-verifier` (Admin `POST` collector -> `201`; Admin `GET /api/officers` -> `200`; Collector calling `GET`/`POST /api/officers` -> `403`; duplicate username -> `409`; verify `password_hash` absent from response).
- **Parallel Lane (once Slice 2A `curl` passes — zero `packages/shared` edits):**
  - *Frontend (`apps/officer-desktop` only):* `OfficersPage.tsx` directory & Create Officer modal (all 5 states, `isPending` submit lock).
  - *Backend (`apps/api` only):* **Slice 2B** (`PATCH /api/officers/:id` — blocks self-deactivation, self-demotion, and deactivating/demoting the last active `FINANCE_ADMIN` inside a transaction; revokes all active `officer_sessions` on deactivation or password reset; rejects `{}` empty body -> `400`).
- **Slice 2 Completion:** Verify `PATCH /api/officers/:id` via `curl` (invalid UUID -> `400`, missing ID -> `404`, empty body `{}` -> `400`, self-deactivation/self-demotion -> `400`, last-active-admin removal -> `400`, Collector -> `403`, password reset revokes old token -> `401`, deactivated collector's active token -> `401 ACCOUNT_DEACTIVATED`), wire Deactivate/Role/Reset UI -> live click-through -> `lint` + `tsc` + `curl` -> `git commit` (`feat: slice 2 officer account and role management`).

### Slice 3: Individual Fee Categories (CRUD 2-Slice Split + Parallelism)
- **Goal:** Let Finance Admins define and maintain independent fixed-amount fee fields (`CCS Fee`, `Gender Club Fee`, `Venom Publication Fee`).
- **Mapped Requirements:** `FR-04`, `BC-02`, `BC-06`
- **Slice 3A Backend (`POST` + `GET /api/fees`):** Finalize **all** `packages/shared` fee Zod schemas (including `PATCH` DTOs) before starting the parallel lane. Verify via `/api-curl-verifier` (Admin `POST` -> `201`; Collector `POST` -> `403`; negative/zero amount -> `400`; duplicate `(name, academicPeriod)` -> `409`; unauthenticated `GET` -> `401`; authenticated `GET` -> `200`).
- **Parallel Lane (once Slice 3A `curl` passes — zero `packages/shared` edits):**
  - *Frontend (`apps/officer-desktop` only):* `FeesPage.tsx` list & Create modal (all 5 states, PHP formatting, Lucide icons only, `isPending` submit lock).
  - *Backend (`apps/api` only):* **Slice 3B** (`PATCH /api/fees/:id` with `FEE_UPDATED` audit logging; rejects `{}` empty body -> `400`, Collector blocked -> `403`, invalid UUID -> `400`, missing ID -> `404`).
- **Slice 3 Completion:** Verify `PATCH /api/fees/:id` via `curl` (Admin `PATCH` -> `200`, empty body `{}` -> `400`, Collector -> `403`, invalid UUID -> `400`, missing ID -> `404`), wire Edit/Toggle Active UI -> live click-through -> `lint` + `tsc` + `curl` -> `git commit` (`feat: slice 3 individual fee category management`).

### Slice 4: Student Master List Import, CRUD & Fast Search (Custom 1-Goal Slice)
- **Goal:** Import college CSV rosters (`full_name`, `student_id`, `school_email`), manage individual student records, and provide fast SQL-escaped search with explicit per-fee status projection.
- **Mapped Requirements:** `FR-03`, `FR-05`, `BC-04`, `NFR-01`
- **Owned Files/Routes:** `student.service.ts` (RFC 4180 CSV parser stripping UTF-8 BOM, handling CRLF & quoted commas; per-row isolated validation capturing intra-CSV duplicates & `school_email` collisions in `errors[]`; SQL `LIKE` wildcard escaping for `%`, `_`, `\`), `student.routes.ts` (scoped `express.json({ limit: '6mb' })` on `/import`; `413 PAYLOAD_TOO_LARGE` when exceeded), `StudentsPage.tsx`, `CsvImportPanel.tsx`, `StudentSearchBar.tsx`.
- **Curl Verification Cases:**
  - `POST /api/students/import`: Admin valid CSV (including UTF-8 BOM, CRLF, quoted comma) -> `200` with inserted counts; malformed email row, intra-CSV duplicate, and `school_email` collision reported in `errors[]` without aborting valid rows; duplicate `student_id` with `skip` vs `update` policy behaves accurately; payload >6MB -> `413 PAYLOAD_TOO_LARGE`; Collector -> `403`.
  - `POST /api/students`: Admin valid -> `201`; invalid email -> `400`; duplicate `studentId`/`schoolEmail` -> `409`; Collector -> `403`.
  - `PATCH /api/students/:id`: Admin valid -> `200`; invalid UUID or empty body `{}` -> `400`; missing ID -> `404`; duplicate `schoolEmail` -> `409`; Collector -> `403`.
  - `GET /api/students`: Collector `?q=dela` -> `200` with explicit `fees[]` contract (`feeCategoryId`, `name`, `academicPeriod`, `isActive`, `amountCentavos`, `status`, `paymentId`, `controlNumber`, `paidAtUtc`, `collectedByName`); unauthenticated -> `401`; `?limit=-1` -> `400`; `?q=%_` matches literal characters only.
- **Live UI Check:** Upload sample CSV (with quoted comma and one malformed row) in Officer Desktop, inspect summary table, search by partial name and student ID.
- **Checkpoint:** `lint` + `tsc` + `curl` -> `git commit` (`feat: slice 4 student roster import and search`).

### Slice 5: Fee Collection & Non-Destructive Voiding (Custom 1-Goal Core Financial Slice)
- **Goal:** Enable officers to mark individual student fees as paid atomically with `Asia/Manila`-year system control numbers, and enable Finance Admins to void erroneous payments non-destructively.
- **Mapped Requirements:** `FR-06`, `FR-07`, `FR-13`, `BC-01`, `BC-02`, `BC-03`, `BC-05`, `BC-07`
- **Owned Files/Routes:** `payment.service.ts` (atomic single-transaction batch insert + PG `23505` -> `409 DUPLICATE_PAYMENT`; atomic conditional `UPDATE ... WHERE status = 'PAID'` void), `payment.routes.ts`, `CollectPage.tsx`, `StudentFeeChecklist.tsx`, `VoidPaymentModal.tsx`.
- **Curl Verification Cases:** Collector `POST /api/payments` for active `CCS Fee` -> `201` with `CSC-YYYY-000001` (`YYYY` in `Asia/Manila`) and frozen `amountCentavos`; repeating `POST /api/payments` for same student & `CCS Fee` -> `409 DUPLICATE_PAYMENT`; inactive fee category -> `400`; duplicate UUIDs in `feeCategoryIds` -> `400`; unknown student UUID -> `404`; mixed batch (one unpaid + one already-paid fee) -> `409` with zero rows inserted (atomic rollback); Collector calling `POST /api/payments/:id/void` -> `403`; Admin void with short reason (`"err"`) -> `400`; Admin void with valid reason -> `200` (`status: VOIDED`); double-void on already-voided payment -> `409`; re-paying same fee after void -> `201` with new control number; verify editing `CCS Fee` amount does not alter prior payment's `amountCentavos`.
- **Live UI Check:** Search student -> use keyboard flow (`search` -> `Tab`/`Space` checkboxes -> `Enter` confirm -> `Esc` close modal) -> mark `CCS Fee` paid while leaving `Gender Club Fee` unpaid -> verify buttons lock while `isPending` -> reload -> verify persistence -> sign in as Admin -> void payment with reason -> verify status reverts to `UNPAID`.
- **Checkpoint:** `lint` + `tsc` + `curl` -> `git commit` (`feat: slice 5 atomic fee collection and payment voiding`).

### Slice 6: Automatic Audit & Reconciliation Ledger (Custom 1-Goal Slice)
- **Goal:** Display live exact-centavo collection breakdowns per individual fee category (`paidCount`, `unpaidCount`, `collectedCentavos`, `voidedCount`, `voidedCentavos`), per collecting officer, void totals, and the chronological append-only audit log using `Asia/Manila` date bounds.
- **Mapped Requirements:** `FR-08`, `BC-05`, `BC-07`
- **Owned Files/Routes:** `audit.service.ts`, `audit.routes.ts`, `AuditPage.tsx` (Officer filter populated from `GET /api/audit/summary` `officers[]` — never calls `GET /api/officers`), `CategorySummaryCards.tsx`, `AuditLogTable.tsx`.
- **Curl Verification Cases:** `GET /api/audit/summary` -> `200` verifying `paidCount`, `unpaidCount`, `voidedCount`, `voidedCentavos`, sum of category `collectedCentavos` === `totals.collectedCentavos`, and inactive fee category with `>= 1` payment retained; single-day `Asia/Manila` `from=YYYY-MM-DD&to=YYYY-MM-DD` captures early-morning PHT (`00:00–07:59+08:00`) collections; invalid date filter (`from > to`) -> `400`; `GET /api/audit/logs` -> `200` ordered newest-first; `GET /api/audit/logs?eventType=INVALID` -> `400`; unauthenticated -> `401`.
- **Live UI Check:** Sign in as `COUNCIL_COLLECTOR`, open Audit Ledger, confirm zero `403` network calls (does not call `GET /api/officers`), filter by officer and date, confirm category subtotals, officer subtotals, grand total, and audit events reconcile to the exact centavo.
- **Checkpoint:** `lint` + `tsc` + `curl` -> `git commit` (`feat: slice 6 automatic audit and reconciliation ledger`).

### Slice 7: System Student Payment Slip & Audited Collection Summary Slip (Custom 1-Goal Slice)
- **Goal:** Generate clean, print/PDF-ready itemized payment slips for students and official audited collection summary slips for Finance Admins.
- **Mapped Requirements:** `FR-09`, `FR-10`, `BC-05`, `BC-07`, `NFR-01`
- **Owned Files/Routes:** `slip.service.ts`, `slip.routes.ts`, `StudentSlipView.tsx`, `AuditSummarySlipView.tsx`, `SlipPrintPage.tsx`.
- **Curl Verification Cases:** Collector `GET /api/slips/student/:id` for student with paid fees -> `200` with itemized paid fees (including already-`PAID` inactive fees), control numbers, Asia/Manila-ready UTC timestamps, and officer name; existing student with zero paid fees -> `200` (`items: [], totalCentavos: 0`); missing student UUID -> `404`; malformed UUID or invalid `batchId` -> `400`; unauthenticated -> `401`; Collector calling `GET /api/slips/audit-summary` -> `403`; Admin calling `GET /api/slips/audit-summary` with `from > to` -> `400`; Admin valid `GET /api/slips/audit-summary` -> `200` matching `GET /api/audit/summary` to the centavo with signatory lines.
- **Live UI Check:** Preview both slips (including empty-state student slip) in Officer Desktop, verify print preview layout (`@media print`) renders cleanly without navigation chrome.
- **Checkpoint:** `lint` + `tsc` + `curl` -> `git commit` (`feat: slice 7 student and audited collection slips`).

### Slice 8: Optional Student Self-Service Web Portal (Custom 1-Goal Slice)
- **Goal:** Deliver the mobile-responsive companion web portal where students optionally check their own payment status and print/save their own payment slip using normalized `student_id` + `school_email`.
- **Mapped Requirements:** `FR-11`, `FR-12`, `BC-08`, `BC-09`, `NFR-01`, `NFR-02`
- **Owned Files/Routes:** `portal.service.ts`, `portal.routes.ts`, `apps/student-portal/src/**`.
- **Curl Verification Cases:** `POST /api/portal/lookup` with mixed-case/whitespace matching `studentId` + `schoolEmail` -> `200` returning strictly that student's itemized `PAID`/`UNPAID` fees (retaining student's already-`PAID` inactive fees; zero `students.id` UUID, zero `VOIDED` rows, zero `void_reason`, zero other students); malformed email -> `400 VALIDATION_ERROR`; valid `studentId` + wrong email -> `401 STUDENT_LOOKUP_FAILED` (identical body to unknown `studentId`); exceeding failed-attempt rate limit (`skipSuccessfulRequests: true`) -> `429 RATE_LIMITED`.
- **Live UI Check:** Test Student Web Portal at 390px mobile and 1280px desktop viewports: submit wrong credentials (generic error), submit valid credentials (view itemized status + print/save personal slip).
- **Checkpoint:** `lint` + `tsc` + full production build (API + Desktop + Student Portal) + `scripts/verify-api.ps1` -> `git commit` (`feat: slice 8 student self-service payment portal`).

### Post-MVP Security & Schema Enhancements (Synchronized)
- **PostgreSQL `academic_period` Enum & Dropdown (`0001_academic_period_enum.sql`):** Replaced free-text `academic_period` with PostgreSQL ENUM `('1st Sem', '2nd Sem')` on `fee_categories.academic_period` and `payments.academic_period_snapshot`, updated `ux_fee_categories_name_period` to `(lower(trim(name)), academic_period)`, replaced `lower(trim(...))` SQL predicates with direct enum equality across all services, added `ACADEMIC_PERIODS` / `academicPeriodSchema` / `isAcademicPeriod` in `@csc/shared`, and converted all academic-period inputs/filters in Officer Desktop and Student Portal to dropdowns.
- **Two-Layer Finance Head Password Confirmation for Fee Creation:** Added `POST /api/fees/verify-password` (`feeConfirmation.service.ts`, `feePasswordConfirmRateLimiter`, HTTP `403 INVALID_CONFIRMATION_PASSWORD` on mismatch so sessions are preserved), single-use 5-minute session-bound SHA-256 `confirmationToken` validation/consumption in `POST /api/fees`, session-logout token revocation, and `PasswordConfirmModal.tsx` (Guardrail 1 pre-modal gate + Guardrail 2 `z-[60]` submit-time anti-bypass re-prompt in `FeesPage.tsx` / `FeeFormModal.tsx`).
- **Fee-Scoped Council Collector Assignments (`0002_officer_fee_assignments.sql`):** Added `officer_fee_assignments` (1 assigned fee per `COUNCIL_COLLECTOR`, backfilling `csc_fee_collector`, `gender_club_collector`, and `venom_pub_collector`), exposed `assignedFeeCategoryId` / `assignedFeeCategoryName` / `assignedFeeAcademicPeriod` in auth and officer APIs, required active fee assignment in `createOfficerSchema` and `officer.service.ts`, enforced server-side `403 FORBIDDEN` in `payment.service.ts` for unassigned or mixed-fee batches, added the **Assigned Fee Category** dropdown in `OfficerFormModal.tsx` and column in `OfficersPage.tsx`, and locked unassigned unpaid fees as `Restricted` in `CollectPage.tsx` / `StudentFeeChecklist.tsx`.
- **Per-Table SQL Organization & Project Rules (`AGENTS.md`):** Removed `apps/api/src/db/seed-admin.ts`, `seed:admin` npm scripts, and `INITIAL_ADMIN_*` from `.env.example`; added standalone idempotent DDL files for all 7 tables under `apps/api/src/db/tables/*_table.sql` and manual seed files for all 7 tables under `apps/api/src/db/seeds/*.sql`; updated `verify-schema.ts` to verify `academic_period` enum labels and `idx_officer_fee_assignments_fee_category_id`. *(Note: the historical Slice 1 reference to `seed-admin.ts` above is superseded by `AGENTS.md` and `apps/api/src/db/seeds/officers.sql`.)*
