import type { AcademicPeriod, PortalLookupResponse } from "@csc/shared";
import {
  AlertCircle,
  GraduationCap,
  Hash,
  Loader2,
  Mail,
  RefreshCw,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";
import { useState, type FormEvent } from "react";
import { ApiClientError, lookupStudentPortalApi } from "../api/client";
import { PortalSlipView } from "../components/PortalSlipView";
import { StudentStatusCard } from "../components/StudentStatusCard";

interface FieldErrors {
  studentId?: string;
  schoolEmail?: string;
}

export function PortalLookupPage() {
  const [studentId, setStudentId] = useState("");
  const [schoolEmail, setSchoolEmail] = useState("");
  const [isPending, setIsPending] = useState(false);
  const [isFiltering, setIsFiltering] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [networkError, setNetworkError] = useState<string | null>(null);
  const [result, setResult] = useState<PortalLookupResponse | null>(null);
  const [selectedPeriod, setSelectedPeriod] = useState<AcademicPeriod | "">("");
  const [showingSlip, setShowingSlip] = useState(false);

  async function runLookup(period?: AcademicPeriod | "") {
    const trimmedId = studentId.trim();
    const trimmedEmail = schoolEmail.trim();

    const localErrors: FieldErrors = {};
    if (trimmedId.length === 0) {
      localErrors.studentId = "Student ID is required";
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      localErrors.schoolEmail = "Enter a valid school email address";
    }

    if (Object.keys(localErrors).length > 0) {
      setFieldErrors(localErrors);
      return;
    }

    setFieldErrors({});
    setLookupError(null);
    setNetworkError(null);

    try {
      const response = await lookupStudentPortalApi({
        studentId: trimmedId,
        schoolEmail: trimmedEmail,
        academicPeriod: period || undefined,
      });
      setResult(response);
      setShowingSlip(false);
    } catch (err) {
      if (err instanceof ApiClientError) {
        if (err.code === "NETWORK_ERROR" || err.status >= 500) {
          setNetworkError(err.message);
        } else if (err.code === "VALIDATION_ERROR" && err.details && err.details.length > 0) {
          const mapped: FieldErrors = {};
          for (const detail of err.details) {
            if (detail.field === "studentId") mapped.studentId = detail.issue;
            if (detail.field === "schoolEmail") mapped.schoolEmail = detail.issue;
          }
          setFieldErrors(mapped);
          if (Object.keys(mapped).length === 0) {
            setLookupError(err.message);
          }
        } else {
          setLookupError(err.message);
        }
      } else {
        setNetworkError("Cannot reach portal server right now. Please retry.");
      }
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isPending) return;
    setIsPending(true);
    setSelectedPeriod("");
    try {
      await runLookup("");
    } finally {
      setIsPending(false);
    }
  }

  async function handleChangePeriod(period: AcademicPeriod | "") {
    setSelectedPeriod(period);
    setIsFiltering(true);
    try {
      await runLookup(period);
    } finally {
      setIsFiltering(false);
    }
  }

  function handleResetLookup() {
    setResult(null);
    setShowingSlip(false);
    setSelectedPeriod("");
    setLookupError(null);
    setNetworkError(null);
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#f6f7f6] text-[#101917] print:block print:bg-white">
      <header className="border-b border-[#1e332d] bg-[#0e1b18] text-white print:hidden">
        <div className="mx-auto flex max-w-xl items-center justify-between gap-3 px-4 py-3.5">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-600/20 text-emerald-300">
              <GraduationCap size={19} strokeWidth={1.9} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold tracking-tight text-white">
                WMSU-CCS CSC
              </p>
              <p className="truncate text-[11px] text-emerald-100/60">Student Payment Portal</p>
            </div>
          </div>

          <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-200">
            <ShieldCheck size={11} strokeWidth={2.2} aria-hidden="true" />
            <span>Read-Only</span>
          </span>
        </div>
      </header>

      <main className="flex-1 px-4 py-6 sm:py-10 print:p-0">
        <div className="mx-auto w-full max-w-xl space-y-5 print:max-w-none animate-[fade-up_180ms_ease-out]">
          {networkError && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 print:hidden"
            >
              <div className="flex items-start gap-2 min-w-0">
                <AlertCircle
                  size={17}
                  strokeWidth={1.75}
                  className="mt-0.5 shrink-0"
                  aria-hidden="true"
                />
                <span>{networkError}</span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => void runLookup(selectedPeriod)}
                  className="inline-flex items-center gap-1 rounded-lg border border-rose-300 bg-white px-2.5 py-1 text-xs font-semibold text-rose-800 hover:bg-rose-100 focus:outline-none focus:ring-2 focus:ring-rose-700"
                >
                  <RefreshCw size={12} strokeWidth={2} aria-hidden="true" />
                  <span>Retry</span>
                </button>
                <button
                  type="button"
                  aria-label="Dismiss alert"
                  onClick={() => setNetworkError(null)}
                  className="rounded p-1 text-rose-700 hover:bg-rose-100 focus:outline-none focus:ring-2 focus:ring-rose-700"
                >
                  <X size={14} strokeWidth={2} aria-hidden="true" />
                </button>
              </div>
            </div>
          )}

          {!result && (
            <div className="space-y-4">
              <section className="rounded-2xl border border-[#e2e7e4] bg-white p-6 sm:p-7 shadow-sm ring-1 ring-slate-900/[0.03] space-y-5">
                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-emerald-700">
                    Self-Service Verification
                  </p>
                  <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-[#101917]">
                    Check your fee payment status
                  </h1>
                  <p className="text-xs leading-relaxed text-[#5e6d69]">
                    Enter your Student ID and official school email to view your itemized
                    PAID/UNPAID fees and print a personal payment slip. No account registration
                    required.
                  </p>
                </div>

                {lookupError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-sm text-amber-900"
                  >
                    <AlertCircle
                      size={16}
                      strokeWidth={2}
                      className="mt-0.5 shrink-0"
                      aria-hidden="true"
                    />
                    <span>{lookupError}</span>
                  </div>
                )}

                <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-4">
                  <div>
                    <label
                      htmlFor="portal-student-id"
                      className="mb-1.5 block text-sm font-medium text-[#101917]"
                    >
                      Student ID
                    </label>
                    <div className="relative">
                      <Hash
                        size={16}
                        strokeWidth={2}
                        className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#5e6d69]"
                        aria-hidden="true"
                      />
                      <input
                        id="portal-student-id"
                        type="text"
                        autoComplete="off"
                        value={studentId}
                        onChange={(e) => setStudentId(e.target.value)}
                        disabled={isPending}
                        aria-invalid={Boolean(fieldErrors.studentId)}
                        aria-describedby={
                          fieldErrors.studentId ? "portal-student-id-error" : undefined
                        }
                        placeholder="e.g. 2024-00123"
                        className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-10 pr-3.5 font-mono text-sm text-[#101917] placeholder:text-slate-400 transition focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20 disabled:bg-slate-50"
                      />
                    </div>
                    {fieldErrors.studentId && (
                      <p
                        id="portal-student-id-error"
                        className="mt-1.5 text-xs font-medium text-rose-700"
                      >
                        {fieldErrors.studentId}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="portal-school-email"
                      className="mb-1.5 block text-sm font-medium text-[#101917]"
                    >
                      School Email
                    </label>
                    <div className="relative">
                      <Mail
                        size={16}
                        strokeWidth={2}
                        className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#5e6d69]"
                        aria-hidden="true"
                      />
                      <input
                        id="portal-school-email"
                        type="email"
                        autoComplete="email"
                        value={schoolEmail}
                        onChange={(e) => setSchoolEmail(e.target.value)}
                        disabled={isPending}
                        aria-invalid={Boolean(fieldErrors.schoolEmail)}
                        aria-describedby={
                          fieldErrors.schoolEmail ? "portal-school-email-error" : undefined
                        }
                        placeholder="e.g. juan.delacruz@wmsu.edu.ph"
                        className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-10 pr-3.5 text-sm text-[#101917] placeholder:text-slate-400 transition focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20 disabled:bg-slate-50"
                      />
                    </div>
                    {fieldErrors.schoolEmail && (
                      <p
                        id="portal-school-email-error"
                        className="mt-1.5 text-xs font-medium text-rose-700"
                      >
                        {fieldErrors.schoolEmail}
                      </p>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={isPending}
                    className="mt-1 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-800 focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {isPending ? (
                      <Loader2
                        size={16}
                        strokeWidth={2}
                        className="animate-spin"
                        aria-hidden="true"
                      />
                    ) : (
                      <Search size={16} strokeWidth={2} aria-hidden="true" />
                    )}
                    <span>{isPending ? "Looking up status..." : "Check Payment Status"}</span>
                  </button>
                </form>
              </section>

              {isPending && (
                <div
                  aria-hidden="true"
                  className="animate-pulse overflow-hidden rounded-2xl border border-[#e2e7e4] bg-white shadow-xs"
                >
                  <div className="bg-[#0e1b18]/10 px-5 py-5 space-y-2">
                    <div className="h-5 w-44 rounded bg-slate-200" />
                    <div className="h-3.5 w-32 rounded bg-slate-200/80" />
                  </div>
                  <div className="p-5 space-y-3">
                    <div className="h-14 w-full rounded-xl bg-slate-100" />
                    <div className="h-14 w-full rounded-xl bg-slate-100" />
                  </div>
                </div>
              )}
            </div>
          )}

          {result && !showingSlip && (
            <StudentStatusCard
              data={result}
              selectedPeriod={selectedPeriod}
              isFiltering={isFiltering}
              onChangePeriod={(p) => void handleChangePeriod(p)}
              onViewSlip={() => setShowingSlip(true)}
              onResetLookup={handleResetLookup}
            />
          )}

          {result && showingSlip && (
            <PortalSlipView data={result} onBack={() => setShowingSlip(false)} />
          )}

          <p className="text-center text-[11px] leading-relaxed text-[#5e6d69] print:hidden">
            Records are protected and rate-limited. Only an exact Student ID + School Email
            match can view payment status.
          </p>
        </div>
      </main>
    </div>
  );
}
