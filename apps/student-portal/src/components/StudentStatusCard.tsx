import {
  formatManilaDateTime,
  formatPhp,
  isAcademicPeriod,
  type AcademicPeriod,
  type PortalLookupResponse,
} from "@csc/shared";
import { ArrowLeft, CheckCircle2, Clock, Loader2, Printer } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const ALL_PERIODS = "__all__";

interface StudentStatusCardProps {
  data: PortalLookupResponse;
  selectedPeriod: AcademicPeriod | "";
  isFiltering: boolean;
  onChangePeriod: (period: AcademicPeriod | "") => void;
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
  const totalCount = data.fees.length;
  const progressPct = totalCount > 0 ? Math.round((paidCount / totalCount) * 100) : 0;

  return (
    <div className="space-y-4 animate-[fade-up_180ms_ease-out]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onResetLookup}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300/90 bg-white px-3 py-1.5 text-xs font-medium text-[#4a5854] shadow-2xs transition hover:bg-slate-50 hover:text-[#101917] focus:outline-none focus:ring-2 focus:ring-emerald-700"
        >
          <ArrowLeft size={14} strokeWidth={2} aria-hidden="true" />
          <span>Check Another Student</span>
        </button>

        <button
          type="button"
          onClick={onViewSlip}
          disabled={paidCount === 0}
          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-800 focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Printer size={14} strokeWidth={2} aria-hidden="true" />
          <span>Print / Save Slip</span>
        </button>
      </div>

      <section className="overflow-hidden rounded-2xl border border-[#e2e7e4] bg-white shadow-sm ring-1 ring-slate-900/[0.03]">
        <div className="bg-[#0e1b18] p-5 sm:p-6 text-white">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 space-y-1">
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-emerald-300/80">
                Verified Student Record
              </p>
              <h2 className="text-lg font-semibold leading-snug text-white">
                {data.student.fullName}
              </h2>
              <p className="inline-flex rounded-md border border-white/15 bg-white/[0.08] px-2 py-0.5 font-mono text-xs font-medium text-slate-100">
                {data.student.studentId}
              </p>
              <p className="text-xs text-slate-300/85 break-all">{data.student.schoolEmail}</p>
            </div>
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/15 px-4 py-2.5 text-left sm:text-right">
              <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-emerald-200/85">
                Total Paid
              </p>
              <p className="mt-0.5 font-mono text-xl font-bold text-white">
                {formatPhp(data.totalPaidCentavos)}
              </p>
            </div>
          </div>
        </div>

        <div className="p-5 space-y-4">
          <div className="space-y-3 rounded-xl border border-[#e2e7e4] bg-[#f6f7f6] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 font-mono font-medium text-emerald-800">
                  <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                  <span>{paidCount} Paid</span>
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#e2e7e4] bg-white px-2.5 py-0.5 font-mono font-medium text-[#4a5854]">
                  <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-slate-400" />
                  <span>{unpaidCount} Unpaid</span>
                </span>
              </div>

              {data.academicPeriods.length > 0 && (
                <div className="flex items-center gap-2">
                  {isFiltering && (
                    <Loader2
                      size={14}
                      strokeWidth={2}
                      className="animate-spin text-emerald-700"
                      aria-hidden="true"
                    />
                  )}
                  <label htmlFor="portal-period" className="sr-only">
                    Filter by academic period
                  </label>
                  <Select
                    value={selectedPeriod || ALL_PERIODS}
                    disabled={isFiltering}
                    onValueChange={(value) => {
                      const next = value === ALL_PERIODS ? "" : value;
                      onChangePeriod(next === "" ? "" : isAcademicPeriod(next) ? next : "");
                    }}
                  >
                    <SelectTrigger
                      id="portal-period"
                      size="sm"
                      className="min-w-[175px] bg-white text-xs"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={ALL_PERIODS}>All Academic Periods</SelectItem>
                      {data.academicPeriods.map((period) => (
                        <SelectItem key={period} value={period}>
                          {period}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>

            {totalCount > 0 && (
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px] text-[#5e6d69]">
                  <span className="font-medium">Clearance progress</span>
                  <span className="font-mono font-semibold text-emerald-800">{progressPct}%</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200/80">
                  <div
                    className="h-full rounded-full bg-emerald-600 transition-all duration-300"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>
            )}
          </div>

          {data.fees.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-[#f6f7f6] px-4 py-8 text-center text-sm text-[#5e6d69]">
              No active fees configured for the selected academic period.
            </div>
          ) : (
            <div className="divide-y divide-[#e2e7e4] overflow-hidden rounded-xl border border-[#e2e7e4]">
              {data.fees.map((fee) => {
                const isPaid = fee.status === "PAID";
                return (
                  <div
                    key={fee.feeCategoryId}
                    className={`border-l-2 p-4 space-y-2 ${
                      isPaid
                        ? "border-l-emerald-600 bg-emerald-50/35"
                        : "border-l-transparent bg-white"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-semibold tracking-wide ${
                              isPaid
                                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                                : "border-slate-300/90 bg-[#f1f4f2] text-[#4a5854]"
                            }`}
                          >
                            {isPaid ? (
                              <CheckCircle2 size={11} strokeWidth={2.2} aria-hidden="true" />
                            ) : (
                              <Clock size={11} strokeWidth={2} aria-hidden="true" />
                            )}
                            <span>{fee.status}</span>
                          </span>
                          <h3 className="text-sm font-semibold text-[#101917]">{fee.name}</h3>
                          {!fee.isActive && (
                            <span className="rounded bg-slate-200/80 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                              Historical
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-[#5e6d69]">{fee.academicPeriod}</p>
                      </div>
                      <span
                        className={`font-mono text-sm font-bold shrink-0 ${
                          isPaid ? "text-emerald-900" : "text-[#101917]"
                        }`}
                      >
                        {formatPhp(fee.amountCentavos)}
                      </span>
                    </div>

                    {isPaid && (
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 border-t border-emerald-200/60 pt-2 text-[11px] text-[#4a5854]">
                        <span className="inline-flex items-center gap-1">
                          <span className="text-[#5e6d69]">Control:</span>
                          <span className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono font-semibold text-[#101917]">
                            {fee.controlNumber ?? "—"}
                          </span>
                        </span>
                        {fee.paidAtUtc && (
                          <span className="font-mono text-[#5e6d69]">
                            {formatManilaDateTime(fee.paidAtUtc)}
                          </span>
                        )}
                        {fee.collectedByName && (
                          <span className="text-[#5e6d69]">by {fee.collectedByName}</span>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          <p className="font-mono text-[11px] leading-relaxed text-[#5e6d69]">
            Updated (PHT): {formatManilaDateTime(data.generatedAtUtc)} · Read-only status view.
            Contact the CSC Finance Office for corrections.
          </p>
        </div>
      </section>
    </div>
  );
}
