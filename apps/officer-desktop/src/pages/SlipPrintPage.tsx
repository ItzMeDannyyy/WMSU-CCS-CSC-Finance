import type { AuditSummarySlipPayload, StudentSlipPayload } from "@csc/shared";
import { AlertCircle, ArrowLeft, Printer, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  ApiClientError,
  getAuditSummarySlipApi,
  getStudentSlipApi,
} from "../api/client";
import { AuditSummarySlipView } from "../components/AuditSummarySlipView";
import { StudentSlipView } from "../components/StudentSlipView";

interface SlipPrintPageProps {
  mode: "student" | "audit-summary";
}

type SlipLoadState =
  | { kind: "loading" }
  | { kind: "student"; data: StudentSlipPayload }
  | { kind: "audit"; data: AuditSummarySlipPayload }
  | { kind: "error"; message: string };

async function loadSlip(
  mode: "student" | "audit-summary",
  studentId: string | undefined,
  searchParams: URLSearchParams,
  signal?: AbortSignal
): Promise<SlipLoadState | null> {
  try {
    if (mode === "student") {
      if (!studentId) {
        return { kind: "error", message: "Student ID is missing from URL." };
      }
      const res = await getStudentSlipApi(
        studentId,
        {
          academicPeriod: searchParams.get("academicPeriod") || undefined,
          batchId: searchParams.get("batchId") || undefined,
        },
        signal
      );
      return { kind: "student", data: res.slip };
    }

    const res = await getAuditSummarySlipApi(
      {
        academicPeriod: searchParams.get("academicPeriod") || undefined,
        from: searchParams.get("from") || undefined,
        to: searchParams.get("to") || undefined,
        feeCategoryId: searchParams.get("feeCategoryId") || undefined,
        officerId: searchParams.get("officerId") || undefined,
      },
      signal
    );
    return { kind: "audit", data: res.slip };
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      return null;
    }
    return {
      kind: "error",
      message:
        err instanceof ApiClientError
          ? err.message
          : "Cannot reach finance server to generate slip — retry.",
    };
  }
}

export function SlipPrintPage({ mode }: SlipPrintPageProps) {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [state, setState] = useState<SlipLoadState>({ kind: "loading" });

  const backTo = mode === "student" ? "/collect" : "/audit";
  const backLabel = mode === "student" ? "Back to Collection" : "Back to Audit Ledger";
  const maxWidthClass = mode === "student" ? "max-w-3xl" : "max-w-4xl";

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (
        event.key !== "Escape" ||
        event.repeat ||
        event.defaultPrevented ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey
      ) {
        return;
      }
      if (document.querySelector('[role="dialog"]')) {
        return;
      }
      event.preventDefault();
      navigate(backTo);
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [backTo, navigate]);

  useEffect(() => {
    const controller = new AbortController();
    void loadSlip(mode, id, searchParams, controller.signal).then((result) => {
      if (!controller.signal.aborted && result) {
        setState(result);
      }
    });
    return () => {
      controller.abort();
    };
  }, [mode, id, searchParams]);

  const handleRetry = useCallback(async () => {
    setState({ kind: "loading" });
    const result = await loadSlip(mode, id, searchParams);
    if (result) {
      setState(result);
    }
  }, [mode, id, searchParams]);

  return (
    <div className="space-y-5 animate-[fade-up_160ms_ease-out]">
      <div
        className={`mx-auto flex ${maxWidthClass} flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e2e7e4] bg-white px-4 py-3 shadow-xs print:hidden`}
      >
        <Link
          to={backTo}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300/90 bg-white px-3 py-2 text-sm font-medium text-[#4a5854] transition hover:bg-slate-50 hover:text-[#101917] focus:outline-none focus:ring-2 focus:ring-emerald-700"
        >
          <ArrowLeft size={16} strokeWidth={2} aria-hidden="true" />
          <span>{backLabel}</span>
          <kbd className="ml-1 hidden sm:inline rounded border border-slate-300 bg-[#f6f7f6] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#5e6d69]">
            Esc
          </kbd>
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <span className="hidden sm:inline text-xs text-[#5e6d69] mr-1">
            Print-ready document
          </span>
          <button
            type="button"
            onClick={() => void handleRetry()}
            disabled={state.kind === "loading"}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300/90 bg-white px-3 py-2 text-sm font-medium text-[#4a5854] hover:bg-slate-50 hover:text-[#101917] focus:outline-none focus:ring-2 focus:ring-emerald-700 disabled:opacity-60"
          >
            <RefreshCw
              size={15}
              strokeWidth={2}
              className={state.kind === "loading" ? "animate-spin" : ""}
              aria-hidden="true"
            />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            disabled={state.kind !== "student" && state.kind !== "audit"}
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-800 focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Printer size={16} strokeWidth={2} aria-hidden="true" />
            <span>Print / Save PDF</span>
          </button>
        </div>
      </div>

      {state.kind === "loading" && (
        <div
          className={`mx-auto ${maxWidthClass} animate-pulse rounded-2xl border border-[#e2e7e4] bg-white p-8 sm:p-10 shadow-md space-y-5`}
        >
          <div className="flex items-start justify-between border-b-2 border-slate-200 pb-5">
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 rounded-xl bg-slate-200" />
              <div className="space-y-2">
                <div className="h-3 w-40 rounded bg-slate-100" />
                <div className="h-5 w-56 rounded bg-slate-200" />
              </div>
            </div>
            <div className="h-8 w-32 rounded bg-slate-100" />
          </div>
          <div className="h-20 w-full rounded-xl bg-[#f6f7f6]" />
          <div className="space-y-3">
            <div className="h-8 w-full rounded bg-slate-100" />
            <div className="h-8 w-full rounded bg-slate-100" />
            <div className="h-8 w-full rounded bg-slate-100" />
          </div>
        </div>
      )}

      {state.kind === "error" && (
        <div
          role="alert"
          className={`mx-auto flex ${maxWidthClass} flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-5 py-4 text-sm text-rose-800`}
        >
          <div className="flex items-center gap-2">
            <AlertCircle size={18} strokeWidth={1.75} className="shrink-0" aria-hidden="true" />
            <span>{state.message}</span>
          </div>
          <button
            type="button"
            onClick={() => void handleRetry()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-800 hover:bg-rose-100 focus:outline-none focus:ring-2 focus:ring-rose-700"
          >
            <RefreshCw size={13} strokeWidth={2} aria-hidden="true" />
            <span>Retry</span>
          </button>
        </div>
      )}

      {state.kind === "student" && <StudentSlipView slip={state.data} />}
      {state.kind === "audit" && <AuditSummarySlipView slip={state.data} />}
    </div>
  );
}
