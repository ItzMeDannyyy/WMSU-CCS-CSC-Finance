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
        <div className="rounded-2xl border border-emerald-200/90 bg-gradient-to-br from-white via-white to-emerald-50/55 p-5 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-emerald-800/80">
              Grand Total Collected
            </span>
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-emerald-200/80 bg-emerald-100/75 text-emerald-800">
              <Coins size={16} strokeWidth={1.9} aria-hidden="true" />
            </div>
          </div>
          <p className="mt-3 font-mono text-2xl sm:text-[26px] font-bold tracking-tight text-emerald-900">
            {formatPhp(totals.collectedCentavos)}
          </p>
        </div>

        <div className="rounded-2xl border border-[#e2e7e4] bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#5e6d69]">
              Active Paid Count
            </span>
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-emerald-200/60 bg-emerald-50 text-emerald-700">
              <CheckCircle2 size={16} strokeWidth={1.9} aria-hidden="true" />
            </div>
          </div>
          <p className="mt-3 font-mono text-2xl sm:text-[26px] font-bold tracking-tight text-[#101917]">
            {totals.paidCount}
          </p>
        </div>

        <div className="rounded-2xl border border-[#e2e7e4] bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#5e6d69]">
              Total Voided
            </span>
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-rose-200/70 bg-rose-50 text-rose-700">
              <Ban size={16} strokeWidth={1.9} aria-hidden="true" />
            </div>
          </div>
          <p className="mt-3 font-mono text-2xl sm:text-[26px] font-bold tracking-tight text-rose-700">
            {formatPhp(totals.voidedCentavos)}
          </p>
        </div>

        <div className="rounded-2xl border border-[#e2e7e4] bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#5e6d69]">
              Voided Count
            </span>
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#e2e7e4] bg-[#f1f4f2] text-[#5e6d69]">
              <ReceiptText size={16} strokeWidth={1.9} aria-hidden="true" />
            </div>
          </div>
          <p className="mt-3 font-mono text-2xl sm:text-[26px] font-bold tracking-tight text-[#101917]">
            {totals.voidedCount}
          </p>
        </div>
      </div>

      {categories.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((cat) => {
            const totalStudentsForCat = cat.paidCount + cat.unpaidCount;
            const ratePct =
              totalStudentsForCat > 0
                ? Math.round((cat.paidCount / totalStudentsForCat) * 100)
                : 0;

            return (
              <article
                key={cat.feeCategoryId}
                className={`rounded-2xl border p-5 shadow-xs space-y-4 ${
                  cat.isActive
                    ? "border-[#e2e7e4] bg-white"
                    : "border-dashed border-slate-300 bg-[#f6f7f6]/80"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium uppercase tracking-wider text-[#5e6d69]">
                      {cat.academicPeriod}
                    </p>
                    <h3 className="mt-0.5 truncate text-sm font-semibold text-[#101917]">
                      {cat.name}
                    </h3>
                  </div>
                  {!cat.isActive && (
                    <span className="shrink-0 rounded-md border border-slate-300 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                      Inactive
                    </span>
                  )}
                </div>

                <div>
                  <p className="font-mono text-2xl font-bold tracking-tight text-[#101917]">
                    {formatPhp(cat.collectedCentavos)}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#5e6d69]">
                    Unit fee:{" "}
                    <span className="font-mono font-medium text-[#4a5854]">
                      {formatPhp(cat.amountCentavos)}
                    </span>
                  </p>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-medium text-[#5e6d69]">Collection progress</span>
                    <span className="font-mono font-semibold text-emerald-800">
                      {ratePct}% collected
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#e9eeeb]">
                    <div
                      className="h-full rounded-full bg-emerald-600 transition-all duration-300"
                      style={{ width: `${ratePct}%` }}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 border-t border-[#e2e7e4] pt-3 text-xs">
                  <div>
                    <span className="block text-[11px] text-[#5e6d69]">Paid</span>
                    <span className="font-mono font-semibold text-emerald-800">
                      {cat.paidCount}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[11px] text-[#5e6d69]">Unpaid</span>
                    <span className="font-mono font-semibold text-[#4a5854]">
                      {cat.unpaidCount}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[11px] text-[#5e6d69]">Voided</span>
                    <span className="font-mono font-semibold text-rose-700">
                      {cat.voidedCount}{" "}
                      <span className="text-[10px] font-medium">
                        ({formatPhp(cat.voidedCentavos)})
                      </span>
                    </span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
