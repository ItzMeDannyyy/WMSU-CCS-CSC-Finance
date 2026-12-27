import type { AuditSummarySlipPayload, StudentSlipPayload } from "@csc/shared";
import { AlertCircle, ArrowLeft, Printer, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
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
  const [state, setState] = useState<SlipLoadState>({ kind: "loading" });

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

  const backTo = mode === "student" ? "/collect" : "/audit";
  const backLabel = mode === "student" ? "Back to Collection" : "Back to Audit Ledger";

  return (
    <div className="space-y-5">
      <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 print:hidden">
        <Link
          to={backTo}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          <ArrowLeft size={16} strokeWidth={2} aria-hidden="true" />
          <span>{backLabel}</span>
        </Link>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void handleRetry()}
            disabled={state.kind === "loading"}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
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
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Printer size={16} strokeWidth={2} aria-hidden="true" />
            <span>Print / Save PDF</span>
          </button>
        </div>
      </div>

      {state.kind === "loading" && (
        <div className="mx-auto max-w-3xl animate-pulse rounded-xl border border-slate-200 bg-white p-8 shadow-sm space-y-4">
          <div className="h-10 w-64 rounded bg-slate-200" />
          <div className="h-16 w-full rounded bg-slate-100" />
          <div className="h-32 w-full rounded bg-slate-100" />
        </div>
      )}

      {state.kind === "error" && (
        <div
          role="alert"
          className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 px-5 py-4 text-sm text-rose-800"
        >
          <div className="flex items-center gap-2">
            <AlertCircle size={18} strokeWidth={1.75} aria-hidden="true" />
            <span>{state.message}</span>
          </div>
          <button
            type="button"
            onClick={() => void handleRetry()}
            className="inline-flex items-center gap-1.5 rounded-md border border-rose-300 bg-white px-3 py-1.5 text-xs font-medium text-rose-800 hover:bg-rose-100"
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
