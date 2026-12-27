import type {
  CreatePaymentsResponse,
  StudentFeeStatusItem,
  StudentWithFees,
} from "@csc/shared";
import { AlertCircle, CreditCard, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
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

  const [searchText, setSearchText] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [academicPeriods, setAcademicPeriods] = useState<string[]>([]);
  const [selectedPeriod, setSelectedPeriod] = useState("");
  const [students, setStudents] = useState<StudentWithFees[]>([]);
  const [total, setTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [voidTarget, setVoidTarget] = useState<{
    student: StudentWithFees;
    fee: StudentFeeStatusItem;
  } | null>(null);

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
    <div className="max-w-5xl space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Collection Workspace
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Search students and mark individual fee categories as paid. Use Tab and Space to
            select fees and Enter to confirm.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void refresh()}
          disabled={isLoading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:ring-offset-1 disabled:opacity-60"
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

      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <StudentSearchBar
          inputId="collect-search-input"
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
            setIsLoading(true);
            setSelectedPeriod(e.target.value);
          }}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
        >
          <option value="">All Academic Periods</option>
          {academicPeriods.map((period) => (
            <option key={period} value={period}>
              {period}
            </option>
          ))}
        </select>
      </div>

      {loadError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          <div className="flex items-center gap-2">
            <AlertCircle size={18} strokeWidth={1.75} aria-hidden="true" />
            <span>{loadError}</span>
          </div>
          <button
            type="button"
            onClick={() => void refresh()}
            className="inline-flex items-center gap-1.5 rounded-md border border-rose-300 bg-white px-3 py-1.5 text-xs font-medium text-rose-800 hover:bg-rose-100"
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
              className="animate-pulse rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3"
            >
              <div className="h-5 w-48 rounded bg-slate-200" />
              <div className="h-3.5 w-64 rounded bg-slate-100" />
              <div className="h-12 w-full rounded bg-slate-100" />
              <div className="h-12 w-full rounded bg-slate-100" />
            </div>
          ))}
        </div>
      )}

      {!isLoading && !loadError && students.length === 0 && (
        <section className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-500">
            <CreditCard size={22} strokeWidth={1.5} aria-hidden="true" />
          </div>
          <h2 className="text-sm font-semibold text-slate-900">
            {debouncedQuery.trim().length > 0
              ? "No matching students found"
              : "No students imported yet"}
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            {debouncedQuery.trim().length > 0
              ? "Check the student name, student ID, or school email and try again."
              : "Ask a Finance Admin to import the college CSV roster under Student Roster."}
          </p>
        </section>
      )}

      {!isLoading && students.length > 0 && (
        <div className="space-y-4">
          <p className="text-xs font-medium text-slate-500">
            Showing {students.length} of {total} matching student{total === 1 ? "" : "s"}
          </p>
          {students.map((student) => (
            <StudentFeeChecklist
              key={student.id}
              student={student}
              isAdmin={isAdmin}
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
