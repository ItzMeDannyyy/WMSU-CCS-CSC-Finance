import {
  formatManilaDateTime,
  type CreateOfficerRequest,
  type FeeCategoryRecord,
  type OfficerRecord,
  type UpdateOfficerFormInput,
  type VerifyAdminPasswordResponse,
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
import { PasswordConfirmModal } from "../components/PasswordConfirmModal";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useOfficerAuth } from "../hooks/useOfficerAuth";
import { toast } from "@/hooks/use-toast";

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

function splitManilaDateTime(isoUtc: string): { date: string; time: string | null } {
  const formatted = formatManilaDateTime(isoUtc);
  const parts = formatted.split(/\s*(?:,\s*|\s+at\s+)(?=\d{1,2}:\d{2})/);
  if (parts.length >= 2 && parts[0] && parts[1]) {
    return { date: parts[0], time: parts[1] };
  }
  return { date: formatted, time: null };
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
  const [modalExternalError, setModalExternalError] = useState<string | null>(null);
  const [passwordGate, setPasswordGate] = useState<
    | { reason: "edit-officer"; officer: OfficerRecord; pendingInput: UpdateOfficerFormInput }
    | { reason: "toggle-active"; officer: OfficerRecord }
    | null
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
    toast({
      variant: "success",
      title: "Officer account created",
      description: `${res.officer.fullName} (@${res.officer.username}).`,
    });
  }

  function handleRequestUpdateConfirm(
    target: OfficerRecord,
    pendingInput: UpdateOfficerFormInput
  ) {
    setModalExternalError(null);
    setPasswordGate({ reason: "edit-officer", officer: target, pendingInput });
  }

  function handleRequestToggleActive(target: OfficerRecord) {
    if (togglingId) return;
    setActionError(null);
    setPasswordGate({ reason: "toggle-active", officer: target });
  }

  async function handleUpdate(id: string, input: UpdateOfficerFormInput) {
    const target = officers.find((item) => item.id === id);
    if (target) {
      handleRequestUpdateConfirm(target, input);
    }
  }

  async function handlePasswordConfirmed(confirmation: VerifyAdminPasswordResponse) {
    const activeGate = passwordGate;
    if (!activeGate) return;

    if (activeGate.reason === "edit-officer") {
      try {
        const res = await updateOfficerApi(activeGate.officer.id, {
          ...activeGate.pendingInput,
          confirmationToken: confirmation.confirmationToken,
        });
        setOfficers((prev) =>
          prev.map((item) => (item.id === activeGate.officer.id ? res.officer : item))
        );
        setActionError(null);
        setModalExternalError(null);
        setPasswordGate(null);
        setModalState(null);
        toast({
          variant: "success",
          title: activeGate.pendingInput.password
            ? "Officer updated & password reset"
            : "Officer updated",
          description: `${res.officer.fullName} (@${res.officer.username}).`,
        });
      } catch (err) {
        if (err instanceof ApiClientError && err.code === "PASSWORD_CONFIRMATION_REQUIRED") {
          throw err;
        }
        setPasswordGate(null);
        setModalExternalError(
          err instanceof ApiClientError
            ? err.message
            : "Unable to update officer account. Please retry."
        );
      }
      return;
    }

    const target = activeGate.officer;
    setTogglingId(target.id);
    try {
      const res = await updateOfficerApi(target.id, {
        isActive: !target.isActive,
        confirmationToken: confirmation.confirmationToken,
      });
      setOfficers((prev) => prev.map((item) => (item.id === target.id ? res.officer : item)));
      setActionError(null);
      setPasswordGate(null);
      toast({
        variant: "success",
        title: res.officer.isActive ? "Officer reactivated" : "Officer deactivated",
        description: res.officer.isActive
          ? `${res.officer.fullName} (@${res.officer.username}) can now sign in.`
          : `${res.officer.fullName} (@${res.officer.username}) deactivated and sessions revoked.`,
      });
    } catch (err) {
      if (err instanceof ApiClientError && err.code === "PASSWORD_CONFIRMATION_REQUIRED") {
        throw err;
      }
      setPasswordGate(null);
      setActionError(
        err instanceof ApiClientError
          ? err.message
          : "Unable to update officer status. Please retry."
      );
    } finally {
      setTogglingId(null);
    }
  }

  const activeCount = officers.filter((item) => item.isActive).length;
  const deactivatedCount = officers.length - activeCount;

  return (
    <div className="max-w-6xl space-y-6 animate-[fade-up_160ms_ease-out]">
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
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e2e7e4] px-5 py-3.5">
          <h2 className="text-sm font-semibold tracking-tight text-[#101917]">
            Officer Directory
          </h2>
          {!isLoading && !loadError && (
            <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
              <span className="rounded-full border border-[#e2e7e4] bg-[#f1f4f2] px-2.5 py-0.5 font-medium text-[#4a5854]">
                {officers.length} total
              </span>
              <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 font-medium text-emerald-800">
                {activeCount} active
              </span>
              {deactivatedCount > 0 && (
                <span className="rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 font-medium text-rose-700">
                  {deactivatedCount} deactivated
                </span>
              )}
            </div>
          )}
        </div>

        {/* Desktop & Tablet Table */}
        <div className="hidden md:block">
          <Table>
            <TableHeader className="bg-[#f6f7f6]">
              <TableRow className="border-b border-[#e2e7e4] hover:bg-[#f6f7f6]">
                <TableHead className="h-10 pl-5 pr-3 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#5e6d69]">
                  Officer
                </TableHead>
                <TableHead className="h-10 px-3 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#5e6d69]">
                  Role
                </TableHead>
                <TableHead className="h-10 px-3 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#5e6d69]">
                  Assigned Fee
                </TableHead>
                <TableHead className="h-10 px-3 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#5e6d69]">
                  Status
                </TableHead>
                <TableHead className="hidden xl:table-cell h-10 px-3 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#5e6d69]">
                  Created (PHT)
                </TableHead>
                <TableHead className="h-10 pl-3 pr-5 text-right text-[11px] font-semibold uppercase tracking-[0.1em] text-[#5e6d69]">
                  Actions
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading &&
                Array.from({ length: 4 }).map((_, idx) => (
                  <TableRow
                    key={idx}
                    className="animate-pulse border-[#e2e7e4] hover:bg-white"
                  >
                    <TableCell className="pl-5 pr-3 py-3.5">
                      <div className="flex items-center gap-3">
                        <div className="h-9 w-9 shrink-0 rounded-full bg-slate-200" />
                        <div>
                          <div className="h-4 w-36 rounded bg-slate-200" />
                          <div className="mt-1.5 h-3 w-24 rounded bg-slate-100" />
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="px-3 py-3.5">
                      <div className="h-5 w-28 rounded-md bg-slate-200" />
                    </TableCell>
                    <TableCell className="px-3 py-3.5">
                      <div className="space-y-1.5">
                        <div className="h-3.5 w-32 rounded bg-slate-200" />
                        <div className="h-3 w-16 rounded bg-slate-100" />
                      </div>
                    </TableCell>
                    <TableCell className="px-3 py-3.5">
                      <div className="h-5 w-16 rounded-full bg-slate-200" />
                    </TableCell>
                    <TableCell className="hidden xl:table-cell px-3 py-3.5">
                      <div className="space-y-1.5">
                        <div className="h-3.5 w-24 rounded bg-slate-100" />
                        <div className="h-3 w-20 rounded bg-slate-100" />
                      </div>
                    </TableCell>
                    <TableCell className="pl-3 pr-5 py-3.5 text-right">
                      <div className="ml-auto flex items-center justify-end gap-1.5">
                        <div className="h-7 w-16 rounded-lg bg-slate-100" />
                        <div className="h-7 w-24 rounded-lg bg-slate-100" />
                      </div>
                    </TableCell>
                  </TableRow>
                ))}

              {!isLoading &&
                officers.map((item) => {
                  const isSelf = item.id === currentOfficer?.id;
                  const isAdmin = item.role === "FINANCE_ADMIN";
                  const isToggling = togglingId === item.id;
                  const created = splitManilaDateTime(item.createdAtUtc);

                  return (
                    <TableRow
                      key={item.id}
                      className={`border-[#e2e7e4] transition-colors ${
                        item.isActive
                          ? "hover:bg-[#f6f7f6]/70"
                          : "bg-[#f6f7f6]/55 hover:bg-[#f6f7f6]"
                      }`}
                    >
                      <TableCell className="pl-5 pr-3 py-3.5 whitespace-normal">
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border text-xs font-semibold ${
                              !item.isActive
                                ? "border-slate-300 bg-slate-100 text-slate-500"
                                : isAdmin
                                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                                  : "border-[#e2e7e4] bg-[#f1f4f2] text-[#101917]"
                            }`}
                          >
                            {getInitials(item.fullName)}
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={`font-medium leading-snug break-words ${
                                  item.isActive ? "text-[#101917]" : "text-[#4a5854]"
                                }`}
                              >
                                {item.fullName}
                              </span>
                              {isSelf && (
                                <span className="shrink-0 rounded border border-[#e2e7e4] bg-[#f1f4f2] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#4a5854]">
                                  You
                                </span>
                              )}
                            </div>
                            <p className="mt-0.5 truncate font-mono text-xs text-[#5e6d69]">
                              @{item.username}
                              {item.studentId ? (
                                <>
                                  <span className="mx-1 text-slate-300" aria-hidden="true">
                                    ·
                                  </span>
                                  <span>{item.studentId}</span>
                                </>
                              ) : null}
                            </p>
                            {item.schoolEmail && (
                              <p className="truncate text-[11px] text-[#5e6d69]">
                                {item.schoolEmail}
                              </p>
                            )}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="px-3 py-3.5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${
                            isAdmin
                              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                              : "border-[#e2e7e4] bg-[#f1f4f2] text-[#4a5854]"
                          }`}
                        >
                          {isAdmin ? "Finance Admin" : "Council Collector"}
                        </span>
                      </TableCell>
                      <TableCell className="px-3 py-3.5 whitespace-normal">
                        {isAdmin ? (
                          <span className="text-xs font-medium text-[#5e6d69]">All Fees</span>
                        ) : item.assignedFeeCategoryName ? (
                          <div className="leading-snug">
                            <p className="text-xs font-semibold text-[#101917]">
                              {item.assignedFeeCategoryName}
                            </p>
                            {item.assignedFeeAcademicPeriod && (
                              <p className="text-[11px] text-[#5e6d69]">
                                {item.assignedFeeAcademicPeriod}
                              </p>
                            )}
                          </div>
                        ) : (
                          <span className="inline-flex items-center rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800">
                            Unassigned
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="px-3 py-3.5 whitespace-nowrap">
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
                      </TableCell>
                      <TableCell className="hidden xl:table-cell px-3 py-3.5 whitespace-nowrap font-mono">
                        <div className="leading-snug">
                          <p className="text-xs text-[#4a5854]">{created.date}</p>
                          {created.time && (
                            <p className="text-[11px] text-[#5e6d69]">{created.time}</p>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="pl-3 pr-5 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setModalState({ mode: "edit", officer: item })}
                            disabled={isToggling}
                            title="Edit officer or reset password"
                            aria-label={`Edit or reset ${item.fullName}`}
                            className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-[#4a5854] transition hover:bg-slate-50 hover:text-[#101917] focus:outline-none focus:ring-2 focus:ring-emerald-700 disabled:opacity-50"
                          >
                            <Pencil size={13} strokeWidth={2} aria-hidden="true" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRequestToggleActive(item)}
                            disabled={isSelf || isToggling}
                            title={
                              isSelf
                                ? "You cannot deactivate your own account"
                                : item.isActive
                                  ? "Deactivate officer and revoke active sessions"
                                  : "Reactivate officer account"
                            }
                            className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-xs font-medium transition focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:opacity-50 ${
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
                      </TableCell>
                    </TableRow>
                  );
                })}
            </TableBody>
          </Table>
        </div>

        {/* Mobile Card List */}
        <div className="divide-y divide-[#e2e7e4] md:hidden">
          {isLoading &&
            Array.from({ length: 3 }).map((_, idx) => (
              <div key={idx} className="animate-pulse p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="h-9 w-9 shrink-0 rounded-full bg-slate-200" />
                    <div className="space-y-1.5">
                      <div className="h-4 w-32 rounded bg-slate-200" />
                      <div className="h-3 w-20 rounded bg-slate-100" />
                    </div>
                  </div>
                  <div className="h-5 w-16 rounded-full bg-slate-200" />
                </div>
                <div className="h-16 w-full rounded-xl bg-slate-100" />
                <div className="flex gap-2">
                  <div className="h-8 flex-1 rounded-lg bg-slate-100" />
                  <div className="h-8 flex-1 rounded-lg bg-slate-100" />
                </div>
              </div>
            ))}

          {!isLoading &&
            officers.map((item) => {
              const isSelf = item.id === currentOfficer?.id;
              const isAdmin = item.role === "FINANCE_ADMIN";
              const isToggling = togglingId === item.id;

              return (
                <article
                  key={item.id}
                  className={`p-4 space-y-3 ${item.isActive ? "bg-white" : "bg-[#f6f7f6]/55"}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border text-xs font-semibold ${
                          !item.isActive
                            ? "border-slate-300 bg-slate-100 text-slate-500"
                            : isAdmin
                              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                              : "border-[#e2e7e4] bg-[#f1f4f2] text-[#101917]"
                        }`}
                      >
                        {getInitials(item.fullName)}
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`text-sm font-medium leading-snug break-words ${
                              item.isActive ? "text-[#101917]" : "text-[#4a5854]"
                            }`}
                          >
                            {item.fullName}
                          </span>
                          {isSelf && (
                            <span className="shrink-0 rounded border border-[#e2e7e4] bg-[#f1f4f2] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#4a5854]">
                              You
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 truncate font-mono text-xs text-[#5e6d69]">
                          @{item.username}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${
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
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 rounded-xl border border-[#e2e7e4] bg-[#f6f7f6] px-3 py-2.5 text-xs">
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-[#5e6d69]">
                        Student ID
                      </p>
                      <p className="mt-0.5 font-mono text-[11px] text-[#101917]">
                        {item.studentId ?? "—"}
                      </p>
                    </div>
                    <div className="min-w-0">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-[#5e6d69]">
                        School Email
                      </p>
                      <p className="mt-0.5 truncate text-[11px] text-[#4a5854]">
                        {item.schoolEmail ?? "—"}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-[#5e6d69]">
                        Role
                      </p>
                      <p className="mt-0.5 font-medium text-[#101917]">
                        {isAdmin ? "Finance Admin" : "Council Collector"}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-[#5e6d69]">
                        Assigned Fee
                      </p>
                      {isAdmin ? (
                        <p className="mt-0.5 font-medium text-[#5e6d69]">All Fees</p>
                      ) : item.assignedFeeCategoryName ? (
                        <p className="mt-0.5 font-medium text-[#101917]">
                          {item.assignedFeeCategoryName}
                          {item.assignedFeeAcademicPeriod
                            ? ` (${item.assignedFeeAcademicPeriod})`
                            : ""}
                        </p>
                      ) : (
                        <span className="mt-0.5 inline-flex items-center rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[11px] font-medium text-amber-800">
                          Unassigned
                        </span>
                      )}
                    </div>
                    <div className="col-span-2 border-t border-[#e2e7e4] pt-2">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-[#5e6d69]">
                        Created (PHT)
                      </p>
                      <p className="mt-0.5 font-mono text-[11px] text-[#4a5854]">
                        {formatManilaDateTime(item.createdAtUtc)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setModalState({ mode: "edit", officer: item })}
                      disabled={isToggling}
                      className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-[#4a5854] transition hover:bg-slate-50 hover:text-[#101917] focus:outline-none focus:ring-2 focus:ring-emerald-700 disabled:opacity-50"
                    >
                      <Pencil size={13} strokeWidth={2} aria-hidden="true" />
                      <span>Edit / Reset</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRequestToggleActive(item)}
                      disabled={isSelf || isToggling}
                      title={
                        isSelf
                          ? "You cannot deactivate your own account"
                          : item.isActive
                            ? "Deactivate officer and revoke active sessions"
                            : "Reactivate officer account"
                      }
                      className={`inline-flex flex-1 items-center justify-center gap-1 rounded-lg border px-2.5 py-2 text-xs font-medium transition focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:opacity-50 ${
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
                </article>
              );
            })}
        </div>

        {!isLoading && !loadError && officers.length <= 1 && (
          <div className="flex flex-col items-center justify-center border-t border-[#e2e7e4] bg-[#f6f7f6]/60 px-6 py-10 text-center">
            <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-[#f1f4f2] text-[#5e6d69]">
              <Users size={22} strokeWidth={1.5} aria-hidden="true" />
            </div>
            <p className="text-sm font-semibold text-[#101917]">
              {officers.length === 0
                ? "No officer accounts found"
                : "Only your admin account exists — add collectors"}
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
          externalError={modalExternalError}
          onClearExternalError={() => setModalExternalError(null)}
          onRequestUpdateConfirm={
            modalState.mode === "edit" ? handleRequestUpdateConfirm : undefined
          }
          onClose={() => {
            setModalState(null);
            setModalExternalError(null);
            setPasswordGate((prev) => (prev?.reason === "edit-officer" ? null : prev));
          }}
          onCreate={handleCreate}
          onUpdate={handleUpdate}
        />
      )}

      {passwordGate && (
        <PasswordConfirmModal
          officerUsername={currentOfficer?.username}
          description={
            passwordGate.reason === "edit-officer"
              ? `Enter your Finance Head password to save changes to ${passwordGate.officer.fullName} (@${passwordGate.officer.username}).`
              : passwordGate.officer.isActive
                ? `Enter your Finance Head password to deactivate ${passwordGate.officer.fullName} (@${passwordGate.officer.username}) and revoke active sessions.`
                : `Enter your Finance Head password to reactivate ${passwordGate.officer.fullName} (@${passwordGate.officer.username}).`
          }
          confirmLabel={
            passwordGate.reason === "edit-officer"
              ? "Verify & Save Changes"
              : passwordGate.officer.isActive
                ? "Verify & Deactivate"
                : "Verify & Reactivate"
          }
          tone={
            passwordGate.reason === "toggle-active" && passwordGate.officer.isActive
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
