import {
  ACADEMIC_PERIODS,
  isAcademicPeriod,
  type AcademicPeriod,
  type CreatePaymentsResponse,
  type StudentFeeStatusItem,
  type StudentWithFees,
} from "@csc/shared";
import { AlertCircle, CreditCard, RefreshCw, ShieldCheck } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ApiClientError,
  listFeesApi,
  listStudentsApi,
  recordPaymentsApi,
  voidPaymentApi,
} from "../api/client";
import { StudentFeeChecklist } from "../components/StudentFeeChecklist";
import { StudentSearchBar } from "../components/StudentSearchBar";
import { VoidPaymentModal } from "../components/VoidPaymentModal";
import { useOfficerAuth } from "../hooks/useOfficerAuth";

const PAGE_SIZE = 25;

type LoadResult =
  | { ok: true; students: StudentWithFees[]; total: number }
  | { ok: false; aborted: boolean; message: string };

async function fetchCollectionList(
  q: string,
  academicPeriod: string,
  signal?: AbortSignal
): Promise<LoadResult> {
  try {
    const response = await listStudentsApi(
      {
        q: q.trim() || undefined,
        academicPeriod: academicPeriod || undefined,
        limit: PAGE_SIZE,
        offset: 0,
      },
      signal
    );
    return { ok: true, students: response.students, total: response.total };
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      return { ok: false, aborted: true, message: "" };
    }
    const message =
      err instanceof ApiClientError
        ? err.message
        : "Cannot reach finance server to load students — retry.";
    return { ok: false, aborted: false, message };
  }
}

export function CollectPage() {
  const { officer } = useOfficerAuth();
  const isAdmin = officer?.role === "FINANCE_ADMIN";
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const [searchText, setSearchText] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [academicPeriods, setAcademicPeriods] = useState<AcademicPeriod[]>([
    ...ACADEMIC_PERIODS,
  ]);
  const [selectedPeriod, setSelectedPeriod] = useState<AcademicPeriod | "">("");
  const [students, setStudents] = useState<StudentWithFees[]>([]);
  const [total, setTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [voidTarget, setVoidTarget] = useState<{
    student: StudentWithFees;
    fee: StudentFeeStatusItem;
  } | null>(null);

  useEffect(() => {
    function handleSlashShortcut(event: KeyboardEvent) {
      if (event.key !== "/" || event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName;
      if (
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        tag === "SELECT" ||
        target?.isContentEditable
      ) {
        return;
      }
      event.preventDefault();
      searchInputRef.current?.focus();
    }
    window.addEventListener("keydown", handleSlashShortcut);
    return () => {
      window.removeEventListener("keydown", handleSlashShortcut);
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void listFeesApi({ includeInactive: true }, controller.signal)
      .then((res) => {
        if (!controller.signal.aborted) {
          setAcademicPeriods(res.academicPeriods);
        }
      })
      .catch(() => {
        // Non-fatal: student list still works without period filter options
      });
    return () => {
      controller.abort();
    };
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(searchText);
    }, 200);
    return () => {
      window.clearTimeout(timer);
    };
  }, [searchText]);

  useEffect(() => {
    const controller = new AbortController();
    void fetchCollectionList(debouncedQuery, selectedPeriod, controller.signal).then((result) => {
      if (controller.signal.aborted) return;
      if (result.ok) {
        setStudents(result.students);
        setTotal(result.total);
        setLoadError(null);
      } else if (!result.aborted) {
        setLoadError(result.message);
      }
      setIsLoading(false);
    });
    return () => {
      controller.abort();
    };
  }, [debouncedQuery, selectedPeriod]);

  const refresh = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    const result = await fetchCollectionList(debouncedQuery, selectedPeriod);
    if (result.ok) {
      setStudents(result.students);
      setTotal(result.total);
    } else if (!result.aborted) {
      setLoadError(result.message);
    }
    setIsLoading(false);
  }, [debouncedQuery, selectedPeriod]);

  async function handleConfirmPayment(
    studentId: string,
    feeCategoryIds: string[]
  ): Promise<CreatePaymentsResponse> {
    const res = await recordPaymentsApi({ studentId, feeCategoryIds });
    await refresh();
    return res;
  }

  async function handleConfirmVoid(paymentId: string, reason: string): Promise<void> {
    await voidPaymentApi(paymentId, { reason });
    await refresh();
  }

  return (
    <div className="max-w-5xl space-y-6 animate-[fade-up_160ms_ease-out]">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-emerald-700">
            Collection Operations
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#101917]">
            Collection Workspace
          </h1>
          <p className="mt-1 text-sm text-[#5e6d69]">
            Press <kbd className="rounded border border-slate-300 bg-white px-1.5 py-0.5 font-mono text-[11px] font-medium text-slate-700">/</kbd>{" "}
            to search, Tab and Space to select fees, and Enter to confirm.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void refresh()}
          disabled={isLoading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300/90 bg-white px-3.5 py-2 text-sm font-medium text-[#4a5854] shadow-2xs transition hover:bg-slate-50 hover:text-[#101917] focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:ring-offset-1 disabled:opacity-60"
        >
          <RefreshCw
            size={15}
            strokeWidth={2}
            className={isLoading ? "animate-spin" : ""}
            aria-hidden="true"
          />
          <span>Refresh</span>
        </button>
      </header>

      {!isAdmin &&
        (officer?.assignedFeeCategoryId && officer.assignedFeeCategoryName ? (
          <div className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
            <ShieldCheck
              size={17}
              strokeWidth={2}
              className="shrink-0 text-emerald-700"
              aria-hidden="true"
            />
            <span>
              Assigned Fee:{" "}
              <span className="font-semibold">
                {officer.assignedFeeCategoryName}
                {officer.assignedFeeAcademicPeriod
                  ? ` (${officer.assignedFeeAcademicPeriod})`
                  : ""}
              </span>{" "}
              — You can only collect payments for this fee category.
            </span>
          </div>
        ) : (
          <div
            role="alert"
            className="flex items-center gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
          >
            <AlertCircle
              size={17}
              strokeWidth={2}
              className="shrink-0 text-amber-700"
              aria-hidden="true"
            />
            <span>
              Your Council Collector account has no assigned fee category yet. Contact a
              Finance Admin to assign one before collecting payments.
            </span>
          </div>
        ))}

      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-[#e2e7e4] bg-white p-3.5 sm:p-4 shadow-xs">
        <StudentSearchBar
          inputId="collect-search-input"
          inputRef={searchInputRef}
          shortcutHint="/"
          value={searchText}
          onChange={(next) => {
            setIsLoading(true);
            setSearchText(next);
          }}
        />
        <select
          aria-label="Filter by academic period"
          value={selectedPeriod}
          onChange={(e) => {
            const next = e.target.value;
            setIsLoading(true);
            setSelectedPeriod(next === "" ? "" : isAcademicPeriod(next) ? next : "");
          }}
          className="w-full sm:w-auto rounded-lg border border-slate-300/90 bg-white px-3.5 py-2.5 text-sm text-[#101917] transition focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
        >
          <option value="">All Academic Periods</option>
          {academicPeriods.map((period) => (
            <option key={period} value={period}>
              {period}
            </option>
          ))}
        </select>
        {!isLoading && !loadError && (
          <span className="inline-flex shrink-0 items-center rounded-full border border-[#e2e7e4] bg-[#f1f4f2] px-3 py-1 font-mono text-xs font-medium text-[#4a5854]">
            {students.length} / {total}
          </span>
        )}
      </div>

      {loadError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          <div className="flex items-center gap-2">
            <AlertCircle size={18} strokeWidth={1.75} className="shrink-0" aria-hidden="true" />
            <span>{loadError}</span>
          </div>
          <button
            type="button"
            onClick={() => void refresh()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-800 hover:bg-rose-100 focus:outline-none focus:ring-2 focus:ring-rose-700"
          >
            <RefreshCw size={13} strokeWidth={2} aria-hidden="true" />
            <span>Retry</span>
          </button>
        </div>
      )}

      {isLoading && (
        <div className="space-y-4">
          {Array.from({ length: 2 }).map((_, idx) => (
            <div
              key={idx}
              className="animate-pulse overflow-hidden rounded-2xl border border-[#e2e7e4] bg-white shadow-xs"
            >
              <div className="flex items-center justify-between gap-4 border-b border-[#e2e7e4] bg-[#f6f7f6]/70 px-5 py-4">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-full bg-slate-200" />
                  <div className="space-y-1.5">
                    <div className="h-4 w-44 rounded bg-slate-200" />
                    <div className="h-3 w-56 rounded bg-slate-100" />
                  </div>
                </div>
                <div className="h-8 w-28 rounded-lg bg-slate-200" />
              </div>
              <div className="space-y-3 p-5">
                <div className="h-14 w-full rounded-xl bg-slate-100" />
                <div className="h-14 w-full rounded-xl bg-slate-100" />
                <div className="h-12 w-full rounded-xl bg-[#f1f4f2]" />
              </div>
            </div>
          ))}
        </div>
      )}

      {!isLoading && !loadError && students.length === 0 && (
        <section className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#f1f4f2] text-[#5e6d69]">
            <CreditCard size={24} strokeWidth={1.5} aria-hidden="true" />
          </div>
          <h2 className="text-sm font-semibold text-[#101917]">
            {debouncedQuery.trim().length > 0
              ? "No matching students found"
              : "No students imported yet"}
          </h2>
          <p className="mx-auto mt-1 max-w-md text-xs text-[#5e6d69]">
            {debouncedQuery.trim().length > 0
              ? "Check the student name, student ID, or school email and try again."
              : "Ask a Finance Admin to import the college CSV roster under Student Roster."}
          </p>
          {debouncedQuery.trim().length > 0 && (
            <button
              type="button"
              onClick={() => {
                setIsLoading(true);
                setSearchText("");
              }}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-[#4a5854] hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-emerald-700"
            >
              Clear Search
            </button>
          )}
        </section>
      )}

      {!isLoading && students.length > 0 && (
        <div className="space-y-4">
          <p className="text-xs font-medium text-[#5e6d69]">
            Showing <span className="font-mono text-[#101917]">{students.length}</span> of{" "}
            <span className="font-mono text-[#101917]">{total}</span> matching student
            {total === 1 ? "" : "s"}
          </p>
          {students.map((student) => (
            <StudentFeeChecklist
              key={student.id}
              student={student}
              isAdmin={isAdmin}
              assignedFeeCategoryId={
                isAdmin ? null : (officer?.assignedFeeCategoryId ?? null)
              }
              onConfirmPayment={handleConfirmPayment}
              onOpenVoid={(st, fee) => setVoidTarget({ student: st, fee })}
            />
          ))}
        </div>
      )}

      {voidTarget && (
        <VoidPaymentModal
          student={voidTarget.student}
          fee={voidTarget.fee}
          onClose={() => setVoidTarget(null)}
          onConfirmVoid={handleConfirmVoid}
        />
      )}
    </div>
  );
}
