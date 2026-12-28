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
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="void-modal-title"
      onClick={(event) => {
        if (event.target === event.currentTarget && !isPending) {
          onClose();
        }
      }}
    >
      <div className="w-full max-w-md animate-[modal-in_140ms_ease-out] rounded-2xl border border-[#e2e7e4] bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-[#e2e7e4] px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-rose-200 bg-rose-50 text-rose-700">
              <Ban size={16} strokeWidth={2} aria-hidden="true" />
            </div>
            <h2 id="void-modal-title" className="text-base font-semibold text-[#101917]">
              Void Payment Record
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close modal"
            disabled={isPending}
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-700 disabled:opacity-50"
          >
            <X size={18} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} noValidate className="p-6 space-y-4">
          <div className="space-y-1.5 rounded-xl border border-[#e2e7e4] bg-[#f6f7f6] p-4 text-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-[#101917]">{fee.name}</span>
              <span className="font-mono font-bold text-[#101917]">
                {formatPhp(fee.amountCentavos)}
              </span>
            </div>
            <p className="text-xs text-[#4a5854]">
              {student.fullName} ({student.studentId})
            </p>
            <p className="font-mono text-xs text-[#5e6d69]">
              Control No: {fee.controlNumber ?? "—"}
            </p>
            {fee.paidAtUtc && (
              <p className="font-mono text-[11px] text-[#5e6d69]">
                Paid (PHT): {formatManilaDateTime(fee.paidAtUtc)}
              </p>
            )}
          </div>

          <p className="text-xs leading-relaxed text-[#5e6d69]">
            Voiding preserves the original transaction in the audit log, excludes it from
            collected totals, and reverts this fee to{" "}
            <span className="font-semibold text-[#101917]">UNPAID</span> so it can be
            re-collected if needed.
          </p>

          {errorMessage && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800"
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
              className="mb-1.5 block text-sm font-medium text-[#101917]"
            >
              Mandatory Void Reason
            </label>
            <textarea
              id="void-reason-input"
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              disabled={isPending}
              aria-invalid={Boolean(errorMessage)}
              placeholder="Explain why this payment is being voided (min. 5 characters)..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-[#101917] placeholder:text-slate-400 transition focus:border-rose-700 focus:outline-none focus:ring-2 focus:ring-rose-700/20 disabled:bg-slate-50"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={isPending}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-[#4a5854] hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:ring-offset-1 disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="inline-flex items-center gap-1.5 rounded-lg bg-rose-700 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-rose-800 focus:outline-none focus:ring-2 focus:ring-rose-700 focus:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-60"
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
