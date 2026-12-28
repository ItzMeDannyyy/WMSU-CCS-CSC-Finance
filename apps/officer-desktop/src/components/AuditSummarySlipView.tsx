import { formatManilaDateTime, formatPhp, type AuditSummarySlipPayload } from "@csc/shared";
import { ClipboardCheck, ShieldCheck } from "lucide-react";

interface AuditSummarySlipViewProps {
  slip: AuditSummarySlipPayload;
}

export function AuditSummarySlipView({ slip }: AuditSummarySlipViewProps) {
  const hasFilters = Boolean(
    slip.filters.academicPeriod ||
      slip.filters.from ||
      slip.filters.to ||
      slip.filters.feeCategoryId ||
      slip.filters.officerId
  );

  return (
    <article className="mx-auto max-w-4xl rounded-2xl border border-[#e2e7e4] bg-white p-6 sm:p-10 shadow-md ring-1 ring-slate-900/[0.04] print:max-w-none print:rounded-none print:border-0 print:p-0 print:shadow-none print:ring-0">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-[#0e1b18] pb-5 print:border-slate-900">
        <div className="flex items-start gap-3.5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#1e332d] bg-[#0e1b18] text-emerald-300 print:border-slate-900 print:bg-slate-900 print:text-white">
            <ShieldCheck size={22} strokeWidth={1.9} aria-hidden="true" />
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#5e6d69]">
              Western Mindanao State University
            </p>
            <h1 className="mt-0.5 text-lg font-bold tracking-tight text-[#101917]">
              CCS College Student Council
            </h1>
            <p className="text-xs font-medium text-emerald-800 print:text-slate-700">
              Official Audited Collection Summary Slip
            </p>
          </div>
        </div>
        <div className="text-left sm:text-right text-xs text-[#5e6d69]">
          <p className="inline-flex rounded-md border border-[#e2e7e4] bg-[#f1f4f2] px-2.5 py-0.5 font-mono text-xs font-bold text-[#101917] print:border-slate-400 print:bg-white">
            {slip.reportNumber}
          </p>
          <p className="mt-1.5 font-mono text-[11px]">
            Generated (PHT): {formatManilaDateTime(slip.generatedAtUtc)}
          </p>
          <p className="mt-0.5">
            Prepared by:{" "}
            <span className="font-semibold text-[#101917]">{slip.generatedBy.fullName}</span>
          </p>
        </div>
      </header>

      <section className="mt-4 flex flex-wrap gap-x-6 gap-y-1.5 rounded-xl border border-[#e2e7e4] bg-[#f6f7f6] px-4 py-3 text-xs text-[#4a5854] print:border-slate-200 print:bg-slate-50">
        <span>
          <strong className="text-[#101917]">Period:</strong>{" "}
          {slip.filters.academicPeriod ?? "All Periods"}
        </span>
        <span>
          <strong className="text-[#101917]">Date Range (PHT):</strong>{" "}
          {slip.filters.from || slip.filters.to
            ? `${slip.filters.from ?? "Start"} to ${slip.filters.to ?? "Present"}`
            : "All Dates"}
        </span>
        {!hasFilters && <span className="text-[#5e6d69]">(Unfiltered ledger snapshot)</span>}
      </section>

      <section className="grid grid-cols-2 gap-3 py-5 sm:grid-cols-4">
        <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/45 p-3.5 print:border-slate-300 print:bg-slate-50">
          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-emerald-800 print:text-slate-600">
            Total Collected
          </p>
          <p className="mt-1 font-mono text-base sm:text-lg font-bold text-[#101917]">
            {formatPhp(slip.totals.collectedCentavos)}
          </p>
        </div>
        <div className="rounded-xl border border-[#e2e7e4] bg-[#f6f7f6] p-3.5 print:border-slate-300 print:bg-slate-50">
          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#5e6d69]">
            Paid Transactions
          </p>
          <p className="mt-1 font-mono text-base sm:text-lg font-bold text-[#101917]">
            {slip.totals.paidCount}
          </p>
        </div>
        <div className="rounded-xl border border-[#e2e7e4] bg-[#f6f7f6] p-3.5 print:border-slate-300 print:bg-slate-50">
          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#5e6d69]">
            Total Voided
          </p>
          <p className="mt-1 font-mono text-base sm:text-lg font-bold text-rose-700 print:text-slate-900">
            {formatPhp(slip.totals.voidedCentavos)}
          </p>
        </div>
        <div className="rounded-xl border border-[#e2e7e4] bg-[#f6f7f6] p-3.5 print:border-slate-300 print:bg-slate-50">
          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#5e6d69]">
            Voided Count
          </p>
          <p className="mt-1 font-mono text-base sm:text-lg font-bold text-[#101917]">
            {slip.totals.voidedCount}
          </p>
        </div>
      </section>

      {slip.categories.length === 0 ? (
        <div className="py-12 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#f1f4f2] text-[#5e6d69]">
            <ClipboardCheck size={26} strokeWidth={1.5} aria-hidden="true" />
          </div>
          <p className="text-sm font-semibold text-[#101917]">
            No collections match this audit slip
          </p>
        </div>
      ) : (
        <div className="space-y-7">
          <section className="overflow-x-auto">
            <h2 className="mb-2.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[#4a5854]">
              Itemized Collection Breakdown by Fee Category
            </h2>
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b-2 border-[#e2e7e4] text-[10px] font-semibold uppercase tracking-[0.12em] text-[#5e6d69] print:border-slate-400">
                  <th className="py-2.5 pr-3">Fee Category</th>
                  <th className="py-2.5 pr-3">Academic Period</th>
                  <th className="py-2.5 pr-3 text-right">Paid</th>
                  <th className="py-2.5 pr-3 text-right">Unpaid</th>
                  <th className="py-2.5 pr-3 text-right">Voided</th>
                  <th className="py-2.5 text-right">Collected</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e2e7e4] print:divide-slate-200">
                {slip.categories.map((cat) => (
                  <tr key={cat.feeCategoryId}>
                    <td className="py-2.5 pr-3 font-medium text-[#101917]">
                      {cat.name}{" "}
                      {!cat.isActive ? (
                        <span className="text-[10px] text-[#5e6d69]">(Inactive)</span>
                      ) : null}
                    </td>
                    <td className="py-2.5 pr-3 text-[#5e6d69]">{cat.academicPeriod}</td>
                    <td className="py-2.5 pr-3 text-right font-mono text-[#101917]">
                      {cat.paidCount}
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono text-[#5e6d69]">
                      {cat.unpaidCount}
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono text-[#5e6d69] whitespace-nowrap">
                      {cat.voidedCount} ({formatPhp(cat.voidedCentavos)})
                    </td>
                    <td className="py-2.5 text-right font-mono font-semibold text-[#101917] whitespace-nowrap">
                      {formatPhp(cat.collectedCentavos)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-b-4 border-double border-[#0e1b18] bg-[#f6f7f6]/80 print:border-slate-900 print:bg-white">
                  <td
                    colSpan={5}
                    className="py-3 pr-3 text-right text-xs font-bold uppercase tracking-[0.12em] text-[#101917]"
                  >
                    Grand Total Collected
                  </td>
                  <td className="py-3 text-right font-mono text-sm font-bold text-[#101917] whitespace-nowrap">
                    {formatPhp(slip.totals.collectedCentavos)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </section>

          {slip.officers.length > 0 && (
            <section className="overflow-x-auto">
              <h2 className="mb-2.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[#4a5854]">
                Collection Breakdown by Officer
              </h2>
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b-2 border-[#e2e7e4] text-[10px] font-semibold uppercase tracking-[0.12em] text-[#5e6d69] print:border-slate-400">
                    <th className="py-2.5 pr-3">Officer Name</th>
                    <th className="py-2.5 pr-3">Role</th>
                    <th className="py-2.5 pr-3 text-right">Paid Count</th>
                    <th className="py-2.5 pr-3 text-right">Voided</th>
                    <th className="py-2.5 text-right">Collected</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e2e7e4] print:divide-slate-200">
                  {slip.officers.map((item) => (
                    <tr key={item.officerId}>
                      <td className="py-2.5 pr-3 font-medium text-[#101917]">{item.fullName}</td>
                      <td className="py-2.5 pr-3 text-[#5e6d69]">
                        {item.role === "FINANCE_ADMIN" ? "Finance Admin" : "Council Collector"}
                      </td>
                      <td className="py-2.5 pr-3 text-right font-mono text-[#101917]">
                        {item.paidCount}
                      </td>
                      <td className="py-2.5 pr-3 text-right font-mono text-[#5e6d69] whitespace-nowrap">
                        {item.voidedCount} ({formatPhp(item.voidedCentavos)})
                      </td>
                      <td className="py-2.5 text-right font-mono font-semibold text-[#101917] whitespace-nowrap">
                        {formatPhp(item.collectedCentavos)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}
        </div>
      )}

      <footer className="mt-10 grid gap-8 border-t border-[#e2e7e4] pt-8 sm:grid-cols-3 print:border-slate-300">
        {slip.signatories.map((sig) => (
          <div key={sig.roleLabel} className="text-center">
            <div className="mb-1.5 h-8 border-b border-[#0e1b18] print:border-slate-900" />
            <p className="text-xs font-semibold text-[#101917]">{sig.namePlaceholder}</p>
            <p className="text-[11px] text-[#5e6d69]">{sig.roleLabel}</p>
          </div>
        ))}
      </footer>
    </article>
  );
}
