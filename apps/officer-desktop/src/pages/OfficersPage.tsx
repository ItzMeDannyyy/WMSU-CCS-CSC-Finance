import {
  formatManilaDateTime,
  type CreateOfficerRequest,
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
  listOfficersApi,
  updateOfficerApi,
} from "../api/client";
import { OfficerFormModal } from "../components/OfficerFormModal";
import { useOfficerAuth } from "../hooks/useOfficerAuth";

type LoadResult =
  | { ok: true; officers: OfficerRecord[] }
  | { ok: false; aborted: boolean; message: string };

async function fetchOfficers(signal?: AbortSignal): Promise<LoadResult> {
  try {
    const response = await listOfficersApi(signal);
    return { ok: true, officers: response.officers };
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

export function OfficersPage() {
  const { officer: currentOfficer } = useOfficerAuth();
  const [officers, setOfficers] = useState<OfficerRecord[]>([]);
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
    <div className="max-w-5xl space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Officer Management
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Manage Council Collector and Finance Admin accounts. Deactivating an officer or
            resetting a password immediately revokes active sessions.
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
            onClick={() => setModalState({ mode: "create", officer: null })}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-sm font-medium text-white hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:ring-offset-1"
          >
            <UserPlus size={16} strokeWidth={2} aria-hidden="true" />
            <span>Add Officer</span>
          </button>
        </div>
      </header>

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
            <ShieldAlert size={18} strokeWidth={1.75} aria-hidden="true" />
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

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3">Officer</th>
                <th className="px-5 py-3">Role</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Created (PHT)</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {isLoading &&
                Array.from({ length: 3 }).map((_, idx) => (
                  <tr key={idx} className="animate-pulse">
                    <td className="px-5 py-4">
                      <div className="h-4 w-36 rounded bg-slate-200" />
                      <div className="mt-1.5 h-3 w-24 rounded bg-slate-100" />
                    </td>
                    <td className="px-5 py-4">
                      <div className="h-5 w-28 rounded bg-slate-200" />
                    </td>
                    <td className="px-5 py-4">
                      <div className="h-5 w-16 rounded bg-slate-200" />
                    </td>
                    <td className="px-5 py-4">
                      <div className="h-4 w-32 rounded bg-slate-100" />
                    </td>
                    <td className="px-5 py-4 text-right">
                      <div className="ml-auto h-7 w-28 rounded bg-slate-100" />
                    </td>
                  </tr>
                ))}

              {!isLoading &&
                officers.map((item) => {
                  const isSelf = item.id === currentOfficer?.id;
                  const isAdmin = item.role === "FINANCE_ADMIN";
                  const isToggling = togglingId === item.id;

                  return (
                    <tr key={item.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-slate-900">{item.fullName}</span>
                          {isSelf && (
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600">
                              You
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 font-mono text-xs text-slate-500">
                          @{item.username}
                        </p>
                      </td>
                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex items-center rounded border px-2 py-0.5 text-xs font-medium ${
                            isAdmin
                              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                              : "border-slate-200 bg-slate-100 text-slate-700"
                          }`}
                        >
                          {isAdmin ? "Finance Admin" : "Council Collector"}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex items-center rounded border px-2 py-0.5 text-xs font-medium ${
                            item.isActive
                              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                              : "border-rose-200 bg-rose-50 text-rose-700"
                          }`}
                        >
                          {item.isActive ? "Active" : "Deactivated"}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-xs text-slate-600 whitespace-nowrap">
                        {formatManilaDateTime(item.createdAtUtc)}
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setModalState({ mode: "edit", officer: item })}
                            disabled={isToggling}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-900 disabled:opacity-50"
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
                            className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-xs font-medium focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:opacity-50 ${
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
          <div className="flex flex-col items-center justify-center border-t border-slate-200 bg-slate-50/50 px-6 py-8 text-center">
            <div className="mb-2.5 flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-500">
              <Users size={20} strokeWidth={1.5} aria-hidden="true" />
            </div>
            <p className="text-sm font-medium text-slate-900">
              Only your admin account exists — add collectors
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Create Council Collector accounts so officers can log in and record fee payments.
            </p>
            <button
              type="button"
              onClick={() => setModalState({ mode: "create", officer: null })}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800"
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
          isSelf={modalState.officer?.id === currentOfficer?.id}
          onClose={() => setModalState(null)}
          onCreate={handleCreate}
          onUpdate={handleUpdate}
        />
      )}
    </div>
  );
}
