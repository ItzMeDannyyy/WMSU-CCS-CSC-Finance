import { formatManilaDateTime, formatPhp, type StudentSlipPayload } from "@csc/shared";
import { ReceiptText, ShieldCheck } from "lucide-react";

interface StudentSlipViewProps {
  slip: StudentSlipPayload;
}

export function StudentSlipView({ slip }: StudentSlipViewProps) {
  return (
    <article className="mx-auto max-w-3xl rounded-2xl border border-[#e2e7e4] bg-white p-6 sm:p-10 shadow-md ring-1 ring-slate-900/[0.04] print:max-w-none print:rounded-none print:border-0 print:p-0 print:shadow-none print:ring-0">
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
              System-Generated Student Payment Slip
            </p>
          </div>
        </div>
        <div className="text-left sm:text-right text-xs text-[#5e6d69]">
          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#5e6d69]">
            Generated (PHT)
          </p>
          <p className="mt-0.5 font-mono font-medium text-[#101917]">
            {formatManilaDateTime(slip.generatedAtUtc)}
          </p>
          {slip.filters.academicPeriod && (
            <p className="mt-1 inline-flex rounded border border-[#e2e7e4] bg-[#f1f4f2] px-2 py-0.5 text-[11px] font-medium text-[#101917] print:border-slate-300 print:bg-slate-50">
              {slip.filters.academicPeriod}
            </p>
          )}
        </div>
      </header>

      <section className="mt-5 grid gap-4 rounded-xl border border-[#e2e7e4] bg-[#f6f7f6] p-4 text-sm sm:grid-cols-3 print:border-slate-200 print:bg-slate-50">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#5e6d69]">
            Student Name
          </p>
          <p className="mt-1 font-semibold text-[#101917]">{slip.student.fullName}</p>
        </div>
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#5e6d69]">
            Student ID
          </p>
          <p className="mt-1 font-mono font-semibold text-[#101917]">
            {slip.student.studentId}
          </p>
        </div>
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#5e6d69]">
            School Email
          </p>
          <p className="mt-1 text-xs text-[#4a5854] break-all">{slip.student.schoolEmail}</p>
        </div>
      </section>

      {slip.items.length === 0 ? (
        <div className="py-14 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#f1f4f2] text-[#5e6d69]">
            <ReceiptText size={26} strokeWidth={1.5} aria-hidden="true" />
          </div>
          <p className="text-sm font-semibold text-[#101917]">No paid fees match this slip</p>
          <p className="mt-1 text-xs text-[#5e6d69]">
            This student currently has zero active PAID fee records for the selected filters.
          </p>
        </div>
      ) : (
        <>
          <div className="overflow-x-auto py-6">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b-2 border-[#e2e7e4] text-[10px] font-semibold uppercase tracking-[0.12em] text-[#5e6d69] print:border-slate-400">
                  <th className="py-2.5 pr-3">Control No.</th>
                  <th className="py-2.5 pr-3">Fee Category</th>
                  <th className="py-2.5 pr-3">Academic Period</th>
                  <th className="py-2.5 pr-3">Paid (PHT)</th>
                  <th className="py-2.5 pr-3">Collector</th>
                  <th className="py-2.5 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e2e7e4] print:divide-slate-200">
                {slip.items.map((item) => (
                  <tr key={item.paymentId}>
                    <td className="py-3 pr-3 font-mono font-semibold text-[#101917] whitespace-nowrap">
                      {item.controlNumber}
                    </td>
                    <td className="py-3 pr-3 font-medium text-[#101917]">{item.feeName}</td>
                    <td className="py-3 pr-3 text-[#5e6d69]">{item.academicPeriod}</td>
                    <td className="py-3 pr-3 font-mono text-[#5e6d69] whitespace-nowrap">
                      {formatManilaDateTime(item.paidAtUtc)}
                    </td>
                    <td className="py-3 pr-3 text-[#4a5854]">{item.collectedByName}</td>
                    <td className="py-3 text-right font-mono font-semibold text-[#101917] whitespace-nowrap">
                      {formatPhp(item.amountCentavos)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-b-4 border-double border-[#0e1b18] bg-[#f6f7f6]/80 print:border-slate-900 print:bg-white">
                  <td
                    colSpan={5}
                    className="py-3.5 pr-3 text-right text-xs font-bold uppercase tracking-[0.12em] text-[#101917]"
                  >
                    Total Paid
                  </td>
                  <td className="py-3.5 text-right font-mono text-base font-bold text-[#101917] whitespace-nowrap">
                    {formatPhp(slip.totalCentavos)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          <footer className="mt-2 border-t border-[#e2e7e4] pt-4 text-[11px] leading-relaxed text-[#5e6d69]">
            <p>
              This is an official system-generated payment acknowledgement issued by the
              WMSU-CCS College Student Council Finance Office. Keep control numbers for audit
              reference. Voided transactions are excluded from this slip.
            </p>
          </footer>
        </>
      )}
    </article>
  );
}
