import { formatPhp, type AuditCategorySummary, type AuditTotals } from "@csc/shared";
import { Ban, CheckCircle2, Coins, ReceiptText } from "lucide-react";

interface CategorySummaryCardsProps {
  categories: AuditCategorySummary[];
  totals: AuditTotals;
}

export function CategorySummaryCards({ categories, totals }: CategorySummaryCardsProps) {
  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-slate-500">
            <span>Grand Total Collected</span>
            <Coins size={16} strokeWidth={1.75} className="text-emerald-700" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold tracking-tight text-emerald-800">
            {formatPhp(totals.collectedCentavos)}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-slate-500">
            <span>Active Paid Count</span>
            <CheckCircle2
              size={16}
              strokeWidth={1.75}
              className="text-emerald-700"
              aria-hidden="true"
            />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold tracking-tight text-slate-900">
            {totals.paidCount}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-slate-500">
            <span>Total Voided</span>
            <Ban size={16} strokeWidth={1.75} className="text-rose-700" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold tracking-tight text-rose-700">
            {formatPhp(totals.voidedCentavos)}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-slate-500">
            <span>Voided Count</span>
            <ReceiptText
              size={16}
              strokeWidth={1.75}
              className="text-slate-500"
              aria-hidden="true"
            />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold tracking-tight text-slate-900">
            {totals.voidedCount}
          </p>
        </div>
      </div>

      {categories.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((cat) => (
            <article
              key={cat.feeCategoryId}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="truncate text-sm font-semibold text-slate-900">{cat.name}</h3>
                  <p className="text-xs text-slate-500">{cat.academicPeriod}</p>
                </div>
                {!cat.isActive && (
                  <span className="shrink-0 rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                    Inactive
                  </span>
                )}
              </div>

              <div>
                <p className="font-mono text-xl font-semibold text-slate-900">
                  {formatPhp(cat.collectedCentavos)}
                </p>
                <p className="text-[11px] text-slate-500">
                  Current unit fee: {formatPhp(cat.amountCentavos)}
                </p>
              </div>

              <div className="grid grid-cols-3 gap-2 border-t border-slate-100 pt-3 text-xs">
                <div>
                  <span className="text-slate-500 block">Paid</span>
                  <span className="font-mono font-semibold text-emerald-800">{cat.paidCount}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Unpaid</span>
                  <span className="font-mono font-semibold text-slate-700">{cat.unpaidCount}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Voided</span>
                  <span className="font-mono font-semibold text-rose-700">
                    {cat.voidedCount} ({formatPhp(cat.voidedCentavos)})
                  </span>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
