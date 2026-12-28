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
    <div className="space-y-4 animate-[fade-up_180ms_ease-out]">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#e2e7e4] bg-white px-4 py-3 shadow-xs print:hidden">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300/90 bg-white px-3 py-1.5 text-xs font-medium text-[#4a5854] transition hover:bg-slate-50 hover:text-[#101917] focus:outline-none focus:ring-2 focus:ring-emerald-700"
        >
          <ArrowLeft size={14} strokeWidth={2} aria-hidden="true" />
          <span>Back to Status</span>
        </button>

        <button
          type="button"
          onClick={() => window.print()}
          disabled={paidFees.length === 0}
          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-800 focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:ring-offset-1 disabled:opacity-50"
        >
          <Printer size={14} strokeWidth={2} aria-hidden="true" />
          <span>Print / Save PDF</span>
        </button>
      </div>

      <article className="rounded-2xl border border-[#e2e7e4] bg-white p-6 sm:p-8 shadow-md ring-1 ring-slate-900/[0.04] print:rounded-none print:border-0 print:p-0 print:shadow-none print:ring-0">
        <header className="flex flex-wrap items-start justify-between gap-3 border-b-2 border-[#0e1b18] pb-4 print:border-slate-900">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#1e332d] bg-[#0e1b18] text-emerald-300 print:border-slate-900 print:bg-slate-900 print:text-white">
              <ShieldCheck size={20} strokeWidth={1.9} aria-hidden="true" />
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#5e6d69]">
                Western Mindanao State University
              </p>
              <h1 className="mt-0.5 text-base font-bold tracking-tight text-[#101917]">
                CCS College Student Council
              </h1>
              <p className="text-[11px] font-medium text-emerald-800 print:text-slate-700">
                Personal Student Payment Slip
              </p>
            </div>
          </div>
          <div className="text-left sm:text-right text-[11px] text-[#5e6d69]">
            <p className="text-[10px] font-semibold uppercase tracking-[0.12em]">
              Generated (PHT)
            </p>
            <p className="mt-0.5 font-mono font-medium text-[#101917]">
              {formatManilaDateTime(data.generatedAtUtc)}
            </p>
          </div>
        </header>

        <section className="mt-4 grid gap-3 rounded-xl border border-[#e2e7e4] bg-[#f6f7f6] p-3.5 text-xs sm:grid-cols-3 print:border-slate-200 print:bg-slate-50">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#5e6d69]">
              Student Name
            </p>
            <p className="mt-0.5 font-semibold text-[#101917]">{data.student.fullName}</p>
          </div>
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#5e6d69]">
              Student ID
            </p>
            <p className="mt-0.5 font-mono font-semibold text-[#101917]">
              {data.student.studentId}
            </p>
          </div>
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#5e6d69]">
              School Email
            </p>
            <p className="mt-0.5 text-[#4a5854] break-all">{data.student.schoolEmail}</p>
          </div>
        </section>

        {paidFees.length === 0 ? (
          <div className="py-12 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#f1f4f2] text-[#5e6d69]">
              <ReceiptText size={24} strokeWidth={1.5} aria-hidden="true" />
            </div>
            <p className="text-sm font-semibold text-[#101917]">No paid fees on this slip</p>
          </div>
        ) : (
          <div className="overflow-x-auto py-5">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b-2 border-[#e2e7e4] text-[10px] font-semibold uppercase tracking-[0.12em] text-[#5e6d69] print:border-slate-400">
                  <th className="py-2 pr-3">Control No.</th>
                  <th className="py-2 pr-3">Fee Category</th>
                  <th className="py-2 pr-3">Period</th>
                  <th className="py-2 pr-3">Paid (PHT)</th>
                  <th className="py-2 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e2e7e4] print:divide-slate-200">
                {paidFees.map((fee) => (
                  <tr key={fee.feeCategoryId}>
                    <td className="py-2.5 pr-3 font-mono font-semibold text-[#101917] whitespace-nowrap">
                      {fee.controlNumber ?? "—"}
                    </td>
                    <td className="py-2.5 pr-3 font-medium text-[#101917]">{fee.name}</td>
                    <td className="py-2.5 pr-3 text-[#5e6d69]">{fee.academicPeriod}</td>
                    <td className="py-2.5 pr-3 font-mono text-[#5e6d69] whitespace-nowrap">
                      {fee.paidAtUtc ? formatManilaDateTime(fee.paidAtUtc) : "—"}
                    </td>
                    <td className="py-2.5 text-right font-mono font-semibold text-[#101917] whitespace-nowrap">
                      {formatPhp(fee.amountCentavos)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-b-4 border-double border-[#0e1b18] bg-[#f6f7f6]/80 print:border-slate-900 print:bg-white">
                  <td
                    colSpan={4}
                    className="py-3 pr-3 text-right text-[11px] font-bold uppercase tracking-[0.12em] text-[#101917]"
                  >
                    Total Paid
                  </td>
                  <td className="py-3 text-right font-mono text-sm font-bold text-[#101917] whitespace-nowrap">
                    {formatPhp(data.totalPaidCentavos)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}

        <footer className="border-t border-[#e2e7e4] pt-3.5 text-[10px] leading-relaxed text-[#5e6d69]">
          System-generated personal copy from the WMSU-CCS College Student Council Finance Portal.
        </footer>
      </article>
    </div>
  );
}
