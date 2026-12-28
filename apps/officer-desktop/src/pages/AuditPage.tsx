import {
  ACADEMIC_PERIODS,
  formatPhp,
  isAcademicPeriod,
  type AcademicPeriod,
  type AuditOfficerSummary,
  type AuditSummaryResponse,
  type FeeCategoryRecord,
} from "@csc/shared";
import { AlertCircle, ClipboardCheck, Printer, RefreshCw, X } from "lucide-react";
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

function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter((p) => p.length > 0);
  const first = parts[0];
  const last = parts[parts.length - 1];
  if (!first) return "OF";
  if (parts.length === 1 || !last) return first.slice(0, 2).toUpperCase();
  return `${first.charAt(0)}${last.charAt(0)}`.toUpperCase();
}

export function AuditPage() {
  const { officer } = useOfficerAuth();
  const isAdmin = officer?.role === "FINANCE_ADMIN";

  const [academicPeriods, setAcademicPeriods] = useState<AcademicPeriod[]>([
    ...ACADEMIC_PERIODS,
  ]);
  const [feeOptions, setFeeOptions] = useState<FeeCategoryRecord[]>([]);
  const [officerOptions, setOfficerOptions] = useState<AuditOfficerSummary[]>([]);

  const [academicPeriod, setAcademicPeriod] = useState<AcademicPeriod | "">("");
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
  const hasActiveFilters = Boolean(
    academicPeriod || feeCategoryId || officerId || fromDate || toDate
  );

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

  function handleClearFilters() {
    setIsLoading(true);
    setApiValidationError(null);
    setAcademicPeriod("");
    setFeeCategoryId("");
    setOfficerId("");
    setFromDate("");
    setToDate("");
  }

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
    <div className="max-w-6xl space-y-6 animate-[fade-up_160ms_ease-out]">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-emerald-700">
            Financial Reconciliation
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#101917]">
            Audit Ledger &amp; Logs
          </h1>
          <p className="mt-1 text-sm text-[#5e6d69]">
            Live exact-centavo collection reconciliation across individual fee categories and
            collecting officers (Asia/Manila PHT).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleRefresh}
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
          {isAdmin && (
            <Link
              to={`/slips/audit-summary${slipQuery ? `?${slipQuery}` : ""}`}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-800 focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:ring-offset-1"
            >
              <Printer size={16} strokeWidth={2} aria-hidden="true" />
              <span>Audit Summary Slip</span>
            </Link>
          )}
        </div>
      </header>

      <section className="rounded-2xl border border-[#e2e7e4] bg-white p-4 sm:p-5 shadow-xs space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#5e6d69]">
            Filters
          </h2>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleClearFilters}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 focus:outline-none focus:ring-2 focus:ring-emerald-700"
            >
              <X size={13} strokeWidth={2} aria-hidden="true" />
              <span>Clear Filters</span>
            </button>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label
              htmlFor="audit-period"
              className="mb-1 block text-xs font-medium text-[#4a5854]"
            >
              Academic Period
            </label>
            <select
              id="audit-period"
              value={academicPeriod}
              onChange={(e) => {
                const next = e.target.value;
                setIsLoading(true);
                setAcademicPeriod(next === "" ? "" : isAcademicPeriod(next) ? next : "");
              }}
              className="w-full rounded-lg border border-slate-300/90 bg-white px-3 py-2 text-sm text-[#101917] focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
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
            <label htmlFor="audit-fee" className="mb-1 block text-xs font-medium text-[#4a5854]">
              Fee Category
            </label>
            <select
              id="audit-fee"
              value={feeCategoryId}
              onChange={(e) => {
                setIsLoading(true);
                setFeeCategoryId(e.target.value);
              }}
              className="w-full rounded-lg border border-slate-300/90 bg-white px-3 py-2 text-sm text-[#101917] focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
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
              className="mb-1 block text-xs font-medium text-[#4a5854]"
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
              className="w-full rounded-lg border border-slate-300/90 bg-white px-3 py-2 text-sm text-[#101917] focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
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
            <label htmlFor="audit-from" className="mb-1 block text-xs font-medium text-[#4a5854]">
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
              className="w-full rounded-lg border border-slate-300/90 bg-white px-3 py-2 font-mono text-sm text-[#101917] focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
            />
          </div>

          <div>
            <label htmlFor="audit-to" className="mb-1 block text-xs font-medium text-[#4a5854]">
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
              className="w-full rounded-lg border border-slate-300/90 bg-white px-3 py-2 font-mono text-sm text-[#101917] focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
            />
          </div>
        </div>
      </section>

      {validationError && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
        >
          <AlertCircle size={18} strokeWidth={1.75} className="shrink-0" aria-hidden="true" />
          <span>{validationError}</span>
        </div>
      )}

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
            onClick={handleRefresh}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-800 hover:bg-rose-100 focus:outline-none focus:ring-2 focus:ring-rose-700"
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
              className="h-28 animate-pulse rounded-2xl border border-[#e2e7e4] bg-white p-5 shadow-xs"
            >
              <div className="h-3 w-28 rounded bg-slate-100" />
              <div className="mt-4 h-7 w-24 rounded bg-slate-200" />
            </div>
          ))}
        </div>
      )}

      {(!isLoading || dateRangeInvalid) && !loadError && !validationError && (
        <>
          <CategorySummaryCards categories={summary.categories} totals={summary.totals} />

          {!hasCollections && (
            <section className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center">
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#f1f4f2] text-[#5e6d69]">
                <ClipboardCheck size={24} strokeWidth={1.5} aria-hidden="true" />
              </div>
              <p className="text-sm font-semibold text-[#101917]">
                No collections recorded for selected filters
              </p>
              <p className="mt-1 text-xs text-[#5e6d69]">
                Adjust the academic period, fee category, officer, or date range to view totals.
              </p>
            </section>
          )}

          {summary.officers.length > 0 && (
            <section className="overflow-hidden rounded-2xl border border-[#e2e7e4] bg-white shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e2e7e4] px-5 py-4">
                <h2 className="text-base font-semibold tracking-tight text-[#101917]">
                  Per-Officer Collection Breakdown
                </h2>
                <span className="rounded-full border border-[#e2e7e4] bg-[#f1f4f2] px-2.5 py-0.5 font-mono text-xs font-medium text-[#4a5854]">
                  {summary.officers.length} officer{summary.officers.length === 1 ? "" : "s"}
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead className="border-b border-[#e2e7e4] bg-[#f6f7f6] text-[11px] font-semibold uppercase tracking-[0.1em] text-[#5e6d69]">
                    <tr>
                      <th className="px-5 py-3">Officer</th>
                      <th className="px-5 py-3">Role</th>
                      <th className="px-5 py-3 text-right">Paid Count</th>
                      <th className="px-5 py-3 text-right">Collected</th>
                      <th className="px-5 py-3 text-right">Voided</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e2e7e4]">
                    {summary.officers.map((item) => (
                      <tr key={item.officerId} className="transition hover:bg-[#f6f7f6]/70">
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-3">
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#e2e7e4] bg-[#f1f4f2] text-[11px] font-semibold text-[#101917]">
                              {getInitials(item.fullName)}
                            </div>
                            <span className="font-medium text-[#101917]">{item.fullName}</span>
                          </div>
                        </td>
                        <td className="px-5 py-3.5">
                          <span
                            className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${
                              item.role === "FINANCE_ADMIN"
                                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                                : "border-[#e2e7e4] bg-[#f1f4f2] text-[#4a5854]"
                            }`}
                          >
                            {item.role === "FINANCE_ADMIN" ? "Finance Admin" : "Collector"}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-right font-mono text-[#101917]">
                          {item.paidCount}
                        </td>
                        <td className="px-5 py-3.5 text-right font-mono font-semibold text-emerald-800">
                          {formatPhp(item.collectedCentavos)}
                        </td>
                        <td className="px-5 py-3.5 text-right font-mono text-rose-700 whitespace-nowrap">
                          {item.voidedCount}{" "}
                          <span className="text-xs">({formatPhp(item.voidedCentavos)})</span>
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
