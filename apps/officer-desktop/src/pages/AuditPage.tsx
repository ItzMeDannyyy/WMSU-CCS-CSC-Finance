import {
  formatPhp,
  type AuditOfficerSummary,
  type AuditSummaryResponse,
  type FeeCategoryRecord,
} from "@csc/shared";
import { AlertCircle, ClipboardCheck, Printer, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ApiClientError, getAuditSummaryApi, listFeesApi } from "../api/client";
import { AuditLogTable } from "../components/AuditLogTable";
import { CategorySummaryCards } from "../components/CategorySummaryCards";
import { useOfficerAuth } from "../hooks/useOfficerAuth";

const EMPTY_SUMMARY: AuditSummaryResponse = {
  categories: [],
  officers: [],
  totals: { collectedCentavos: 0, voidedCentavos: 0, paidCount: 0, voidedCount: 0 },
};

type SummaryResult =
  | { ok: true; data: AuditSummaryResponse }
  | { ok: false; aborted: boolean; kind: "validation" | "network"; message: string };

async function fetchAuditSummary(
  params: {
    academicPeriod?: string;
    feeCategoryId?: string;
    officerId?: string;
    from?: string;
    to?: string;
  },
  signal?: AbortSignal
): Promise<SummaryResult> {
  try {
    const data = await getAuditSummaryApi(params, signal);
    return { ok: true, data };
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      return { ok: false, aborted: true, kind: "network", message: "" };
    }
    if (err instanceof ApiClientError && err.code === "VALIDATION_ERROR") {
      return { ok: false, aborted: false, kind: "validation", message: err.message };
    }
    const message =
      err instanceof ApiClientError
        ? err.message
        : "Cannot reach finance server to load audit summary — retry.";
    return { ok: false, aborted: false, kind: "network", message };
  }
}

export function AuditPage() {
  const { officer } = useOfficerAuth();
  const isAdmin = officer?.role === "FINANCE_ADMIN";

  const [academicPeriods, setAcademicPeriods] = useState<string[]>([]);
  const [feeOptions, setFeeOptions] = useState<FeeCategoryRecord[]>([]);
  const [officerOptions, setOfficerOptions] = useState<AuditOfficerSummary[]>([]);

  const [academicPeriod, setAcademicPeriod] = useState("");
  const [feeCategoryId, setFeeCategoryId] = useState("");
  const [officerId, setOfficerId] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const [summary, setSummary] = useState<AuditSummaryResponse>(EMPTY_SUMMARY);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [apiValidationError, setApiValidationError] = useState<string | null>(null);
  const [refreshSignal, setRefreshSignal] = useState(0);

  const dateRangeInvalid = Boolean(fromDate && toDate && fromDate > toDate);
  const validationError = dateRangeInvalid
    ? "Start date (from) must not be after end date (to)."
    : apiValidationError;

  useEffect(() => {
    const controller = new AbortController();
    void listFeesApi({ includeInactive: true }, controller.signal)
      .then((res) => {
        if (!controller.signal.aborted) {
          setAcademicPeriods(res.academicPeriods);
          setFeeOptions(res.fees);
        }
      })
      .catch(() => {
        // Non-fatal: filter dropdown degrades gracefully
      });
    return () => {
      controller.abort();
    };
  }, []);

  useEffect(() => {
    if (dateRangeInvalid) {
      return;
    }
    const controller = new AbortController();
    void fetchAuditSummary(
      {
        academicPeriod: academicPeriod || undefined,
        feeCategoryId: feeCategoryId || undefined,
        officerId: officerId || undefined,
        from: fromDate || undefined,
        to: toDate || undefined,
      },
      controller.signal
    ).then((result) => {
      if (controller.signal.aborted) return;
      if (result.ok) {
        setSummary(result.data);
        setLoadError(null);
        setApiValidationError(null);
        if (!officerId) {
          setOfficerOptions(result.data.officers);
        }
      } else if (!result.aborted) {
        if (result.kind === "validation") {
          setApiValidationError(result.message);
          setLoadError(null);
        } else {
          setLoadError(result.message);
          setApiValidationError(null);
        }
      }
      setIsLoading(false);
    });
    return () => {
      controller.abort();
    };
  }, [academicPeriod, feeCategoryId, officerId, fromDate, toDate, dateRangeInvalid, refreshSignal]);

  const handleRefresh = useCallback(() => {
    if (dateRangeInvalid) return;
    setIsLoading(true);
    setLoadError(null);
    setApiValidationError(null);
    setRefreshSignal((prev) => prev + 1);
  }, [dateRangeInvalid]);

  const slipParams = new URLSearchParams();
  if (academicPeriod) slipParams.set("academicPeriod", academicPeriod);
  if (feeCategoryId) slipParams.set("feeCategoryId", feeCategoryId);
  if (officerId) slipParams.set("officerId", officerId);
  if (fromDate) slipParams.set("from", fromDate);
  if (toDate) slipParams.set("to", toDate);
  const slipQuery = slipParams.toString();

  const hasCollections =
    summary.totals.paidCount > 0 || summary.totals.voidedCount > 0;

  return (
    <div className="max-w-6xl space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Audit Ledger &amp; Logs
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Live exact-centavo collection reconciliation across individual fee categories and
            collecting officers (dates filtered in Asia/Manila PHT).
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleRefresh}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
          >
            <RefreshCw
              size={15}
              strokeWidth={2}
              className={isLoading ? "animate-spin" : ""}
              aria-hidden="true"
            />
            <span>Refresh</span>
          </button>
          {isAdmin && (
            <Link
              to={`/slips/audit-summary${slipQuery ? `?${slipQuery}` : ""}`}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-sm font-medium text-white hover:bg-slate-800"
            >
              <Printer size={16} strokeWidth={2} aria-hidden="true" />
              <span>Audit Summary Slip</span>
            </Link>
          )}
        </div>
      </header>

      <section className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-5">
        <div>
          <label
            htmlFor="audit-period"
            className="mb-1 block text-xs font-medium text-slate-600"
          >
            Academic Period
          </label>
          <select
            id="audit-period"
            value={academicPeriod}
            onChange={(e) => {
              setIsLoading(true);
              setAcademicPeriod(e.target.value);
            }}
            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
          >
            <option value="">All Periods</option>
            {academicPeriods.map((period) => (
              <option key={period} value={period}>
                {period}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="audit-fee" className="mb-1 block text-xs font-medium text-slate-600">
            Fee Category
          </label>
          <select
            id="audit-fee"
            value={feeCategoryId}
            onChange={(e) => {
              setIsLoading(true);
              setFeeCategoryId(e.target.value);
            }}
            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
          >
            <option value="">All Fees</option>
            {feeOptions.map((fee) => (
              <option key={fee.id} value={fee.id}>
                {fee.name} ({fee.academicPeriod})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="audit-officer"
            className="mb-1 block text-xs font-medium text-slate-600"
          >
            Collecting Officer
          </label>
          <select
            id="audit-officer"
            value={officerId}
            onChange={(e) => {
              setIsLoading(true);
              setOfficerId(e.target.value);
            }}
            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
          >
            <option value="">All Officers</option>
            {officerOptions.map((item) => (
              <option key={item.officerId} value={item.officerId}>
                {item.fullName}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="audit-from" className="mb-1 block text-xs font-medium text-slate-600">
            From Date (PHT)
          </label>
          <input
            id="audit-from"
            type="date"
            value={fromDate}
            onChange={(e) => {
              setIsLoading(true);
              setFromDate(e.target.value);
            }}
            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
          />
        </div>

        <div>
          <label htmlFor="audit-to" className="mb-1 block text-xs font-medium text-slate-600">
            To Date (PHT)
          </label>
          <input
            id="audit-to"
            type="date"
            value={toDate}
            onChange={(e) => {
              setIsLoading(true);
              setToDate(e.target.value);
            }}
            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
          />
        </div>
      </section>

      {validationError && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
        >
          <AlertCircle size={18} strokeWidth={1.75} aria-hidden="true" />
          <span>{validationError}</span>
        </div>
      )}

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
            onClick={handleRefresh}
            className="inline-flex items-center gap-1.5 rounded-md border border-rose-300 bg-white px-3 py-1.5 text-xs font-medium text-rose-800 hover:bg-rose-100"
          >
            <RefreshCw size={13} strokeWidth={2} aria-hidden="true" />
            <span>Retry</span>
          </button>
        </div>
      )}

      {isLoading && !dateRangeInvalid && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="h-24 animate-pulse rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="h-3 w-28 rounded bg-slate-100" />
              <div className="mt-3 h-7 w-24 rounded bg-slate-200" />
            </div>
          ))}
        </div>
      )}

      {(!isLoading || dateRangeInvalid) && !loadError && !validationError && (
        <>
          <CategorySummaryCards categories={summary.categories} totals={summary.totals} />

          {!hasCollections && (
            <section className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-8 text-center">
              <ClipboardCheck
                size={24}
                strokeWidth={1.5}
                className="mx-auto mb-2 text-slate-400"
                aria-hidden="true"
              />
              <p className="text-sm font-medium text-slate-800">
                No collections recorded for selected filters
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Adjust the academic period, fee category, officer, or date range to view totals.
              </p>
            </section>
          )}

          {summary.officers.length > 0 && (
            <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
              <div className="border-b border-slate-200 px-5 py-4">
                <h2 className="text-base font-semibold text-slate-900">
                  Per-Officer Collection Breakdown
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-5 py-3">Officer</th>
                      <th className="px-5 py-3">Role</th>
                      <th className="px-5 py-3 text-right">Paid Count</th>
                      <th className="px-5 py-3 text-right">Collected</th>
                      <th className="px-5 py-3 text-right">Voided</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {summary.officers.map((item) => (
                      <tr key={item.officerId} className="hover:bg-slate-50/70">
                        <td className="px-5 py-3 font-medium text-slate-900">{item.fullName}</td>
                        <td className="px-5 py-3">
                          <span className="inline-flex rounded border border-slate-200 bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                            {item.role === "FINANCE_ADMIN" ? "Finance Admin" : "Collector"}
                          </span>
                        </td>
                        <td className="px-5 py-3 text-right font-mono text-slate-800">
                          {item.paidCount}
                        </td>
                        <td className="px-5 py-3 text-right font-mono font-semibold text-emerald-800">
                          {formatPhp(item.collectedCentavos)}
                        </td>
                        <td className="px-5 py-3 text-right font-mono text-rose-700">
                          {item.voidedCount} ({formatPhp(item.voidedCentavos)})
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </>
      )}

      <AuditLogTable refreshSignal={refreshSignal} />
    </div>
  );
}
