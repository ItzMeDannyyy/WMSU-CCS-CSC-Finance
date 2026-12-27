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
    <article className="mx-auto max-w-4xl rounded-xl border border-slate-300 bg-white p-8 shadow-sm print:max-w-none print:rounded-none print:border-0 print:p-0 print:shadow-none">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-slate-900 pb-5">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-slate-900 bg-slate-900 text-white">
            <ShieldCheck size={22} strokeWidth={1.9} aria-hidden="true" />
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-widest text-slate-600">
              Western Mindanao State University
            </p>
            <h1 className="text-lg font-bold tracking-tight text-slate-900">
              CCS College Student Council
            </h1>
            <p className="text-xs font-medium text-slate-600">
              Official Audited Collection Summary Slip
            </p>
          </div>
        </div>
        <div className="text-right text-xs text-slate-600">
          <p className="font-mono font-bold text-slate-900">{slip.reportNumber}</p>
          <p className="mt-0.5">Generated (PHT): {formatManilaDateTime(slip.generatedAtUtc)}</p>
          <p>
            Prepared by: <span className="font-medium text-slate-800">{slip.generatedBy.fullName}</span>
          </p>
        </div>
      </header>

      <section className="flex flex-wrap gap-x-6 gap-y-1 border-b border-slate-200 py-3 text-xs text-slate-600">
        <span>
          <strong className="text-slate-800">Period:</strong>{" "}
          {slip.filters.academicPeriod ?? "All Periods"}
        </span>
        <span>
          <strong className="text-slate-800">Date Range (PHT):</strong>{" "}
          {slip.filters.from || slip.filters.to
            ? `${slip.filters.from ?? "Start"} to ${slip.filters.to ?? "Present"}`
            : "All Dates"}
        </span>
        {!hasFilters && <span className="text-slate-500">(Unfiltered ledger snapshot)</span>}
      </section>

      <section className="grid grid-cols-2 gap-3 py-5 sm:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Total Collected
          </p>
          <p className="mt-1 font-mono text-base font-bold text-slate-900">
            {formatPhp(slip.totals.collectedCentavos)}
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Paid Transactions
          </p>
          <p className="mt-1 font-mono text-base font-bold text-slate-900">
            {slip.totals.paidCount}
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Total Voided
          </p>
          <p className="mt-1 font-mono text-base font-bold text-slate-900">
            {formatPhp(slip.totals.voidedCentavos)}
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Voided Count
          </p>
          <p className="mt-1 font-mono text-base font-bold text-slate-900">
            {slip.totals.voidedCount}
          </p>
        </div>
      </section>

      {slip.categories.length === 0 ? (
        <div className="py-10 text-center">
          <ClipboardCheck
            size={28}
            strokeWidth={1.5}
            className="mx-auto mb-2 text-slate-400"
            aria-hidden="true"
          />
          <p className="text-sm font-medium text-slate-800">
            No collections match this audit slip
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          <section>
            <h2 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-700">
              Itemized Collection Breakdown by Fee Category
            </h2>
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-300 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                  <th className="py-2 pr-3">Fee Category</th>
                  <th className="py-2 pr-3">Academic Period</th>
                  <th className="py-2 pr-3 text-right">Paid</th>
                  <th className="py-2 pr-3 text-right">Unpaid</th>
                  <th className="py-2 pr-3 text-right">Voided</th>
                  <th className="py-2 text-right">Collected</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {slip.categories.map((cat) => (
                  <tr key={cat.feeCategoryId}>
                    <td className="py-2 pr-3 font-medium text-slate-900">
                      {cat.name} {!cat.isActive ? "(Inactive)" : ""}
                    </td>
                    <td className="py-2 pr-3 text-slate-600">{cat.academicPeriod}</td>
                    <td className="py-2 pr-3 text-right font-mono">{cat.paidCount}</td>
                    <td className="py-2 pr-3 text-right font-mono text-slate-600">
                      {cat.unpaidCount}
                    </td>
                    <td className="py-2 pr-3 text-right font-mono text-slate-600">
                      {cat.voidedCount} ({formatPhp(cat.voidedCentavos)})
                    </td>
                    <td className="py-2 text-right font-mono font-semibold text-slate-900">
                      {formatPhp(cat.collectedCentavos)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-slate-900">
                  <td
                    colSpan={5}
                    className="py-2.5 pr-3 text-right text-xs font-bold uppercase tracking-wider text-slate-900"
                  >
                    Grand Total Collected
                  </td>
                  <td className="py-2.5 text-right font-mono text-sm font-bold text-slate-900">
                    {formatPhp(slip.totals.collectedCentavos)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </section>

          {slip.officers.length > 0 && (
            <section>
              <h2 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-700">
                Collection Breakdown by Officer
              </h2>
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-300 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                    <th className="py-2 pr-3">Officer Name</th>
                    <th className="py-2 pr-3">Role</th>
                    <th className="py-2 pr-3 text-right">Paid Count</th>
                    <th className="py-2 pr-3 text-right">Voided</th>
                    <th className="py-2 text-right">Collected</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {slip.officers.map((item) => (
                    <tr key={item.officerId}>
                      <td className="py-2 pr-3 font-medium text-slate-900">{item.fullName}</td>
                      <td className="py-2 pr-3 text-slate-600">
                        {item.role === "FINANCE_ADMIN" ? "Finance Admin" : "Council Collector"}
                      </td>
                      <td className="py-2 pr-3 text-right font-mono">{item.paidCount}</td>
                      <td className="py-2 pr-3 text-right font-mono text-slate-600">
                        {item.voidedCount} ({formatPhp(item.voidedCentavos)})
                      </td>
                      <td className="py-2 text-right font-mono font-semibold text-slate-900">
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

      <footer className="mt-10 grid gap-8 border-t border-slate-200 pt-8 sm:grid-cols-3">
        {slip.signatories.map((sig) => (
          <div key={sig.roleLabel} className="text-center">
            <div className="mb-1.5 h-8 border-b border-slate-900" />
            <p className="text-xs font-semibold text-slate-900">{sig.namePlaceholder}</p>
            <p className="text-[11px] text-slate-500">{sig.roleLabel}</p>
          </div>
        ))}
      </footer>
    </article>
  );
}
