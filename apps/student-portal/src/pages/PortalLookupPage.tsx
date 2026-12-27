import type { PortalLookupResponse } from "@csc/shared";
import { AlertCircle, GraduationCap, Loader2, RefreshCw, Search, X } from "lucide-react";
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
  const [selectedPeriod, setSelectedPeriod] = useState("");
  const [showingSlip, setShowingSlip] = useState(false);

  async function runLookup(period?: string) {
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

  async function handleChangePeriod(period: string) {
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
    <main className="min-h-screen bg-slate-50 px-4 py-8 sm:py-12 print:bg-white print:p-0">
      <div className="mx-auto w-full max-w-xl space-y-5 print:max-w-none">
        <header className="flex items-center gap-3 print:hidden">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-700 text-white">
            <GraduationCap size={22} strokeWidth={1.9} aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-slate-900">
              WMSU-CCS CSC Portal
            </h1>
            <p className="text-xs text-slate-600">
              Optional self-service student payment status lookup
            </p>
          </div>
        </header>

        {networkError && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 print:hidden"
          >
            <div className="flex items-start gap-2">
              <AlertCircle
                size={17}
                strokeWidth={1.75}
                className="mt-0.5 shrink-0"
                aria-hidden="true"
              />
              <span>{networkError}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => void runLookup(selectedPeriod)}
                className="inline-flex items-center gap-1 rounded border border-rose-300 bg-white px-2.5 py-1 text-xs font-medium text-rose-800 hover:bg-rose-100"
              >
                <RefreshCw size={12} strokeWidth={2} aria-hidden="true" />
                <span>Retry</span>
              </button>
              <button
                type="button"
                aria-label="Dismiss alert"
                onClick={() => setNetworkError(null)}
                className="rounded p-1 text-rose-700 hover:bg-rose-100"
              >
                <X size={14} strokeWidth={2} aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {!result && (
          <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Enter Student ID and School Email
              </h2>
              <p className="mt-1 text-xs text-slate-600">
                View strictly your own itemized PAID/UNPAID fee statuses and print your
                payment slip. No account registration is required.
              </p>
            </div>

            {lookupError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-sm text-amber-900"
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
                  className="block text-sm font-medium text-slate-700 mb-1"
                >
                  Student ID
                </label>
                <input
                  id="portal-student-id"
                  type="text"
                  autoComplete="off"
                  value={studentId}
                  onChange={(e) => setStudentId(e.target.value)}
                  disabled={isPending}
                  placeholder="e.g. 2024-00123"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20 disabled:bg-slate-50"
                />
                {fieldErrors.studentId && (
                  <p className="mt-1 text-xs font-medium text-rose-700">
                    {fieldErrors.studentId}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="portal-school-email"
                  className="block text-sm font-medium text-slate-700 mb-1"
                >
                  School Email
                </label>
                <input
                  id="portal-school-email"
                  type="email"
                  autoComplete="email"
                  value={schoolEmail}
                  onChange={(e) => setSchoolEmail(e.target.value)}
                  disabled={isPending}
                  placeholder="e.g. juan.delacruz@wmsu.edu.ph"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20 disabled:bg-slate-50"
                />
                {fieldErrors.schoolEmail && (
                  <p className="mt-1 text-xs font-medium text-rose-700">
                    {fieldErrors.schoolEmail}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={isPending}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isPending ? (
                  <Loader2 size={16} strokeWidth={2} className="animate-spin" aria-hidden="true" />
                ) : (
                  <Search size={16} strokeWidth={2} aria-hidden="true" />
                )}
                <span>{isPending ? "Looking up status..." : "Check Payment Status"}</span>
              </button>
            </form>
          </section>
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

        <p className="text-center text-[11px] text-slate-500 print:hidden">
          Records are protected and rate-limited. Only an exact Student ID + School Email
          match can view payment status.
        </p>
      </div>
    </main>
  );
}
