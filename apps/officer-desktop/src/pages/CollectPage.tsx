import {
  ACADEMIC_PERIODS,
  formatPhp,
  isAcademicPeriod,
  type AcademicPeriod,
  type CreatePaymentsResponse,
  type FeeCategoryRecord,
  type StudentFeeStatusItem,
  type StudentWithFees,
  type VerifyAdminPasswordResponse,
} from "@csc/shared";
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Printer,
  RefreshCw,
  ShieldCheck,
  X,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ApiClientError,
  listFeesApi,
  listStudentsApi,
  recordPaymentsApi,
  voidPaymentApi,
} from "@/api/client";
import { PasswordConfirmModal } from "@/components/PasswordConfirmModal";
import { PaymentConfirmDialog } from "@/components/PaymentConfirmDialog";
import { StudentSearchBar } from "@/components/StudentSearchBar";
import { VoidPaymentModal } from "@/components/VoidPaymentModal";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useOfficerAuth } from "@/hooks/useOfficerAuth";
import { toast } from "@/hooks/use-toast";

const PAGE_SIZE = 50;
const ALL_FILTER_VALUE = "__all__";

type LoadResult =
  | { ok: true; students: StudentWithFees[]; total: number }
  | { ok: false; aborted: boolean; message: string };

async function fetchCollectionList(
  q: string,
  academicPeriod: string,
  offset: number,
  signal?: AbortSignal
): Promise<LoadResult> {
  try {
    const response = await listStudentsApi(
      {
        q: q.trim() || undefined,
        academicPeriod: academicPeriod || undefined,
        limit: PAGE_SIZE,
        offset,
      },
      signal
    );
    return { ok: true, students: response.students, total: response.total };
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      return { ok: false, aborted: true, message: "" };
    }
    const message =
      err instanceof ApiClientError
        ? err.message
        : "Cannot reach finance server to load students — retry.";
    return { ok: false, aborted: false, message };
  }
}

export function CollectPage() {
  const { officer } = useOfficerAuth();
  const isAdmin = officer?.role === "FINANCE_ADMIN";
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const [searchText, setSearchText] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [academicPeriods, setAcademicPeriods] = useState<AcademicPeriod[]>([
    ...ACADEMIC_PERIODS,
  ]);
  const [selectedPeriod, setSelectedPeriod] = useState<AcademicPeriod | "">("");
  const [feeOptions, setFeeOptions] = useState<FeeCategoryRecord[]>([]);
  const [selectedFeeId, setSelectedFeeId] = useState("");
  const [offset, setOffset] = useState(0);

  const [students, setStudents] = useState<StudentWithFees[]>([]);
  const [total, setTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeStudentId, setActiveStudentId] = useState<string | null>(null);
  const [lastReceiptNotice, setLastReceiptNotice] = useState<{
    studentId: string;
    studentName: string;
    receipt: CreatePaymentsResponse;
  } | null>(null);
  const [voidTarget, setVoidTarget] = useState<{
    student: StudentWithFees;
    fee: StudentFeeStatusItem;
  } | null>(null);
  const [voidPasswordGate, setVoidPasswordGate] = useState<{
    paymentId: string;
    reason: string;
  } | null>(null);
  const [voidExternalError, setVoidExternalError] = useState<string | null>(null);

  const activeScopeFeeId = isAdmin
    ? selectedFeeId || null
    : (officer?.assignedFeeCategoryId ?? null);

  const activeScopeFeeName = isAdmin
    ? (feeOptions.find((fee) => fee.id === selectedFeeId)?.name ?? null)
    : (officer?.assignedFeeCategoryName ?? null);

  const activeStudent = activeStudentId
    ? (students.find((item) => item.id === activeStudentId) ?? null)
    : null;

  const activeFeeOptions = feeOptions.filter((fee) => fee.isActive);

  useEffect(() => {
    function handleSlashShortcut(event: KeyboardEvent) {
      if (event.key !== "/" || event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName;
      if (
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        tag === "SELECT" ||
        target?.getAttribute("role") === "combobox" ||
        Boolean(target?.closest('[data-slot="select-content"]')) ||
        target?.isContentEditable
      ) {
        return;
      }
      event.preventDefault();
      searchInputRef.current?.focus();
    }
    window.addEventListener("keydown", handleSlashShortcut);
    return () => {
      window.removeEventListener("keydown", handleSlashShortcut);
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void listFeesApi({ includeInactive: true }, controller.signal)
      .then((res) => {
        if (!controller.signal.aborted) {
          setAcademicPeriods(res.academicPeriods);
          setFeeOptions(res.fees);
        }
      })
      .catch(() => {
        // Non-fatal: student list still works without fee/period filter options
      });
    return () => {
      controller.abort();
    };
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(searchText);
    }, 200);
    return () => {
      window.clearTimeout(timer);
    };
  }, [searchText]);

  useEffect(() => {
    const controller = new AbortController();
    void fetchCollectionList(debouncedQuery, selectedPeriod, offset, controller.signal).then(
      (result) => {
        if (controller.signal.aborted) return;
        if (result.ok) {
          setStudents(result.students);
          setTotal(result.total);
          setLoadError(null);
        } else if (!result.aborted) {
          setLoadError(result.message);
        }
        setIsLoading(false);
      }
    );
    return () => {
      controller.abort();
    };
  }, [debouncedQuery, selectedPeriod, offset]);

  const refresh = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    const result = await fetchCollectionList(debouncedQuery, selectedPeriod, offset);
    if (result.ok) {
      setStudents(result.students);
      setTotal(result.total);
    } else if (!result.aborted) {
      setLoadError(result.message);
    }
    setIsLoading(false);
  }, [debouncedQuery, selectedPeriod, offset]);

  async function handleConfirmPayment(
    studentId: string,
    feeCategoryIds: string[]
  ): Promise<CreatePaymentsResponse> {
    const res = await recordPaymentsApi({ studentId, feeCategoryIds });
    await refresh();
    return res;
  }

  function handleRequestVoidConfirm(paymentId: string, reason: string) {
    setVoidExternalError(null);
    setVoidPasswordGate({ paymentId, reason });
  }

  async function handleVoidPasswordConfirmed(confirmation: VerifyAdminPasswordResponse) {
    if (!voidPasswordGate) return;
    const target = voidTarget;
    try {
      await voidPaymentApi(voidPasswordGate.paymentId, {
        reason: voidPasswordGate.reason,
        confirmationToken: confirmation.confirmationToken,
      });
      setLastReceiptNotice(null);
      setVoidPasswordGate(null);
      setVoidTarget(null);
      setVoidExternalError(null);
      await refresh();
      toast({
        title: "Payment voided",
        description: target
          ? `${target.fee.name} for ${target.student.fullName} reverted to UNPAID.`
          : "Payment record voided and reverted to UNPAID.",
      });
    } catch (err) {
      if (err instanceof ApiClientError && err.code === "PASSWORD_CONFIRMATION_REQUIRED") {
        throw err;
      }
      setVoidPasswordGate(null);
      setVoidExternalError(
        err instanceof ApiClientError
          ? err.message
          : "Unable to void payment. Check connection and retry."
      );
    }
  }

  const pageStart = total === 0 ? 0 : offset + 1;
  const pageEnd = Math.min(offset + students.length, total);
  const canPrev = offset > 0;
  const canNext = offset + PAGE_SIZE < total;
  const statusColumnHeader = activeScopeFeeName
    ? `Payment Status (${activeScopeFeeName})`
    : "Payment Status";

  return (
    <div className="max-w-6xl space-y-5 animate-[fade-up_160ms_ease-out]">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-emerald-700">
            Collection Operations
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#101917]">
            Collection Workspace
          </h1>
          <p className="mt-1 text-sm text-[#5e6d69]">
            Click any student row to confirm and mark payment as paid. Press{" "}
            <kbd className="rounded border border-slate-300 bg-white px-1.5 py-0.5 font-mono text-[11px] font-medium text-slate-700">
              /
            </kbd>{" "}
            to search.
          </p>
        </div>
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
      </header>

      {!isAdmin &&
        (officer?.assignedFeeCategoryId && officer.assignedFeeCategoryName ? (
          <div className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
            <ShieldCheck
              size={17}
              strokeWidth={2}
              className="shrink-0 text-emerald-700"
              aria-hidden="true"
            />
            <span>
              Assigned Fee:{" "}
              <span className="font-semibold">
                {officer.assignedFeeCategoryName}
                {officer.assignedFeeAcademicPeriod
                  ? ` (${officer.assignedFeeAcademicPeriod})`
                  : ""}
              </span>{" "}
              — You can only collect payments for this fee category.
            </span>
          </div>
        ) : (
          <div
            role="alert"
            className="flex items-center gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
          >
            <AlertCircle
              size={17}
              strokeWidth={2}
              className="shrink-0 text-amber-700"
              aria-hidden="true"
            />
            <span>
              Your Council Collector account has no assigned fee category yet. Contact a
              Finance Admin to assign one before collecting payments.
            </span>
          </div>
        ))}

      {lastReceiptNotice && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-950"
        >
          <div className="flex items-center gap-2 min-w-0">
            <CheckCircle2
              size={16}
              strokeWidth={2}
              className="shrink-0 text-emerald-700"
              aria-hidden="true"
            />
            <span className="truncate sm:whitespace-normal">
              Marked <span className="font-semibold">{lastReceiptNotice.studentName}</span> as
              paid —{" "}
              <span className="font-mono font-semibold">
                {formatPhp(lastReceiptNotice.receipt.totalCentavos)}
              </span>{" "}
              (
              <span className="font-mono text-xs">
                {lastReceiptNotice.receipt.payments.map((p) => p.controlNumber).join(", ")}
              </span>
              )
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Link
              to={`/slips/student/${encodeURIComponent(lastReceiptNotice.studentId)}`}
              className="inline-flex items-center gap-1 rounded-md border border-emerald-300 bg-white px-2.5 py-1 text-xs font-semibold text-emerald-800 hover:bg-emerald-100/60 focus:outline-none focus:ring-2 focus:ring-emerald-700"
            >
              <Printer size={12} strokeWidth={2} aria-hidden="true" />
              <span>Open Slip</span>
            </Link>
            <button
              type="button"
              aria-label="Dismiss payment confirmation"
              onClick={() => setLastReceiptNotice(null)}
              className="rounded p-1 text-emerald-800 hover:bg-emerald-100 focus:outline-none focus:ring-2 focus:ring-emerald-700"
            >
              <X size={14} strokeWidth={2} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-[#e2e7e4] bg-white p-3.5 sm:p-4 shadow-xs">
        <StudentSearchBar
          inputId="collect-search-input"
          inputRef={searchInputRef}
          shortcutHint="/"
          value={searchText}
          onChange={(next) => {
            setIsLoading(true);
            setOffset(0);
            setSearchText(next);
          }}
        />
        {isAdmin && (
          <Select
            value={selectedFeeId || ALL_FILTER_VALUE}
            onValueChange={(value) =>
              setSelectedFeeId(value === ALL_FILTER_VALUE ? "" : value)
            }
          >
            <SelectTrigger
              aria-label="Filter payment status by fee category"
              className="w-full sm:w-[220px] bg-white"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_FILTER_VALUE}>All Fee Categories</SelectItem>
              {activeFeeOptions.map((fee) => (
                <SelectItem key={fee.id} value={fee.id}>
                  {fee.name} ({fee.academicPeriod})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        <Select
          value={selectedPeriod || ALL_FILTER_VALUE}
          onValueChange={(value) => {
            const next = value === ALL_FILTER_VALUE ? "" : value;
            setIsLoading(true);
            setOffset(0);
            setSelectedPeriod(next === "" ? "" : isAcademicPeriod(next) ? next : "");
          }}
        >
          <SelectTrigger
            aria-label="Filter by academic period"
            className="w-full sm:w-[195px] bg-white"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL_FILTER_VALUE}>All Academic Periods</SelectItem>
            {academicPeriods.map((period) => (
              <SelectItem key={period} value={period}>
                {period}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {!isLoading && !loadError && (
          <span className="inline-flex shrink-0 items-center rounded-full border border-[#e2e7e4] bg-[#f1f4f2] px-3 py-1 font-mono text-xs font-medium text-[#4a5854]">
            {pageStart}–{pageEnd} / {total}
          </span>
        )}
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

      {!isLoading && !loadError && students.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#f1f4f2] text-[#5e6d69]">
            <CreditCard size={24} strokeWidth={1.5} aria-hidden="true" />
          </div>
          <h2 className="text-sm font-semibold text-[#101917]">
            {debouncedQuery.trim().length > 0
              ? "No matching students found"
              : "No students imported yet"}
          </h2>
          <p className="mx-auto mt-1 max-w-md text-xs text-[#5e6d69]">
            {debouncedQuery.trim().length > 0
              ? "Check the student name, student ID, or school email and try again."
              : "Ask a Finance Admin to import the college CSV roster under Student Roster."}
          </p>
          {debouncedQuery.trim().length > 0 && (
            <button
              type="button"
              onClick={() => {
                setIsLoading(true);
                setOffset(0);
                setSearchText("");
              }}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-[#4a5854] hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-emerald-700"
            >
              Clear Search
            </button>
          )}
        </section>
      ) : (
        <section className="overflow-hidden rounded-2xl border border-[#e2e7e4] bg-white shadow-xs">
          <Table>
            <TableHeader className="bg-[#f6f7f6]">
              <TableRow className="border-b border-[#e2e7e4] hover:bg-[#f6f7f6]">
                <TableHead className="px-5 py-3 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#5e6d69]">
                  Full Name
                </TableHead>
                <TableHead className="px-4 py-3 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#5e6d69]">
                  Student ID
                </TableHead>
                <TableHead className="px-4 py-3 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#5e6d69]">
                  Email
                </TableHead>
                <TableHead className="px-4 py-3 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#5e6d69]">
                  {statusColumnHeader}
                </TableHead>
                <TableHead className="px-5 py-3 text-right text-[11px] font-semibold uppercase tracking-[0.1em] text-[#5e6d69]">
                  Slip
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading &&
                Array.from({ length: 6 }).map((_, idx) => (
                  <TableRow key={idx} className="animate-pulse border-[#e2e7e4] hover:bg-white">
                    <TableCell className="px-5 py-3.5">
                      <div className="h-4 w-48 rounded bg-slate-200" />
                    </TableCell>
                    <TableCell className="px-4 py-3.5">
                      <div className="h-4 w-24 rounded bg-slate-100" />
                    </TableCell>
                    <TableCell className="px-4 py-3.5">
                      <div className="h-4 w-44 rounded bg-slate-100" />
                    </TableCell>
                    <TableCell className="px-4 py-3.5">
                      <div className="h-5 w-28 rounded-full bg-slate-200" />
                    </TableCell>
                    <TableCell className="px-5 py-3.5 text-right">
                      <div className="ml-auto h-7 w-16 rounded-md bg-slate-100" />
                    </TableCell>
                  </TableRow>
                ))}

              {!isLoading &&
                students.map((student) => {
                  const scopedFee = activeScopeFeeId
                    ? (student.fees.find((f) => f.feeCategoryId === activeScopeFeeId) ?? null)
                    : null;
                  const hasPaidFees = student.fees.some((f) => f.status === "PAID");

                  return (
                    <TableRow
                      key={student.id}
                      tabIndex={0}
                      role="button"
                      aria-label={`Manage payment for ${student.fullName} (${student.studentId})`}
                      onClick={() => setActiveStudentId(student.id)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          setActiveStudentId(student.id);
                        }
                      }}
                      className="cursor-pointer border-[#e2e7e4] transition-colors hover:bg-emerald-50/40 focus:bg-emerald-50/50 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-emerald-700/40"
                    >
                      <TableCell className="px-5 py-3.5 font-medium text-[#101917]">
                        {student.fullName}
                      </TableCell>
                      <TableCell className="px-4 py-3.5 font-mono text-xs text-[#4a5854]">
                        {student.studentId}
                      </TableCell>
                      <TableCell className="px-4 py-3.5 text-xs text-[#5e6d69]">
                        {student.schoolEmail}
                      </TableCell>
                      <TableCell className="px-4 py-3.5">
                        {activeScopeFeeId ? (
                          scopedFee ? (
                            scopedFee.status === "PAID" ? (
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                                  <CheckCircle2
                                    size={11}
                                    strokeWidth={2.2}
                                    aria-hidden="true"
                                  />
                                  <span>PAID</span>
                                </span>
                                <span className="font-mono text-[11px] text-[#5e6d69]">
                                  {scopedFee.controlNumber ?? ""}
                                </span>
                              </div>
                            ) : (
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-300/90 bg-[#f1f4f2] px-2.5 py-0.5 text-[11px] font-semibold text-[#4a5854]">
                                  <span
                                    aria-hidden="true"
                                    className="h-1.5 w-1.5 rounded-full bg-slate-400"
                                  />
                                  <span>UNPAID</span>
                                </span>
                                <span className="font-mono text-[11px] text-[#5e6d69]">
                                  {formatPhp(scopedFee.amountCentavos)}
                                </span>
                              </div>
                            )
                          ) : (
                            <span className="text-xs text-slate-400">—</span>
                          )
                        ) : student.fees.length === 0 ? (
                          <span className="text-xs text-slate-400">—</span>
                        ) : (
                          <div className="flex flex-wrap items-center gap-1.5">
                            {student.fees.map((fee) => (
                              <span
                                key={fee.feeCategoryId}
                                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                                  fee.status === "PAID"
                                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                                    : "border-slate-300/90 bg-[#f1f4f2] text-[#4a5854]"
                                }`}
                              >
                                {fee.status === "PAID" && (
                                  <CheckCircle2
                                    size={10}
                                    strokeWidth={2.2}
                                    aria-hidden="true"
                                  />
                                )}
                                <span>
                                  {fee.name}: {fee.status}
                                </span>
                              </span>
                            ))}
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="px-5 py-3.5 text-right">
                        {hasPaidFees ? (
                          <Link
                            to={`/slips/student/${encodeURIComponent(student.id)}`}
                            onClick={(event) => event.stopPropagation()}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-300/90 bg-white px-2.5 py-1 text-xs font-medium text-[#101917] transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-emerald-700"
                          >
                            <Printer size={12} strokeWidth={2} aria-hidden="true" />
                            <span>Slip</span>
                          </Link>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
            </TableBody>
          </Table>

          {!isLoading && total > PAGE_SIZE && (
            <div className="flex items-center justify-between border-t border-[#e2e7e4] bg-[#f6f7f6]/70 px-5 py-3 text-xs text-[#5e6d69]">
              <span>
                Showing <span className="font-mono font-medium text-[#101917]">{pageStart}</span>
                –<span className="font-mono font-medium text-[#101917]">{pageEnd}</span> of{" "}
                <span className="font-mono font-medium text-[#101917]">{total}</span> students
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={!canPrev}
                  onClick={() => {
                    setIsLoading(true);
                    setOffset((prev) => Math.max(0, prev - PAGE_SIZE));
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-[#4a5854] hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <ChevronLeft size={13} strokeWidth={2} aria-hidden="true" />
                  <span>Previous</span>
                </button>
                <button
                  type="button"
                  disabled={!canNext}
                  onClick={() => {
                    setIsLoading(true);
                    setOffset((prev) => prev + PAGE_SIZE);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-[#4a5854] hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <span>Next</span>
                  <ChevronRight size={13} strokeWidth={2} aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      <PaymentConfirmDialog
        student={activeStudent}
        isAdmin={isAdmin}
        targetFeeCategoryId={activeScopeFeeId}
        onClose={() => setActiveStudentId(null)}
        onConfirmPayment={handleConfirmPayment}
        onPaymentSuccess={(student, receipt) => {
          setLastReceiptNotice({
            studentId: student.id,
            studentName: student.fullName,
            receipt,
          });
          const controlNumbers = receipt.payments.map((p) => p.controlNumber).join(", ");
          toast({
            variant: "success",
            title: "Payment recorded",
            description: `${student.fullName} — ${formatPhp(receipt.totalCentavos)} (${controlNumbers})`,
          });
        }}
        onOpenVoid={(st, fee) => setVoidTarget({ student: st, fee })}
      />

      {voidTarget && (
        <VoidPaymentModal
          student={voidTarget.student}
          fee={voidTarget.fee}
          externalError={voidExternalError}
          onClearExternalError={() => setVoidExternalError(null)}
          onClose={() => {
            setVoidTarget(null);
            setVoidPasswordGate(null);
            setVoidExternalError(null);
          }}
          onRequestVoidConfirm={handleRequestVoidConfirm}
        />
      )}

      {voidPasswordGate && voidTarget && (
        <PasswordConfirmModal
          officerUsername={officer?.username}
          tone="rose"
          confirmLabel="Verify & Void Payment"
          description={`Enter your Finance Head password to void ${voidTarget.fee.name} (${formatPhp(voidTarget.fee.amountCentavos)}) for ${voidTarget.student.fullName} (Control No: ${voidTarget.fee.controlNumber ?? "—"}).`}
          onCancel={() => setVoidPasswordGate(null)}
          onConfirmed={handleVoidPasswordConfirmed}
        />
      )}
    </div>
  );
}
