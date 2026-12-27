import {
  formatManilaDateTime,
  formatPhp,
  type StudentFeeStatusItem,
  type StudentWithFees,
} from "@csc/shared";
import { AlertCircle, Ban, Loader2, X } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { ApiClientError } from "../api/client";

interface VoidPaymentModalProps {
  student: StudentWithFees;
  fee: StudentFeeStatusItem;
  onClose: () => void;
  onConfirmVoid: (paymentId: string, reason: string) => Promise<void>;
}

export function VoidPaymentModal({
  student,
  fee,
  onClose,
  onConfirmVoid,
}: VoidPaymentModalProps) {
  const [reason, setReason] = useState("");
  const [isPending, setIsPending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !isPending) {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isPending, onClose]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isPending || !fee.paymentId) return;

    const trimmed = reason.trim();
    if (trimmed.length < 5) {
      setErrorMessage("Void reason must be at least 5 characters.");
      return;
    }

    setErrorMessage(null);
    setIsPending(true);
    try {
      await onConfirmVoid(fee.paymentId, trimmed);
      onClose();
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage("Unable to void payment. Check connection and retry.");
      }
    } finally {
      setIsPending(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="void-modal-title"
    >
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-lg">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2 id="void-modal-title" className="text-base font-semibold text-slate-900">
            Void Payment Record
          </h2>
          <button
            type="button"
            aria-label="Close modal"
            disabled={isPending}
            onClick={onClose}
            className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900 disabled:opacity-50"
          >
            <X size={18} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} noValidate className="p-6 space-y-4">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-sm space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-slate-900">{fee.name}</span>
              <span className="font-mono font-semibold text-slate-900">
                {formatPhp(fee.amountCentavos)}
              </span>
            </div>
            <p className="text-xs text-slate-600">
              {student.fullName} ({student.studentId})
            </p>
            <p className="text-xs font-mono text-slate-500">
              Control No: {fee.controlNumber ?? "—"}
            </p>
            {fee.paidAtUtc && (
              <p className="text-xs text-slate-500">
                Paid (PHT): {formatManilaDateTime(fee.paidAtUtc)}
              </p>
            )}
          </div>

          <p className="text-xs text-slate-600">
            Voiding preserves the original transaction in the audit log, excludes it from
            collected totals, and reverts this fee to <span className="font-semibold">UNPAID</span>{" "}
            so it can be re-collected if needed.
          </p>

          {errorMessage && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800"
            >
              <AlertCircle
                size={16}
                strokeWidth={2}
                className="mt-0.5 shrink-0"
                aria-hidden="true"
              />
              <span>{errorMessage}</span>
            </div>
          )}

          <div>
            <label
              htmlFor="void-reason-input"
              className="block text-sm font-medium text-slate-700 mb-1"
            >
              Mandatory Void Reason
            </label>
            <textarea
              id="void-reason-input"
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              disabled={isPending}
              placeholder="Explain why this payment is being voided (min. 5 characters)..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-rose-700 focus:outline-none focus:ring-2 focus:ring-rose-700/20 disabled:bg-slate-50"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={isPending}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:ring-offset-1 disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="inline-flex items-center gap-1.5 rounded-lg bg-rose-700 px-4 py-2 text-sm font-medium text-white hover:bg-rose-800 focus:outline-none focus:ring-2 focus:ring-rose-700 focus:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isPending ? (
                <Loader2 size={16} strokeWidth={2} className="animate-spin" aria-hidden="true" />
              ) : (
                <Ban size={16} strokeWidth={2} aria-hidden="true" />
              )}
              <span>{isPending ? "Voiding..." : "Confirm Void"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
