import {
  ACADEMIC_PERIODS,
  formatManilaDateTime,
  formatPhp,
  isAcademicPeriod,
  type AcademicPeriod,
  type CreateFeeFormInput,
  type FeeCategoryRecord,
  type UpdateFeeFormInput,
  type VerifyAdminPasswordResponse,
} from "@csc/shared";
import {
  AlertCircle,
  Ban,
  CheckCircle2,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Tags,
  X,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { ApiClientError, createFeeApi, listFeesApi, updateFeeApi } from "../api/client";
import { FeeFormModal } from "../components/FeeFormModal";
import { PasswordConfirmModal } from "../components/PasswordConfirmModal";
import { useOfficerAuth } from "../hooks/useOfficerAuth";
import { toast } from "@/hooks/use-toast";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const ALL_PERIODS = "__all__";

type LoadResult =
  | { ok: true; fees: FeeCategoryRecord[]; academicPeriods: AcademicPeriod[] }
  | { ok: false; aborted: boolean; message: string };

async function fetchFees(
  academicPeriod: string,
  includeInactive: boolean,
  signal?: AbortSignal
): Promise<LoadResult> {
  try {
    const response = await listFeesApi(
      {
        academicPeriod: academicPeriod || undefined,
        includeInactive,
      },
      signal
    );
    return {
      ok: true,
      fees: response.fees,
      academicPeriods: response.academicPeriods,
    };
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      return { ok: false, aborted: true, message: "" };
    }
    const message =
      err instanceof ApiClientError
        ? err.message
        : "Cannot load fee categories. Check server connection and retry.";
    return { ok: false, aborted: false, message };
  }
}

export function FeesPage() {
  const { officer } = useOfficerAuth();
  const isFinanceAdmin = officer?.role === "FINANCE_ADMIN";

  const [fees, setFees] = useState<FeeCategoryRecord[]>([]);
  const [academicPeriods, setAcademicPeriods] = useState<AcademicPeriod[]>([
    ...ACADEMIC_PERIODS,
  ]);
  const [selectedPeriod, setSelectedPeriod] = useState<AcademicPeriod | "">("");
  const [includeInactive, setIncludeInactive] = useState(true);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [modalState, setModalState] = useState<
    { mode: "create"; fee: null } | { mode: "edit"; fee: FeeCategoryRecord } | null
  >(null);
  const [feeCreateConfirmation, setFeeCreateConfirmation] = useState<{
    token: string;
    expiresAtMs: number;
  } | null>(null);
  const [passwordGate, setPasswordGate] = useState<
    | { reason: "open-create" }
    | { reason: "submit-guardrail"; pendingInput: CreateFeeFormInput }
    | { reason: "edit-fee"; fee: FeeCategoryRecord; pendingInput: UpdateFeeFormInput }
    | { reason: "toggle-active"; fee: FeeCategoryRecord }
    | null
  >(null);
  const [modalExternalError, setModalExternalError] = useState<string | null>(null);

  const hasValidCreateConfirmation = Boolean(
    feeCreateConfirmation && feeCreateConfirmation.token.trim().length > 0
  );

  useEffect(() => {
    if (!feeCreateConfirmation) return;
    const remainingMs = feeCreateConfirmation.expiresAtMs - Date.now();
    if (remainingMs <= 0) {
      const clearNow = window.setTimeout(() => setFeeCreateConfirmation(null), 0);
      return () => {
        window.clearTimeout(clearNow);
      };
    }
    const timer = window.setTimeout(() => {
      setFeeCreateConfirmation(null);
    }, remainingMs);
    return () => {
      window.clearTimeout(timer);
    };
  }, [feeCreateConfirmation]);

  useEffect(() => {
    const controller = new AbortController();
    void fetchFees(selectedPeriod, includeInactive, controller.signal).then((result) => {
      if (controller.signal.aborted) return;
      if (result.ok) {
        setFees(result.fees);
        setAcademicPeriods(result.academicPeriods);
        setLoadError(null);
      } else if (!result.aborted) {
        setLoadError(result.message);
      }
      setIsLoading(false);
    });
    return () => {
      controller.abort();
    };
  }, [selectedPeriod, includeInactive]);

  const refresh = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    const result = await fetchFees(selectedPeriod, includeInactive);
    if (result.ok) {
      setFees(result.fees);
      setAcademicPeriods(result.academicPeriods);
    } else if (!result.aborted) {
      setLoadError(result.message);
    }
    setIsLoading(false);
  }, [selectedPeriod, includeInactive]);

  function handleRequestCreateFee() {
    if (!isFinanceAdmin) return;
    setFeeCreateConfirmation(null);
    setModalExternalError(null);
    setPasswordGate({ reason: "open-create" });
  }

  function handleCloseModal() {
    setModalState(null);
    setFeeCreateConfirmation(null);
    setModalExternalError(null);
    setPasswordGate((prev) =>
      prev?.reason === "submit-guardrail" || prev?.reason === "edit-fee" ? null : prev
    );
  }

  function handleRequirePasswordConfirm(pendingInput: CreateFeeFormInput) {
    setFeeCreateConfirmation(null);
    setPasswordGate({ reason: "submit-guardrail", pendingInput });
  }

  function handleRequestUpdateConfirm(fee: FeeCategoryRecord, pendingInput: UpdateFeeFormInput) {
    setModalExternalError(null);
    setPasswordGate({ reason: "edit-fee", fee, pendingInput });
  }

  function handleRequestToggleActive(target: FeeCategoryRecord) {
    if (togglingId) return;
    setActionError(null);
    setPasswordGate({ reason: "toggle-active", fee: target });
  }

  async function handleCreate(input: CreateFeeFormInput) {
    const token =
      feeCreateConfirmation &&
      feeCreateConfirmation.token.trim().length > 0 &&
      Date.now() < feeCreateConfirmation.expiresAtMs
        ? feeCreateConfirmation.token
        : null;

    if (!token) {
      handleRequirePasswordConfirm(input);
      throw new ApiClientError(
        403,
        "PASSWORD_CONFIRMATION_REQUIRED",
        "Finance Head password confirmation is required before creating a fee category."
      );
    }

    try {
      const res = await createFeeApi({ ...input, confirmationToken: token });
      setFeeCreateConfirmation(null);
      setModalExternalError(null);
      setActionError(null);
      await refresh();
      toast({
        variant: "success",
        title: "Fee category created",
        description: `${res.fee.name} (${res.fee.academicPeriod}) — ${formatPhp(res.fee.amountCentavos)}.`,
      });
    } catch (err) {
      if (err instanceof ApiClientError && err.code === "PASSWORD_CONFIRMATION_REQUIRED") {
        handleRequirePasswordConfirm(input);
      }
      throw err;
    }
  }

  async function handlePasswordConfirmed(confirmation: VerifyAdminPasswordResponse) {
    const nextConfirmation = {
      token: confirmation.confirmationToken,
      expiresAtMs: Date.parse(confirmation.expiresAtUtc),
    };
    const activeGate = passwordGate;

    if (!activeGate || activeGate.reason === "open-create") {
      setFeeCreateConfirmation(nextConfirmation);
      setModalExternalError(null);
      setPasswordGate(null);
      setModalState({ mode: "create", fee: null });
      return;
    }

    if (activeGate.reason === "edit-fee") {
      try {
        const res = await updateFeeApi(activeGate.fee.id, {
          ...activeGate.pendingInput,
          confirmationToken: nextConfirmation.token,
        });
        setModalExternalError(null);
        setActionError(null);
        setPasswordGate(null);
        setModalState(null);
        await refresh();
        toast({
          variant: "success",
          title: "Fee category updated",
          description: `${res.fee.name} (${res.fee.academicPeriod}) — ${formatPhp(res.fee.amountCentavos)}.`,
        });
      } catch (err) {
        if (err instanceof ApiClientError && err.code === "PASSWORD_CONFIRMATION_REQUIRED") {
          throw err;
        }
        setPasswordGate(null);
        setModalExternalError(
          err instanceof ApiClientError
            ? err.message
            : "Unable to update fee category. Please retry."
        );
      }
      return;
    }

    if (activeGate.reason === "toggle-active") {
      const target = activeGate.fee;
      setTogglingId(target.id);
      try {
        const res = await updateFeeApi(target.id, {
          isActive: !target.isActive,
          confirmationToken: nextConfirmation.token,
        });
        setActionError(null);
        setPasswordGate(null);
        await refresh();
        toast({
          variant: "success",
          title: res.fee.isActive ? "Fee category reactivated" : "Fee category deactivated",
          description: `${res.fee.name} (${res.fee.academicPeriod}).`,
        });
      } catch (err) {
        if (err instanceof ApiClientError && err.code === "PASSWORD_CONFIRMATION_REQUIRED") {
          throw err;
        }
        setPasswordGate(null);
        setActionError(
          err instanceof ApiClientError
            ? err.message
            : "Unable to update fee status. Please retry."
        );
      } finally {
        setTogglingId(null);
      }
      return;
    }

    setFeeCreateConfirmation(nextConfirmation);
    try {
      const res = await createFeeApi({
        ...activeGate.pendingInput,
        confirmationToken: nextConfirmation.token,
      });
      setFeeCreateConfirmation(null);
      setModalExternalError(null);
      setActionError(null);
      setPasswordGate(null);
      setModalState(null);
      await refresh();
      toast({
        variant: "success",
        title: "Fee category created",
        description: `${res.fee.name} (${res.fee.academicPeriod}) — ${formatPhp(res.fee.amountCentavos)}.`,
      });
    } catch (err) {
      if (err instanceof ApiClientError && err.code === "PASSWORD_CONFIRMATION_REQUIRED") {
        setFeeCreateConfirmation(null);
        throw err;
      }
      setPasswordGate(null);
      setModalExternalError(
        err instanceof ApiClientError
          ? err.message
          : "Unable to create fee category. Please retry."
      );
    }
  }

  async function handleUpdate(id: string, input: UpdateFeeFormInput) {
    const target = fees.find((fee) => fee.id === id);
    if (target) {
      handleRequestUpdateConfirm(target, input);
    }
  }

  return (
    <div className="max-w-5xl space-y-6 animate-[fade-up_160ms_ease-out]">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-emerald-700">
            Fee Configuration
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#101917]">
            Fee Categories
          </h1>
          <p className="mt-1 text-sm text-[#5e6d69]">
            Configure independent uniform fixed-amount fee fields (e.g., CCS Fee, Gender Club
            Fee, Venom Publication Fee) for each academic period.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void refresh()}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300/90 bg-white px-3.5 py-2 text-sm font-medium text-[#4a5854] shadow-2xs transition hover:bg-slate-50 hover:text-[#101917] focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:ring-offset-1 disabled:opacity-60"
          >
            <RefreshCw
              size={15}
              strokeWidth={2}
              className={isLoading ? "animate-spin" : ""}
              aria-hidden="true"
            />
            <span>Refresh</span>
          </button>
          {isFinanceAdmin && (
            <button
              type="button"
              onClick={handleRequestCreateFee}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-800 focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:ring-offset-1"
            >
              <Plus size={16} strokeWidth={2} aria-hidden="true" />
              <span>Add Fee Category</span>
            </button>
          )}
        </div>
      </header>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e2e7e4] bg-white px-4 py-3.5 shadow-xs">
        <div className="flex flex-wrap items-center gap-3">
          <label
            htmlFor="period-filter"
            className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#5e6d69]"
          >
            Academic Period
          </label>
          <Select
            value={selectedPeriod || ALL_PERIODS}
            onValueChange={(value) => {
              const next = value === ALL_PERIODS ? "" : value;
              setIsLoading(true);
              setSelectedPeriod(next === "" ? "" : isAcademicPeriod(next) ? next : "");
            }}
          >
            <SelectTrigger id="period-filter" className="w-[200px] bg-white">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_PERIODS}>All Academic Periods</SelectItem>
              {academicPeriods.map((period) => (
                <SelectItem key={period} value={period}>
                  {period}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#e2e7e4] bg-[#f6f7f6] px-3 py-1.5 text-xs font-medium text-[#4a5854] transition hover:bg-[#edf1ee]">
          <input
            type="checkbox"
            checked={includeInactive}
            onChange={(e) => {
              setIsLoading(true);
              setIncludeInactive(e.target.checked);
            }}
            className="h-3.5 w-3.5 rounded border-slate-300 accent-emerald-700 focus:ring-emerald-700"
          />
          <span>Show inactive fees</span>
        </label>
      </div>

      {loadError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          <div className="flex items-center gap-2">
            <AlertCircle size={18} strokeWidth={1.75} className="shrink-0" aria-hidden="true" />
            <span>{loadError}</span>
          </div>
          <button
            type="button"
            onClick={() => void refresh()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-800 hover:bg-rose-100 focus:outline-none focus:ring-2 focus:ring-rose-700"
          >
            <RefreshCw size={13} strokeWidth={2} aria-hidden="true" />
            <span>Retry</span>
          </button>
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
        >
          <div className="flex items-center gap-2">
            <AlertCircle size={18} strokeWidth={1.75} className="shrink-0" aria-hidden="true" />
            <span>{actionError}</span>
          </div>
          <button
            type="button"
            aria-label="Dismiss error"
            onClick={() => setActionError(null)}
            className="rounded p-1 text-amber-800 hover:bg-amber-100 focus:outline-none focus:ring-2 focus:ring-amber-700"
          >
            <X size={15} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>
      )}

      {isLoading && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div
              key={idx}
              className="animate-pulse rounded-2xl border border-[#e2e7e4] bg-white p-5 shadow-xs"
            >
              <div className="h-3 w-28 rounded bg-slate-100" />
              <div className="mt-2 h-5 w-36 rounded bg-slate-200" />
              <div className="mt-5 h-8 w-24 rounded bg-slate-200" />
              <div className="mt-5 flex gap-2 border-t border-slate-100 pt-4">
                <div className="h-8 flex-1 rounded-lg bg-slate-100" />
                <div className="h-8 flex-1 rounded-lg bg-slate-100" />
              </div>
            </div>
          ))}
        </div>
      )}

      {!isLoading && !loadError && fees.length === 0 && (
        <section className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#f1f4f2] text-[#5e6d69]">
            <Tags size={24} strokeWidth={1.5} aria-hidden="true" />
          </div>
          <h2 className="text-sm font-semibold text-[#101917]">
            No fee categories configured — create your first fee
          </h2>
          <p className="mt-1 text-xs text-[#5e6d69]">
            Add distinct college fees so collectors can mark each category paid independently.
          </p>
          {isFinanceAdmin && (
            <button
              type="button"
              onClick={handleRequestCreateFee}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-sm font-semibold text-white hover:bg-emerald-800 focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:ring-offset-1"
            >
              <Plus size={16} strokeWidth={2} aria-hidden="true" />
              <span>Create Fee Category</span>
            </button>
          )}
        </section>
      )}

      {!isLoading && fees.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {fees.map((fee) => {
            const isToggling = togglingId === fee.id;
            return (
              <article
                key={fee.id}
                className={`flex flex-col justify-between rounded-2xl border p-5 shadow-xs transition ${
                  fee.isActive
                    ? "border-[#e2e7e4] bg-white hover:border-slate-300"
                    : "border-dashed border-slate-300 bg-[#f4f6f5]"
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[11px] font-medium uppercase tracking-wider text-[#5e6d69]">
                        {fee.academicPeriod}
                      </p>
                      <h2 className="mt-0.5 text-base font-semibold leading-snug text-[#101917]">
                        {fee.name}
                      </h2>
                    </div>
                    <span
                      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                        fee.isActive
                          ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                          : "border-slate-300 bg-white text-slate-600"
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`h-1.5 w-1.5 rounded-full ${
                          fee.isActive ? "bg-emerald-600" : "bg-slate-400"
                        }`}
                      />
                      <span>{fee.isActive ? "Active" : "Inactive"}</span>
                    </span>
                  </div>

                  <p className="mt-5 font-mono text-2xl font-bold tracking-tight text-[#101917]">
                    {formatPhp(fee.amountCentavos)}
                  </p>
                  <p className="mt-1 font-mono text-[11px] text-[#5e6d69]">
                    Updated (PHT): {formatManilaDateTime(fee.updatedAtUtc)}
                  </p>
                </div>

                <div className="mt-5 flex items-center gap-2 border-t border-[#e2e7e4] pt-4">
                  <button
                    type="button"
                    onClick={() => setModalState({ mode: "edit", fee })}
                    disabled={isToggling}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-300/90 bg-white px-3 py-1.5 text-xs font-medium text-[#4a5854] transition hover:bg-slate-50 hover:text-[#101917] focus:outline-none focus:ring-2 focus:ring-emerald-700 disabled:opacity-50"
                  >
                    <Pencil size={13} strokeWidth={2} aria-hidden="true" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRequestToggleActive(fee)}
                    disabled={isToggling}
                    className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:opacity-50 ${
                      fee.isActive
                        ? "border-amber-200 bg-white text-amber-800 hover:bg-amber-50 focus:ring-amber-700"
                        : "border-emerald-200 bg-white text-emerald-700 hover:bg-emerald-50 focus:ring-emerald-700"
                    }`}
                  >
                    {isToggling ? (
                      <Loader2
                        size={13}
                        strokeWidth={2}
                        className="animate-spin"
                        aria-hidden="true"
                      />
                    ) : fee.isActive ? (
                      <Ban size={13} strokeWidth={2} aria-hidden="true" />
                    ) : (
                      <CheckCircle2 size={13} strokeWidth={2} aria-hidden="true" />
                    )}
                    <span>{fee.isActive ? "Deactivate" : "Reactivate"}</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {modalState && (
        <FeeFormModal
          mode={modalState.mode}
          fee={modalState.fee}
          defaultAcademicPeriod={selectedPeriod || "1st Sem"}
          hasPasswordConfirmation={
            modalState.mode === "create" ? hasValidCreateConfirmation : undefined
          }
          externalError={modalExternalError}
          onRequirePasswordConfirm={
            modalState.mode === "create" ? handleRequirePasswordConfirm : undefined
          }
          onRequestUpdateConfirm={
            modalState.mode === "edit" ? handleRequestUpdateConfirm : undefined
          }
          onClearExternalError={() => setModalExternalError(null)}
          onClose={handleCloseModal}
          onCreate={handleCreate}
          onUpdate={handleUpdate}
        />
      )}

      {passwordGate && (
        <PasswordConfirmModal
          officerUsername={officer?.username}
          isGuardrailRetry={passwordGate.reason === "submit-guardrail"}
          description={
            passwordGate.reason === "edit-fee"
              ? `Enter your Finance Head password to save changes to ${passwordGate.fee.name} (${passwordGate.fee.academicPeriod}).`
              : passwordGate.reason === "toggle-active"
                ? passwordGate.fee.isActive
                  ? `Enter your Finance Head password to deactivate ${passwordGate.fee.name} (${passwordGate.fee.academicPeriod}).`
                  : `Enter your Finance Head password to reactivate ${passwordGate.fee.name} (${passwordGate.fee.academicPeriod}).`
                : "Enter your Finance Head password to unlock Add Fee Category."
          }
          confirmLabel={
            passwordGate.reason === "edit-fee"
              ? "Verify & Save Changes"
              : passwordGate.reason === "toggle-active"
                ? passwordGate.fee.isActive
                  ? "Verify & Deactivate"
                  : "Verify & Reactivate"
                : "Verify & Continue"
          }
          tone={
            passwordGate.reason === "toggle-active" && passwordGate.fee.isActive
              ? "rose"
              : "emerald"
          }
          onCancel={() => setPasswordGate(null)}
          onConfirmed={handlePasswordConfirmed}
        />
      )}
    </div>
  );
}
