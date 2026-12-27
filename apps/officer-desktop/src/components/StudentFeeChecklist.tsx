import {
  formatManilaDateTime,
  formatPhp,
  type CreatePaymentsResponse,
  type StudentFeeStatusItem,
  type StudentWithFees,
} from "@csc/shared";
import {
  AlertCircle,
  Ban,
  CheckCircle2,
  CreditCard,
  Loader2,
  Printer,
  X,
} from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { ApiClientError } from "../api/client";

interface StudentFeeChecklistProps {
  student: StudentWithFees;
  isAdmin: boolean;
  onConfirmPayment: (
    studentId: string,
    feeCategoryIds: string[]
  ) => Promise<CreatePaymentsResponse>;
  onOpenVoid: (student: StudentWithFees, fee: StudentFeeStatusItem) => void;
}

export function StudentFeeChecklist({
  student,
  isAdmin,
  onConfirmPayment,
  onOpenVoid,
}: StudentFeeChecklistProps) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isPending, setIsPending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lastReceipt, setLastReceipt] = useState<CreatePaymentsResponse | null>(null);

  const unpaidFeeIds = new Set(
    student.fees.filter((fee) => fee.status === "UNPAID" && fee.isActive).map((f) => f.feeCategoryId)
  );
  const validSelectedIds = selectedIds.filter((id) => unpaidFeeIds.has(id));
  const hasPaidFees = student.fees.some((fee) => fee.status === "PAID");

  const selectedTotalCentavos = student.fees.reduce((sum, fee) => {
    if (validSelectedIds.includes(fee.feeCategoryId)) {
      return sum + fee.amountCentavos;
    }
    return sum;
  }, 0);

  function toggleFee(feeCategoryId: string) {
    setErrorMessage(null);
    setLastReceipt(null);
    setSelectedIds((prev) =>
      prev.includes(feeCategoryId)
        ? prev.filter((id) => id !== feeCategoryId)
        : [...prev, feeCategoryId]
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isPending) return;

    if (validSelectedIds.length === 0) {
      setErrorMessage("Select at least one unpaid fee category to record payment.");
      return;
    }

    setErrorMessage(null);
    setIsPending(true);
    try {
      const response = await onConfirmPayment(student.id, validSelectedIds);
      setSelectedIds([]);
      setLastReceipt(response);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage("Cannot reach finance server. Payment was not recorded — retry.");
      }
    } finally {
      setIsPending(false);
    }
  }

  return (
    <article className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 bg-slate-50/70 px-5 py-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-semibold text-slate-900">{student.fullName}</h2>
            <span className="rounded border border-slate-300 bg-white px-2 py-0.5 font-mono text-xs font-medium text-slate-700">
              {student.studentId}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-slate-600">{student.schoolEmail}</p>
        </div>

        <div className="flex items-center gap-2">
          {hasPaidFees ? (
            <Link
              to={`/slips/student/${encodeURIComponent(student.id)}`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-900"
            >
              <Printer size={14} strokeWidth={2} aria-hidden="true" />
              <span>Print / Save Slip</span>
            </Link>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-400">
              <Printer size={14} strokeWidth={2} aria-hidden="true" />
              <span>No Paid Fees</span>
            </span>
          )}
        </div>
      </div>

      <form onSubmit={(e) => void handleSubmit(e)} className="p-5 space-y-4">
        {errorMessage && (
          <div
            role="alert"
            className="flex items-start justify-between gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800"
          >
            <div className="flex items-start gap-2">
              <AlertCircle
                size={16}
                strokeWidth={2}
                className="mt-0.5 shrink-0"
                aria-hidden="true"
              />
              <span>{errorMessage}</span>
            </div>
            <button
              type="button"
              aria-label="Dismiss payment error"
              onClick={() => setErrorMessage(null)}
              className="rounded p-0.5 text-rose-700 hover:bg-rose-100"
            >
              <X size={14} strokeWidth={2} aria-hidden="true" />
            </button>
          </div>
        )}

        {lastReceipt && (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-900"
          >
            <div className="flex items-center gap-2">
              <CheckCircle2 size={16} strokeWidth={2} aria-hidden="true" />
              <span>
                Recorded {formatPhp(lastReceipt.totalCentavos)} (
                {lastReceipt.payments.map((p) => p.controlNumber).join(", ")})
              </span>
            </div>
            <button
              type="button"
              aria-label="Dismiss receipt confirmation"
              onClick={() => setLastReceipt(null)}
              className="rounded p-0.5 text-emerald-800 hover:bg-emerald-100"
            >
              <X size={14} strokeWidth={2} aria-hidden="true" />
            </button>
          </div>
        )}

        {student.fees.length === 0 ? (
          <p className="rounded-lg border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-center text-sm text-slate-500">
            No active fee categories configured for the selected academic period.
          </p>
        ) : (
          <div className="divide-y divide-slate-200 rounded-lg border border-slate-200">
            {student.fees.map((fee) => {
              const isPaid = fee.status === "PAID";
              const isChecked = validSelectedIds.includes(fee.feeCategoryId);

              if (isPaid) {
                return (
                  <div
                    key={fee.feeCategoryId}
                    className="flex flex-wrap items-center justify-between gap-3 bg-emerald-50/40 px-4 py-3"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                          <CheckCircle2 size={12} strokeWidth={2.2} aria-hidden="true" />
                          <span>PAID</span>
                        </span>
                        <span className="text-sm font-medium text-slate-900">{fee.name}</span>
                        {!fee.isActive && (
                          <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                            Historical
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-600">
                        {fee.academicPeriod} · Control{" "}
                        <span className="font-mono font-medium text-slate-800">
                          {fee.controlNumber ?? "—"}
                        </span>
                        {fee.paidAtUtc ? ` · ${formatManilaDateTime(fee.paidAtUtc)}` : ""}
                        {fee.collectedByName ? ` · by ${fee.collectedByName}` : ""}
                      </p>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="font-mono text-sm font-semibold text-emerald-900">
                        {formatPhp(fee.amountCentavos)}
                      </span>
                      {isAdmin && fee.paymentId && (
                        <button
                          type="button"
                          onClick={() => onOpenVoid(student, fee)}
                          disabled={isPending}
                          className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-white px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50 focus:outline-none focus:ring-2 focus:ring-rose-700 disabled:opacity-50"
                        >
                          <Ban size={12} strokeWidth={2} aria-hidden="true" />
                          <span>Void</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              }

              return (
                <label
                  key={fee.feeCategoryId}
                  className={`flex cursor-pointer flex-wrap items-center justify-between gap-3 px-4 py-3 transition ${
                    isChecked ? "bg-slate-100/90" : "bg-white hover:bg-slate-50"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <input
                      type="checkbox"
                      checked={isChecked}
                      disabled={isPending}
                      onChange={() => toggleFee(fee.feeCategoryId)}
                      className="h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-2 focus:ring-emerald-700 focus:ring-offset-1"
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded border border-slate-300 bg-slate-100 px-1.5 py-0.5 text-[11px] font-semibold text-slate-600">
                          UNPAID
                        </span>
                        <span className="text-sm font-medium text-slate-900">{fee.name}</span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500">{fee.academicPeriod}</p>
                    </div>
                  </div>

                  <span className="font-mono text-sm font-semibold text-slate-900">
                    {formatPhp(fee.amountCentavos)}
                  </span>
                </label>
              );
            })}
          </div>
        )}

        {unpaidFeeIds.size > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="text-sm text-slate-600">
              Selected ({validSelectedIds.length}):{" "}
              <span className="font-mono font-semibold text-slate-900">
                {formatPhp(selectedTotalCentavos)}
              </span>
            </div>

            <button
              type="submit"
              disabled={isPending || validSelectedIds.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isPending ? (
                <Loader2 size={16} strokeWidth={2} className="animate-spin" aria-hidden="true" />
              ) : (
                <CreditCard size={16} strokeWidth={2} aria-hidden="true" />
              )}
              <span>{isPending ? "Recording..." : "Confirm Payment"}</span>
            </button>
          </div>
        )}
      </form>
    </article>
  );
}
