import {
  formatManilaDateTime,
  formatPhp,
  type CreateFeeRequest,
  type FeeCategoryRecord,
  type UpdateFeeRequest,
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

type LoadResult =
  | { ok: true; fees: FeeCategoryRecord[]; academicPeriods: string[] }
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
  const [fees, setFees] = useState<FeeCategoryRecord[]>([]);
  const [academicPeriods, setAcademicPeriods] = useState<string[]>([]);
  const [selectedPeriod, setSelectedPeriod] = useState("");
  const [includeInactive, setIncludeInactive] = useState(true);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [modalState, setModalState] = useState<
    { mode: "create"; fee: null } | { mode: "edit"; fee: FeeCategoryRecord } | null
  >(null);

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

  async function handleCreate(input: CreateFeeRequest) {
    await createFeeApi(input);
    setActionError(null);
    await refresh();
  }

  async function handleUpdate(id: string, input: UpdateFeeRequest) {
    await updateFeeApi(id, input);
    setActionError(null);
    await refresh();
  }

  async function handleToggleActive(target: FeeCategoryRecord) {
    if (togglingId) return;
    setActionError(null);
    setTogglingId(target.id);
    try {
      await handleUpdate(target.id, { isActive: !target.isActive });
    } catch (err) {
      setActionError(
        err instanceof ApiClientError
          ? err.message
          : "Unable to update fee status. Please retry."
      );
    } finally {
      setTogglingId(null);
    }
  }

  return (
    <div className="max-w-5xl space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Fee Categories
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Configure independent uniform fixed-amount fee fields (e.g., CCS Fee, Gender Club
            Fee, Venom Publication Fee) for each academic period.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void refresh()}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:ring-offset-1 disabled:opacity-60"
          >
            <RefreshCw
              size={15}
              strokeWidth={2}
              className={isLoading ? "animate-spin" : ""}
              aria-hidden="true"
            />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => setModalState({ mode: "create", fee: null })}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-sm font-medium text-white hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:ring-offset-1"
          >
            <Plus size={16} strokeWidth={2} aria-hidden="true" />
            <span>Add Fee Category</span>
          </button>
        </div>
      </header>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
        <div className="flex flex-wrap items-center gap-3">
          <label htmlFor="period-filter" className="text-xs font-medium uppercase tracking-wider text-slate-500">
            Academic Period
          </label>
          <select
            id="period-filter"
            value={selectedPeriod}
            onChange={(e) => {
              setIsLoading(true);
              setSelectedPeriod(e.target.value);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
          >
            <option value="">All Academic Periods</option>
            {academicPeriods.map((period) => (
              <option key={period} value={period}>
                {period}
              </option>
            ))}
          </select>
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={includeInactive}
            onChange={(e) => {
              setIsLoading(true);
              setIncludeInactive(e.target.checked);
            }}
            className="h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-700"
          />
          <span>Show inactive fees</span>
        </label>
      </div>

      {loadError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          <div className="flex items-center gap-2">
            <AlertCircle size={18} strokeWidth={1.75} aria-hidden="true" />
            <span>{loadError}</span>
          </div>
          <button
            type="button"
            onClick={() => void refresh()}
            className="inline-flex items-center gap-1.5 rounded-md border border-rose-300 bg-white px-3 py-1.5 text-xs font-medium text-rose-800 hover:bg-rose-100"
          >
            <RefreshCw size={13} strokeWidth={2} aria-hidden="true" />
            <span>Retry</span>
          </button>
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
        >
          <div className="flex items-center gap-2">
            <AlertCircle size={18} strokeWidth={1.75} aria-hidden="true" />
            <span>{actionError}</span>
          </div>
          <button
            type="button"
            aria-label="Dismiss error"
            onClick={() => setActionError(null)}
            className="rounded p-1 text-amber-800 hover:bg-amber-100"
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
              className="animate-pulse rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="h-5 w-32 rounded bg-slate-200" />
              <div className="mt-2 h-3.5 w-28 rounded bg-slate-100" />
              <div className="mt-5 h-7 w-24 rounded bg-slate-200" />
              <div className="mt-5 flex gap-2">
                <div className="h-8 w-20 rounded bg-slate-100" />
                <div className="h-8 w-24 rounded bg-slate-100" />
              </div>
            </div>
          ))}
        </div>
      )}

      {!isLoading && !loadError && fees.length === 0 && (
        <section className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-500">
            <Tags size={22} strokeWidth={1.5} aria-hidden="true" />
          </div>
          <h2 className="text-sm font-semibold text-slate-900">
            No fee categories configured — create your first fee
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Add distinct college fees so collectors can mark each category paid independently.
          </p>
          <button
            type="button"
            onClick={() => setModalState({ mode: "create", fee: null })}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-sm font-medium text-white hover:bg-slate-800"
          >
            <Plus size={16} strokeWidth={2} aria-hidden="true" />
            <span>Create Fee Category</span>
          </button>
        </section>
      )}

      {!isLoading && fees.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {fees.map((fee) => {
            const isToggling = togglingId === fee.id;
            return (
              <article
                key={fee.id}
                className={`flex flex-col justify-between rounded-xl border bg-white p-5 shadow-sm transition ${
                  fee.isActive ? "border-slate-200" : "border-slate-200 bg-slate-50/70 opacity-85"
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="text-base font-semibold text-slate-900 leading-snug">
                      {fee.name}
                    </h2>
                    <span
                      className={`inline-flex shrink-0 items-center rounded border px-2 py-0.5 text-[11px] font-medium ${
                        fee.isActive
                          ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                          : "border-slate-300 bg-slate-100 text-slate-600"
                      }`}
                    >
                      {fee.isActive ? "Active" : "Inactive"}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">{fee.academicPeriod}</p>

                  <p className="mt-4 font-mono text-2xl font-semibold tracking-tight text-slate-900">
                    {formatPhp(fee.amountCentavos)}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500">
                    Updated (PHT): {formatManilaDateTime(fee.updatedAtUtc)}
                  </p>
                </div>

                <div className="mt-5 flex items-center gap-2 border-t border-slate-100 pt-4">
                  <button
                    type="button"
                    onClick={() => setModalState({ mode: "edit", fee })}
                    disabled={isToggling}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-900 disabled:opacity-50"
                  >
                    <Pencil size={13} strokeWidth={2} aria-hidden="true" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleToggleActive(fee)}
                    disabled={isToggling}
                    className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:opacity-50 ${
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
          defaultAcademicPeriod={selectedPeriod || academicPeriods[0] || ""}
          onClose={() => setModalState(null)}
          onCreate={handleCreate}
          onUpdate={handleUpdate}
        />
      )}
    </div>
  );
}
