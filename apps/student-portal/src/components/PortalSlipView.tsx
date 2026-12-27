import {
  formatManilaDateTime,
  formatPhp,
  type PortalLookupResponse,
} from "@csc/shared";
import { ArrowLeft, Printer, ReceiptText, ShieldCheck } from "lucide-react";

interface PortalSlipViewProps {
  data: PortalLookupResponse;
  onBack: () => void;
}

export function PortalSlipView({ data, onBack }: PortalSlipViewProps) {
  const paidFees = data.fees.filter((fee) => fee.status === "PAID");

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          <ArrowLeft size={14} strokeWidth={2} aria-hidden="true" />
          <span>Back to Status</span>
        </button>

        <button
          type="button"
          onClick={() => window.print()}
          disabled={paidFees.length === 0}
          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50"
        >
          <Printer size={14} strokeWidth={2} aria-hidden="true" />
          <span>Print / Save PDF</span>
        </button>
      </div>

      <article className="rounded-xl border border-slate-300 bg-white p-6 shadow-sm print:rounded-none print:border-0 print:p-0 print:shadow-none">
        <header className="flex flex-wrap items-start justify-between gap-3 border-b-2 border-slate-900 pb-4">
          <div className="flex items-start gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-white">
              <ShieldCheck size={20} strokeWidth={1.9} aria-hidden="true" />
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-600">
                Western Mindanao State University
              </p>
              <h1 className="text-base font-bold text-slate-900">
                CCS College Student Council
              </h1>
              <p className="text-[11px] font-medium text-slate-600">
                Personal Student Payment Slip
              </p>
            </div>
          </div>
          <div className="text-right text-[11px] text-slate-600">
            <p className="font-semibold text-slate-900">Generated (PHT)</p>
            <p>{formatManilaDateTime(data.generatedAtUtc)}</p>
          </div>
        </header>

        <section className="grid gap-2 border-b border-slate-200 py-3.5 text-xs sm:grid-cols-3">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              Student Name
            </p>
            <p className="font-semibold text-slate-900">{data.student.fullName}</p>
          </div>
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              Student ID
            </p>
            <p className="font-mono font-semibold text-slate-900">
              {data.student.studentId}
            </p>
          </div>
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              School Email
            </p>
            <p className="text-slate-700 break-all">{data.student.schoolEmail}</p>
          </div>
        </section>

        {paidFees.length === 0 ? (
          <div className="py-10 text-center">
            <ReceiptText
              size={26}
              strokeWidth={1.5}
              className="mx-auto mb-2 text-slate-400"
              aria-hidden="true"
            />
            <p className="text-sm font-medium text-slate-800">No paid fees on this slip</p>
          </div>
        ) : (
          <div className="overflow-x-auto py-4">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-300 text-[10px] font-semibold uppercase tracking-wider text-slate-600">
                  <th className="py-2 pr-2">Control No.</th>
                  <th className="py-2 pr-2">Fee Category</th>
                  <th className="py-2 pr-2">Period</th>
                  <th className="py-2 pr-2">Paid (PHT)</th>
                  <th className="py-2 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {paidFees.map((fee) => (
                  <tr key={fee.feeCategoryId}>
                    <td className="py-2 pr-2 font-mono font-semibold text-slate-900 whitespace-nowrap">
                      {fee.controlNumber ?? "—"}
                    </td>
                    <td className="py-2 pr-2 font-medium text-slate-900">{fee.name}</td>
                    <td className="py-2 pr-2 text-slate-600">{fee.academicPeriod}</td>
                    <td className="py-2 pr-2 text-slate-600 whitespace-nowrap">
                      {fee.paidAtUtc ? formatManilaDateTime(fee.paidAtUtc) : "—"}
                    </td>
                    <td className="py-2 text-right font-mono font-semibold text-slate-900 whitespace-nowrap">
                      {formatPhp(fee.amountCentavos)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-slate-900">
                  <td
                    colSpan={4}
                    className="py-2.5 pr-2 text-right text-[11px] font-bold uppercase tracking-wider text-slate-900"
                  >
                    Total Paid
                  </td>
                  <td className="py-2.5 text-right font-mono text-sm font-bold text-slate-900 whitespace-nowrap">
                    {formatPhp(data.totalPaidCentavos)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}

        <footer className="border-t border-slate-200 pt-3 text-[10px] text-slate-500">
          System-generated personal copy from the WMSU-CCS College Student Council Finance Portal.
        </footer>
      </article>
    </div>
  );
}
