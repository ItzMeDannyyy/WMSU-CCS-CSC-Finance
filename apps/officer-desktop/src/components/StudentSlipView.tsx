import { formatManilaDateTime, formatPhp, type StudentSlipPayload } from "@csc/shared";
import { ReceiptText, ShieldCheck } from "lucide-react";

interface StudentSlipViewProps {
  slip: StudentSlipPayload;
}

export function StudentSlipView({ slip }: StudentSlipViewProps) {
  return (
    <article className="mx-auto max-w-3xl rounded-xl border border-slate-300 bg-white p-8 shadow-sm print:max-w-none print:rounded-none print:border-0 print:p-0 print:shadow-none">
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
              System-Generated Student Payment Slip
            </p>
          </div>
        </div>
        <div className="text-right text-xs text-slate-600">
          <p className="font-semibold text-slate-900">Generated (PHT)</p>
          <p>{formatManilaDateTime(slip.generatedAtUtc)}</p>
          {slip.filters.academicPeriod && (
            <p className="mt-1 font-medium text-slate-800">{slip.filters.academicPeriod}</p>
          )}
        </div>
      </header>

      <section className="grid gap-3 border-b border-slate-200 py-4 text-sm sm:grid-cols-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Student Name
          </p>
          <p className="mt-0.5 font-semibold text-slate-900">{slip.student.fullName}</p>
        </div>
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Student ID
          </p>
          <p className="mt-0.5 font-mono font-semibold text-slate-900">
            {slip.student.studentId}
          </p>
        </div>
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            School Email
          </p>
          <p className="mt-0.5 text-slate-700 break-all">{slip.student.schoolEmail}</p>
        </div>
      </section>

      {slip.items.length === 0 ? (
        <div className="py-12 text-center">
          <ReceiptText
            size={28}
            strokeWidth={1.5}
            className="mx-auto mb-2 text-slate-400"
            aria-hidden="true"
          />
          <p className="text-sm font-medium text-slate-800">
            No paid fees match this slip
          </p>
          <p className="mt-1 text-xs text-slate-500">
            This student currently has zero active PAID fee records for the selected filters.
          </p>
        </div>
      ) : (
        <>
          <div className="overflow-x-auto py-5">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-300 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                  <th className="py-2 pr-3">Control No.</th>
                  <th className="py-2 pr-3">Fee Category</th>
                  <th className="py-2 pr-3">Academic Period</th>
                  <th className="py-2 pr-3">Paid (PHT)</th>
                  <th className="py-2 pr-3">Collector</th>
                  <th className="py-2 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {slip.items.map((item) => (
                  <tr key={item.paymentId}>
                    <td className="py-2.5 pr-3 font-mono font-semibold text-slate-900 whitespace-nowrap">
                      {item.controlNumber}
                    </td>
                    <td className="py-2.5 pr-3 font-medium text-slate-900">{item.feeName}</td>
                    <td className="py-2.5 pr-3 text-slate-600">{item.academicPeriod}</td>
                    <td className="py-2.5 pr-3 text-slate-600 whitespace-nowrap">
                      {formatManilaDateTime(item.paidAtUtc)}
                    </td>
                    <td className="py-2.5 pr-3 text-slate-700">{item.collectedByName}</td>
                    <td className="py-2.5 text-right font-mono font-semibold text-slate-900 whitespace-nowrap">
                      {formatPhp(item.amountCentavos)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-slate-900">
                  <td
                    colSpan={5}
                    className="py-3 pr-3 text-right text-xs font-bold uppercase tracking-wider text-slate-900"
                  >
                    Total Paid
                  </td>
                  <td className="py-3 text-right font-mono text-base font-bold text-slate-900 whitespace-nowrap">
                    {formatPhp(slip.totalCentavos)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          <footer className="mt-4 border-t border-slate-200 pt-4 text-[11px] text-slate-500">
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
