import {
  centavosToPesosString,
  parsePesosToCentavos,
  type CreateFeeRequest,
  type FeeCategoryRecord,
  type UpdateFeeRequest,
} from "@csc/shared";
import { AlertCircle, Info, Loader2, Plus, Save, X } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { ApiClientError } from "../api/client";

interface FeeFormModalProps {
  mode: "create" | "edit";
  fee: FeeCategoryRecord | null;
  defaultAcademicPeriod?: string;
  onClose: () => void;
  onCreate: (input: CreateFeeRequest) => Promise<void>;
  onUpdate: (id: string, input: UpdateFeeRequest) => Promise<void>;
}

interface FieldErrors {
  name?: string;
  academicPeriod?: string;
  amount?: string;
}

export function FeeFormModal({
  mode,
  fee,
  defaultAcademicPeriod = "",
  onClose,
  onCreate,
  onUpdate,
}: FeeFormModalProps) {
  const [name, setName] = useState(fee?.name ?? "");
  const [academicPeriod, setAcademicPeriod] = useState(
    fee?.academicPeriod ?? defaultAcademicPeriod
  );
  const [amountInput, setAmountInput] = useState(
    fee ? centavosToPesosString(fee.amountCentavos) : ""
  );
  const [isPending, setIsPending] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);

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
    if (isPending) return;

    setFieldErrors({});
    setFormError(null);

    const localErrors: FieldErrors = {};
    const trimmedName = name.trim();
    const trimmedPeriod = academicPeriod.trim();
    const parsedCentavos = parsePesosToCentavos(amountInput);

    if (trimmedName.length === 0) {
      localErrors.name = "Fee name is required";
    }
    if (mode === "create" && trimmedPeriod.length === 0) {
      localErrors.academicPeriod = "Academic period is required";
    }
    if (parsedCentavos === null) {
      localErrors.amount = "Enter a valid PHP amount greater than 0.00 (up to 2 decimal places)";
    }

    if (Object.keys(localErrors).length > 0 || parsedCentavos === null) {
      setFieldErrors(localErrors);
      return;
    }

    setIsPending(true);
    try {
      if (mode === "create") {
        await onCreate({
          name: trimmedName,
          academicPeriod: trimmedPeriod,
          amountCentavos: parsedCentavos,
        });
      } else if (fee) {
        const payload: UpdateFeeRequest = {};
        if (trimmedName !== fee.name) payload.name = trimmedName;
        if (parsedCentavos !== fee.amountCentavos) payload.amountCentavos = parsedCentavos;

        if (Object.keys(payload).length === 0) {
          setFormError("No changes detected. Update the fee name or fixed amount.");
          setIsPending(false);
          return;
        }
        await onUpdate(fee.id, payload);
      }
      onClose();
    } catch (err) {
      if (err instanceof ApiClientError) {
        if (err.code === "VALIDATION_ERROR" && err.details && err.details.length > 0) {
          const mapped: FieldErrors = {};
          for (const detail of err.details) {
            if (detail.field === "name") mapped.name = detail.issue;
            if (detail.field === "academicPeriod") mapped.academicPeriod = detail.issue;
            if (detail.field === "amountCentavos") mapped.amount = detail.issue;
          }
          setFieldErrors(mapped);
          if (Object.keys(mapped).length === 0) {
            setFormError(err.message);
          }
        } else {
          setFormError(err.message);
        }
      } else {
        setFormError("Unable to save fee category. Please retry.");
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
      aria-labelledby="fee-modal-title"
    >
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-lg">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2 id="fee-modal-title" className="text-base font-semibold text-slate-900">
            {mode === "create" ? "Add Fee Category" : `Edit ${fee?.name ?? "Fee"}`}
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
          {formError && (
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
              <span>{formError}</span>
            </div>
          )}

          {mode === "edit" && (
            <div className="flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
              <Info
                size={15}
                strokeWidth={1.75}
                className="mt-0.5 shrink-0 text-slate-500"
                aria-hidden="true"
              />
              <span>
                Amount changes apply strictly to future payments. Previously recorded payments
                permanently keep their original snapshot amount.
              </span>
            </div>
          )}

          <div>
            <label htmlFor="fee-name" className="block text-sm font-medium text-slate-700 mb-1">
              Fee Name
            </label>
            <input
              id="fee-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={isPending}
              placeholder="e.g. CCS Fee"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20 disabled:bg-slate-50"
            />
            {fieldErrors.name && (
              <p className="mt-1 text-xs font-medium text-rose-700">{fieldErrors.name}</p>
            )}
          </div>

          <div>
            <label htmlFor="fee-period" className="block text-sm font-medium text-slate-700 mb-1">
              Academic Period
            </label>
            <input
              id="fee-period"
              type="text"
              value={academicPeriod}
              onChange={(e) => setAcademicPeriod(e.target.value)}
              disabled={isPending || mode === "edit"}
              placeholder="e.g. AY 2026-2027 1st Sem"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20 disabled:bg-slate-50 disabled:text-slate-500"
            />
            {fieldErrors.academicPeriod && (
              <p className="mt-1 text-xs font-medium text-rose-700">
                {fieldErrors.academicPeriod}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="fee-amount" className="block text-sm font-medium text-slate-700 mb-1">
              Uniform Fixed Amount (PHP)
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-xs font-semibold text-slate-500">
                PHP
              </span>
              <input
                id="fee-amount"
                type="text"
                inputMode="decimal"
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                disabled={isPending}
                placeholder="150.00"
                className="w-full rounded-lg border border-slate-300 pl-12 pr-3 py-2 text-sm font-mono text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20 disabled:bg-slate-50"
              />
            </div>
            {fieldErrors.amount && (
              <p className="mt-1 text-xs font-medium text-rose-700">{fieldErrors.amount}</p>
            )}
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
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
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isPending ? (
                <Loader2 size={16} strokeWidth={2} className="animate-spin" aria-hidden="true" />
              ) : mode === "create" ? (
                <Plus size={16} strokeWidth={2} aria-hidden="true" />
              ) : (
                <Save size={16} strokeWidth={2} aria-hidden="true" />
              )}
              <span>
                {isPending ? "Saving..." : mode === "create" ? "Create Fee" : "Save Changes"}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
