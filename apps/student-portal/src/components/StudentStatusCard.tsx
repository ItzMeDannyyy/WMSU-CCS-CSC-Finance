import {
  formatManilaDateTime,
  formatPhp,
  type PortalLookupResponse,
} from "@csc/shared";
import { ArrowLeft, CheckCircle2, Clock, Loader2, Printer } from "lucide-react";

interface StudentStatusCardProps {
  data: PortalLookupResponse;
  selectedPeriod: string;
  isFiltering: boolean;
  onChangePeriod: (period: string) => void;
  onViewSlip: () => void;
  onResetLookup: () => void;
}

export function StudentStatusCard({
  data,
  selectedPeriod,
  isFiltering,
  onChangePeriod,
  onViewSlip,
  onResetLookup,
}: StudentStatusCardProps) {
  const paidCount = data.fees.filter((fee) => fee.status === "PAID").length;
  const unpaidCount = data.fees.filter((fee) => fee.status === "UNPAID").length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onResetLookup}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          <ArrowLeft size={14} strokeWidth={2} aria-hidden="true" />
          <span>Check Another Student</span>
        </button>

        <button
          type="button"
          onClick={onViewSlip}
          disabled={paidCount === 0}
          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Printer size={14} strokeWidth={2} aria-hidden="true" />
          <span>Print / Save Slip</span>
        </button>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold text-slate-900 leading-snug">
              {data.student.fullName}
            </h2>
            <p className="mt-0.5 font-mono text-xs font-medium text-slate-700">
              {data.student.studentId}
            </p>
            <p className="mt-0.5 text-xs text-slate-500 break-all">
              {data.student.schoolEmail}
            </p>
          </div>
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-right">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-700">
              Total Paid
            </p>
            <p className="font-mono text-lg font-bold text-emerald-900">
              {formatPhp(data.totalPaidCentavos)}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs">
            <span className="rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-medium text-emerald-800">
              {paidCount} Paid
            </span>
            <span className="rounded border border-slate-200 bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
              {unpaidCount} Unpaid
            </span>
          </div>

          {data.academicPeriods.length > 0 && (
            <div className="flex items-center gap-2">
              {isFiltering && (
                <Loader2
                  size={14}
                  strokeWidth={2}
                  className="animate-spin text-slate-500"
                  aria-hidden="true"
                />
              )}
              <label htmlFor="portal-period" className="sr-only">
                Filter by academic period
              </label>
              <select
                id="portal-period"
                value={selectedPeriod}
                disabled={isFiltering}
                onChange={(e) => onChangePeriod(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
              >
                <option value="">All Academic Periods</option>
                {data.academicPeriods.map((period) => (
                  <option key={period} value={period}>
                    {period}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {data.fees.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50 px-4 py-8 text-center text-sm text-slate-500">
            No active fees configured for the selected academic period.
          </div>
        ) : (
          <div className="divide-y divide-slate-200 rounded-lg border border-slate-200">
            {data.fees.map((fee) => {
              const isPaid = fee.status === "PAID";
              return (
                <div
                  key={fee.feeCategoryId}
                  className={`p-4 space-y-1.5 ${isPaid ? "bg-emerald-50/40" : "bg-white"}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-semibold ${
                            isPaid
                              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                              : "border-slate-300 bg-slate-100 text-slate-600"
                          }`}
                        >
                          {isPaid ? (
                            <CheckCircle2 size={11} strokeWidth={2.2} aria-hidden="true" />
                          ) : (
                            <Clock size={11} strokeWidth={2} aria-hidden="true" />
                          )}
                          <span>{fee.status}</span>
                        </span>
                        <h3 className="text-sm font-semibold text-slate-900">{fee.name}</h3>
                        {!fee.isActive && (
                          <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                            Historical
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500">{fee.academicPeriod}</p>
                    </div>
                    <span
                      className={`font-mono text-sm font-semibold shrink-0 ${
                        isPaid ? "text-emerald-900" : "text-slate-900"
                      }`}
                    >
                      {formatPhp(fee.amountCentavos)}
                    </span>
                  </div>

                  {isPaid && (
                    <div className="pt-1 text-[11px] text-slate-600 space-y-0.5">
                      <p>
                        Control No:{" "}
                        <span className="font-mono font-semibold text-slate-800">
                          {fee.controlNumber ?? "—"}
                        </span>
                      </p>
                      {fee.paidAtUtc && (
                        <p>Paid (PHT): {formatManilaDateTime(fee.paidAtUtc)}</p>
                      )}
                      {fee.collectedByName && <p>Collected by: {fee.collectedByName}</p>}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        <p className="text-[11px] text-slate-500">
          Updated (PHT): {formatManilaDateTime(data.generatedAtUtc)}. Read-only status view —
          contact the CSC Finance Office for corrections.
        </p>
      </section>
    </div>
  );
}
