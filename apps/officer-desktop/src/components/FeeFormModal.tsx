import {
  ACADEMIC_PERIODS,
  centavosToPesosString,
  isAcademicPeriod,
  parsePesosToCentavos,
  type AcademicPeriod,
  type CreateFeeFormInput,
  type FeeCategoryRecord,
  type UpdateFeeFormInput,
} from "@csc/shared";
import { AlertCircle, Info, Loader2, Pencil, Plus, Save, ShieldCheck, X } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { ApiClientError } from "../api/client";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface FeeFormModalProps {
  mode: "create" | "edit";
  fee: FeeCategoryRecord | null;
  defaultAcademicPeriod?: AcademicPeriod;
  hasPasswordConfirmation?: boolean;
  externalError?: string | null;
  onRequirePasswordConfirm?: (input: CreateFeeFormInput) => void;
  onRequestUpdateConfirm?: (fee: FeeCategoryRecord, input: UpdateFeeFormInput) => void;
  onClearExternalError?: () => void;
  onClose: () => void;
  onCreate: (input: CreateFeeFormInput) => Promise<void>;
  onUpdate: (id: string, input: UpdateFeeFormInput) => Promise<void>;
}

interface FieldErrors {
  name?: string;
  academicPeriod?: string;
  amount?: string;
}

export function FeeFormModal({
  mode,
  fee,
  defaultAcademicPeriod = "1st Sem",
  hasPasswordConfirmation = false,
  externalError = null,
  onRequirePasswordConfirm,
  onRequestUpdateConfirm,
  onClearExternalError,
  onClose,
  onCreate,
  onUpdate,
}: FeeFormModalProps) {
  const [name, setName] = useState(fee?.name ?? "");
  const [academicPeriod, setAcademicPeriod] = useState<AcademicPeriod>(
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
      if (
        event.key === "Escape" &&
        !event.defaultPrevented &&
        !isPending &&
        !document.querySelector('[data-password-confirm-modal="true"]') &&
        !document.querySelector('[data-slot="select-content"][data-state="open"]')
      ) {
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
    onClearExternalError?.();

    const localErrors: FieldErrors = {};
    const trimmedName = name.trim();
    const parsedCentavos = parsePesosToCentavos(amountInput);

    if (trimmedName.length === 0) {
      localErrors.name = "Fee name is required";
    }
    if (mode === "create" && !isAcademicPeriod(academicPeriod)) {
      localErrors.academicPeriod = "Academic period is required";
    }
    if (parsedCentavos === null) {
      localErrors.amount = "Enter a valid PHP amount greater than 0.00 (up to 2 decimal places)";
    }

    if (Object.keys(localErrors).length > 0 || parsedCentavos === null) {
      setFieldErrors(localErrors);
      return;
    }

    const createPayload: CreateFeeFormInput = {
      name: trimmedName,
      academicPeriod,
      amountCentavos: parsedCentavos,
    };

    if (mode === "create" && !hasPasswordConfirmation) {
      setFormError("Please confirm your Finance Head password to continue.");
      onRequirePasswordConfirm?.(createPayload);
      return;
    }

    if (mode === "edit" && fee) {
      const payload: UpdateFeeFormInput = {};
      if (trimmedName !== fee.name) payload.name = trimmedName;
      if (parsedCentavos !== fee.amountCentavos) payload.amountCentavos = parsedCentavos;

      if (Object.keys(payload).length === 0) {
        setFormError("No changes detected. Update the fee name or fixed amount.");
        return;
      }
      if (onRequestUpdateConfirm) {
        onRequestUpdateConfirm(fee, payload);
        return;
      }
    }

    setIsPending(true);
    try {
      if (mode === "create") {
        await onCreate(createPayload);
      } else if (fee) {
        const payload: UpdateFeeFormInput = {};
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
        if (mode === "create" && err.code === "PASSWORD_CONFIRMATION_REQUIRED") {
          setFormError("Password confirmation expired or invalid. Please verify your password again.");
          onRequirePasswordConfirm?.(createPayload);
          return;
        }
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="fee-modal-title"
      onClick={(event) => {
        if (event.target === event.currentTarget && !isPending) {
          onClose();
        }
      }}
    >
      <div className="w-full max-w-md animate-[modal-in_140ms_ease-out] rounded-2xl border border-[#e2e7e4] bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-[#e2e7e4] px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700">
              {mode === "create" ? (
                <Plus size={16} strokeWidth={2} aria-hidden="true" />
              ) : (
                <Pencil size={15} strokeWidth={2} aria-hidden="true" />
              )}
            </div>
            <h2 id="fee-modal-title" className="text-base font-semibold text-[#101917]">
              {mode === "create" ? "Add Fee Category" : `Edit ${fee?.name ?? "Fee"}`}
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
          {mode === "create" &&
            (hasPasswordConfirmation ? (
              <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-medium text-emerald-800">
                <ShieldCheck size={15} strokeWidth={2} className="shrink-0" aria-hidden="true" />
                <span>Finance Head password verified</span>
              </div>
            ) : (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-medium text-amber-900"
              >
                <AlertCircle size={15} strokeWidth={2} className="shrink-0" aria-hidden="true" />
                <span>Password confirmation required before creating a fee</span>
              </div>
            ))}

          {(formError ?? externalError) && (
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
              <span>{formError ?? externalError}</span>
            </div>
          )}

          {mode === "edit" && (
            <div className="flex items-start gap-2 rounded-xl border border-[#e2e7e4] bg-[#f6f7f6] px-3.5 py-2.5 text-xs text-[#4a5854]">
              <Info
                size={15}
                strokeWidth={1.75}
                className="mt-0.5 shrink-0 text-emerald-700"
                aria-hidden="true"
              />
              <span>
                Amount changes apply strictly to future payments. Previously recorded payments
                permanently keep their original snapshot amount.
              </span>
            </div>
          )}

          <div>
            <label htmlFor="fee-name" className="mb-1.5 block text-sm font-medium text-[#101917]">
              Fee Name
            </label>
            <input
              id="fee-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={isPending}
              aria-invalid={Boolean(fieldErrors.name)}
              placeholder="e.g. CCS Fee"
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-[#101917] placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20 disabled:bg-slate-50"
            />
            {fieldErrors.name && (
              <p className="mt-1 text-xs font-medium text-rose-700">{fieldErrors.name}</p>
            )}
          </div>

          <div>
            <label htmlFor="fee-period" className="mb-1.5 block text-sm font-medium text-[#101917]">
              Academic Period
            </label>
            <Select
              value={academicPeriod}
              disabled={isPending || mode === "edit"}
              onValueChange={(value) => {
                if (isAcademicPeriod(value)) {
                  setAcademicPeriod(value);
                }
              }}
            >
              <SelectTrigger
                id="fee-period"
                aria-invalid={Boolean(fieldErrors.academicPeriod)}
                className="w-full bg-white"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ACADEMIC_PERIODS.map((period) => (
                  <SelectItem key={period} value={period}>
                    {period}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {fieldErrors.academicPeriod && (
              <p className="mt-1 text-xs font-medium text-rose-700">
                {fieldErrors.academicPeriod}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="fee-amount" className="mb-1.5 block text-sm font-medium text-[#101917]">
              Uniform Fixed Amount (PHP)
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-xs font-semibold text-[#5e6d69]">
                PHP
              </span>
              <input
                id="fee-amount"
                type="text"
                inputMode="decimal"
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                disabled={isPending}
                aria-invalid={Boolean(fieldErrors.amount)}
                placeholder="150.00"
                className="w-full rounded-lg border border-slate-300 pl-12 pr-3 py-2.5 font-mono text-sm text-[#101917] placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20 disabled:bg-slate-50"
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
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-[#4a5854] hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:ring-offset-1 disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-800 focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-60"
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
