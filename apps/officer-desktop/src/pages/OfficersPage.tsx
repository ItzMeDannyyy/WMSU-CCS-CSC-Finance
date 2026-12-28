import {
  formatManilaDateTime,
  type CreateOfficerRequest,
  type FeeCategoryRecord,
  type OfficerRecord,
  type UpdateOfficerRequest,
} from "@csc/shared";
import {
  AlertCircle,
  Loader2,
  Pencil,
  RefreshCw,
  ShieldAlert,
  UserCheck,
  UserPlus,
  UserX,
  Users,
  X,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import {
  ApiClientError,
  createOfficerApi,
  listFeesApi,
  listOfficersApi,
  updateOfficerApi,
} from "../api/client";
import { OfficerFormModal } from "../components/OfficerFormModal";
import { useOfficerAuth } from "../hooks/useOfficerAuth";

type LoadResult =
  | { ok: true; officers: OfficerRecord[]; feeCategories: FeeCategoryRecord[] }
  | { ok: false; aborted: boolean; message: string };

async function fetchOfficers(signal?: AbortSignal): Promise<LoadResult> {
  try {
    const [officersRes, feesRes] = await Promise.all([
      listOfficersApi(signal),
      listFeesApi({ includeInactive: true }, signal),
    ]);
    return { ok: true, officers: officersRes.officers, feeCategories: feesRes.fees };
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      return { ok: false, aborted: true, message: "" };
    }
    const message =
      err instanceof ApiClientError
        ? err.message
        : "Cannot load officer directory. Check server connection and retry.";
    return { ok: false, aborted: false, message };
  }
}

function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter((p) => p.length > 0);
  const first = parts[0];
  const last = parts[parts.length - 1];
  if (!first) return "OF";
  if (parts.length === 1 || !last) return first.slice(0, 2).toUpperCase();
  return `${first.charAt(0)}${last.charAt(0)}`.toUpperCase();
}

export function OfficersPage() {
  const { officer: currentOfficer } = useOfficerAuth();
  const [officers, setOfficers] = useState<OfficerRecord[]>([]);
  const [feeCategories, setFeeCategories] = useState<FeeCategoryRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [modalState, setModalState] = useState<
    { mode: "create"; officer: null } | { mode: "edit"; officer: OfficerRecord } | null
  >(null);

  useEffect(() => {
    const controller = new AbortController();
    void fetchOfficers(controller.signal).then((result) => {
      if (controller.signal.aborted) return;
      if (result.ok) {
        setOfficers(result.officers);
        setFeeCategories(result.feeCategories);
        setLoadError(null);
      } else if (!result.aborted) {
        setLoadError(result.message);
      }
      setIsLoading(false);
    });
    return () => {
      controller.abort();
    };
  }, []);

  const refresh = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    const result = await fetchOfficers();
    if (result.ok) {
      setOfficers(result.officers);
      setFeeCategories(result.feeCategories);
    } else if (!result.aborted) {
      setLoadError(result.message);
    }
    setIsLoading(false);
  }, []);

  async function handleCreate(input: CreateOfficerRequest) {
    const res = await createOfficerApi(input);
    setOfficers((prev) => [...prev, res.officer]);
    setActionError(null);
  }

  async function handleUpdate(id: string, input: UpdateOfficerRequest) {
    const res = await updateOfficerApi(id, input);
    setOfficers((prev) => prev.map((item) => (item.id === id ? res.officer : item)));
    setActionError(null);
  }

  async function handleToggleActive(target: OfficerRecord) {
    if (togglingId) return;
    setActionError(null);
    setTogglingId(target.id);
    try {
      await handleUpdate(target.id, { isActive: !target.isActive });
    } catch (err) {
      setActionError(
        err instanceof ApiClientError
          ? err.message
          : "Unable to update officer status. Please retry."
      );
    } finally {
      setTogglingId(null);
    }
  }

  return (
    <div className="max-w-5xl space-y-6 animate-[fade-up_160ms_ease-out]">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-emerald-700">
            Access Control
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#101917]">
            Officer Management
          </h1>
          <p className="mt-1 text-sm text-[#5e6d69]">
            Manage Council Collector and Finance Admin accounts. Deactivating an officer or
            resetting a password immediately revokes active sessions.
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
          <button
            type="button"
            onClick={() => setModalState({ mode: "create", officer: null })}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-800 focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:ring-offset-1"
          >
            <UserPlus size={16} strokeWidth={2} aria-hidden="true" />
            <span>Add Officer</span>
          </button>
        </div>
      </header>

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
            <ShieldAlert size={18} strokeWidth={1.75} className="shrink-0" aria-hidden="true" />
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

      <section className="overflow-hidden rounded-2xl border border-[#e2e7e4] bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead className="border-b border-[#e2e7e4] bg-[#f6f7f6] text-[11px] font-semibold uppercase tracking-[0.1em] text-[#5e6d69]">
              <tr>
                <th className="px-5 py-3">Officer</th>
                <th className="px-5 py-3">Role</th>
                <th className="px-5 py-3">Assigned Fee</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Created (PHT)</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e2e7e4]">
              {isLoading &&
                Array.from({ length: 3 }).map((_, idx) => (
                  <tr key={idx} className="animate-pulse">
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div className="h-9 w-9 rounded-full bg-slate-200" />
                        <div>
                          <div className="h-4 w-36 rounded bg-slate-200" />
                          <div className="mt-1.5 h-3 w-24 rounded bg-slate-100" />
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <div className="h-5 w-28 rounded-md bg-slate-200" />
                    </td>
                    <td className="px-5 py-4">
                      <div className="h-5 w-32 rounded-md bg-slate-100" />
                    </td>
                    <td className="px-5 py-4">
                      <div className="h-5 w-16 rounded-full bg-slate-200" />
                    </td>
                    <td className="px-5 py-4">
                      <div className="h-4 w-32 rounded bg-slate-100" />
                    </td>
                    <td className="px-5 py-4 text-right">
                      <div className="ml-auto h-7 w-28 rounded-lg bg-slate-100" />
                    </td>
                  </tr>
                ))}

              {!isLoading &&
                officers.map((item) => {
                  const isSelf = item.id === currentOfficer?.id;
                  const isAdmin = item.role === "FINANCE_ADMIN";
                  const isToggling = togglingId === item.id;

                  return (
                    <tr key={item.id} className="transition hover:bg-[#f6f7f6]/70">
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border text-xs font-semibold ${
                              isAdmin
                                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                                : "border-[#e2e7e4] bg-[#f1f4f2] text-[#101917]"
                            }`}
                          >
                            {getInitials(item.fullName)}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-medium text-[#101917]">{item.fullName}</span>
                              {isSelf && (
                                <span className="rounded-md border border-[#e2e7e4] bg-[#f1f4f2] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#4a5854]">
                                  You
                                </span>
                              )}
                            </div>
                            <p className="mt-0.5 font-mono text-xs text-[#5e6d69]">
                              @{item.username}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${
                            isAdmin
                              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                              : "border-[#e2e7e4] bg-[#f1f4f2] text-[#4a5854]"
                          }`}
                        >
                          {isAdmin ? "Finance Admin" : "Council Collector"}
                        </span>
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap">
                        {isAdmin ? (
                          <span className="inline-flex items-center rounded-md border border-[#e2e7e4] bg-[#f6f7f6] px-2 py-0.5 text-xs font-medium text-[#5e6d69]">
                            All Fees
                          </span>
                        ) : item.assignedFeeCategoryName ? (
                          <span className="inline-flex items-center rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-800">
                            {item.assignedFeeCategoryName}
                            {item.assignedFeeAcademicPeriod
                              ? ` (${item.assignedFeeAcademicPeriod})`
                              : ""}
                          </span>
                        ) : (
                          <span className="inline-flex items-center rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800">
                            Unassigned
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                            item.isActive
                              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                              : "border-rose-200 bg-rose-50 text-rose-700"
                          }`}
                        >
                          <span
                            aria-hidden="true"
                            className={`h-1.5 w-1.5 rounded-full ${
                              item.isActive ? "bg-emerald-600" : "bg-rose-600"
                            }`}
                          />
                          <span>{item.isActive ? "Active" : "Deactivated"}</span>
                        </span>
                      </td>
                      <td className="px-5 py-4 font-mono text-xs text-[#5e6d69] whitespace-nowrap">
                        {formatManilaDateTime(item.createdAtUtc)}
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setModalState({ mode: "edit", officer: item })}
                            disabled={isToggling}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-[#4a5854] transition hover:bg-slate-50 hover:text-[#101917] focus:outline-none focus:ring-2 focus:ring-emerald-700 disabled:opacity-50"
                          >
                            <Pencil size={13} strokeWidth={2} aria-hidden="true" />
                            <span>Edit / Reset</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleToggleActive(item)}
                            disabled={isSelf || isToggling}
                            title={
                              isSelf
                                ? "You cannot deactivate your own account"
                                : item.isActive
                                  ? "Deactivate officer and revoke active sessions"
                                  : "Reactivate officer account"
                            }
                            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:opacity-50 ${
                              item.isActive
                                ? "border-rose-200 bg-white text-rose-700 hover:bg-rose-50 focus:ring-rose-700"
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
                            ) : item.isActive ? (
                              <UserX size={13} strokeWidth={2} aria-hidden="true" />
                            ) : (
                              <UserCheck size={13} strokeWidth={2} aria-hidden="true" />
                            )}
                            <span>{item.isActive ? "Deactivate" : "Reactivate"}</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>

        {!isLoading && !loadError && officers.length <= 1 && (
          <div className="flex flex-col items-center justify-center border-t border-[#e2e7e4] bg-[#f6f7f6]/60 px-6 py-10 text-center">
            <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-[#f1f4f2] text-[#5e6d69]">
              <Users size={22} strokeWidth={1.5} aria-hidden="true" />
            </div>
            <p className="text-sm font-semibold text-[#101917]">
              Only your admin account exists — add collectors
            </p>
            <p className="mt-1 text-xs text-[#5e6d69]">
              Create Council Collector accounts so officers can log in and record fee payments.
            </p>
            <button
              type="button"
              onClick={() => setModalState({ mode: "create", officer: null })}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:ring-offset-1"
            >
              <UserPlus size={14} strokeWidth={2} aria-hidden="true" />
              <span>Add First Collector</span>
            </button>
          </div>
        )}
      </section>

      {modalState && (
        <OfficerFormModal
          mode={modalState.mode}
          officer={modalState.officer}
          feeCategories={feeCategories}
          isSelf={modalState.officer?.id === currentOfficer?.id}
          onClose={() => setModalState(null)}
          onCreate={handleCreate}
          onUpdate={handleUpdate}
        />
      )}
    </div>
  );
}
