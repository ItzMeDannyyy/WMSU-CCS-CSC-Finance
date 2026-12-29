import {
  formatManilaDateTime,
  formatPhp,
  type StudentFeeStatusItem,
  type StudentWithFees,
} from "@csc/shared";
import { AlertCircle, Ban, X } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";

interface VoidPaymentModalProps {
  student: StudentWithFees;
  fee: StudentFeeStatusItem;
  externalError?: string | null;
  onClearExternalError?: () => void;
  onClose: () => void;
  onRequestVoidConfirm: (paymentId: string, reason: string) => void;
}

export function VoidPaymentModal({
  student,
  fee,
  externalError = null,
  onClearExternalError,
  onClose,
  onRequestVoidConfirm,
}: VoidPaymentModalProps) {
  const [reason, setReason] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (
        event.key === "Escape" &&
        !document.querySelector('[data-password-confirm-modal="true"]')
      ) {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!fee.paymentId) return;

    const trimmed = reason.trim();
    if (trimmed.length < 5) {
      setErrorMessage("Void reason must be at least 5 characters.");
      return;
    }

    setErrorMessage(null);
    onClearExternalError?.();
    onRequestVoidConfirm(fee.paymentId, trimmed);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="void-modal-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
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
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-700 disabled:opacity-50"
          >
            <X size={18} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="p-6 space-y-4">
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

          {(errorMessage ?? externalError) && (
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
              <span>{errorMessage ?? externalError}</span>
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
              aria-invalid={Boolean(errorMessage ?? externalError)}
              placeholder="Explain why this payment is being voided (min. 5 characters)..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-[#101917] placeholder:text-slate-400 transition focus:border-rose-700 focus:outline-none focus:ring-2 focus:ring-rose-700/20 disabled:bg-slate-50"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-[#4a5854] hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:ring-offset-1"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-rose-700 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-rose-800 focus:outline-none focus:ring-2 focus:ring-rose-700 focus:ring-offset-1"
            >
              <Ban size={16} strokeWidth={2} aria-hidden="true" />
              <span>Continue to Confirm</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
