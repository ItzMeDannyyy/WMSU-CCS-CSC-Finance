import {
  formatManilaDateTime,
  formatPhp,
  type CreatePaymentsResponse,
  type StudentFeeStatusItem,
  type StudentWithFees,
} from "@csc/shared";
import {
  AlertCircle,
  Ban,
  CheckCircle2,
  CreditCard,
  Loader2,
  Lock,
  Printer,
  X,
} from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { ApiClientError } from "../api/client";

interface StudentFeeChecklistProps {
  student: StudentWithFees;
  isAdmin: boolean;
  assignedFeeCategoryId?: string | null;
  onConfirmPayment: (
    studentId: string,
    feeCategoryIds: string[]
  ) => Promise<CreatePaymentsResponse>;
  onOpenVoid: (student: StudentWithFees, fee: StudentFeeStatusItem) => void;
}

function getStudentInitials(fullName: string): string {
  const cleaned = fullName.replaceAll(",", " ").trim();
  const parts = cleaned.split(/\s+/).filter((p) => p.length > 0);
  const first = parts[0];
  const last = parts[parts.length - 1];
  if (!first) return "ST";
  if (parts.length === 1 || !last) return first.slice(0, 2).toUpperCase();
  return `${first.charAt(0)}${last.charAt(0)}`.toUpperCase();
}

export function StudentFeeChecklist({
  student,
  isAdmin,
  assignedFeeCategoryId = null,
  onConfirmPayment,
  onOpenVoid,
}: StudentFeeChecklistProps) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isPending, setIsPending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lastReceipt, setLastReceipt] = useState<CreatePaymentsResponse | null>(null);

  const canCollectFee = (fee: StudentFeeStatusItem): boolean =>
    isAdmin || (assignedFeeCategoryId !== null && fee.feeCategoryId === assignedFeeCategoryId);

  const unpaidFees = student.fees.filter((fee) => fee.status === "UNPAID" && fee.isActive);
  const collectibleUnpaidFees = unpaidFees.filter(canCollectFee);
  const collectibleFeeIds = new Set(collectibleUnpaidFees.map((f) => f.feeCategoryId));
  const validSelectedIds = selectedIds.filter((id) => collectibleFeeIds.has(id));
  const paidCount = student.fees.filter((fee) => fee.status === "PAID").length;
  const totalFees = student.fees.length;
  const hasPaidFees = paidCount > 0;
  const progressPct = totalFees > 0 ? Math.round((paidCount / totalFees) * 100) : 0;
  const allUnpaidSelected =
    collectibleUnpaidFees.length > 0 &&
    validSelectedIds.length === collectibleUnpaidFees.length;

  const selectedTotalCentavos = student.fees.reduce((sum, fee) => {
    if (validSelectedIds.includes(fee.feeCategoryId)) {
      return sum + fee.amountCentavos;
    }
    return sum;
  }, 0);

  function toggleFee(feeCategoryId: string) {
    setErrorMessage(null);
    setLastReceipt(null);
    setSelectedIds((prev) =>
      prev.includes(feeCategoryId)
        ? prev.filter((id) => id !== feeCategoryId)
        : [...prev, feeCategoryId]
    );
  }

  function handleToggleSelectAllUnpaid() {
    setErrorMessage(null);
    setLastReceipt(null);
    if (allUnpaidSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(collectibleUnpaidFees.map((fee) => fee.feeCategoryId));
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isPending) return;

    if (validSelectedIds.length === 0) {
      setErrorMessage("Select at least one unpaid fee category to record payment.");
      return;
    }

    setErrorMessage(null);
    setIsPending(true);
    try {
      const response = await onConfirmPayment(student.id, validSelectedIds);
      setSelectedIds([]);
      setLastReceipt(response);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage("Cannot reach finance server. Payment was not recorded — retry.");
      }
    } finally {
      setIsPending(false);
    }
  }

  return (
    <article className="overflow-hidden rounded-2xl border border-[#e2e7e4] bg-white shadow-xs transition hover:border-slate-300/90">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e2e7e4] bg-[#f6f7f6]/65 px-5 py-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#e2e7e4] bg-white text-xs font-semibold text-[#101917] shadow-2xs">
            {getStudentInitials(student.fullName)}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold tracking-tight text-[#101917]">
                {student.fullName}
              </h2>
              <span className="rounded-md border border-slate-300/90 bg-white px-2 py-0.5 font-mono text-[11px] font-medium text-[#4a5854]">
                {student.studentId}
              </span>
            </div>
            <p className="mt-0.5 truncate text-xs text-[#5e6d69]">{student.schoolEmail}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {totalFees > 0 && (
            <div className="flex items-center gap-2.5">
              <div className="hidden sm:block w-20 h-1.5 overflow-hidden rounded-full bg-slate-200/80">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    paidCount === totalFees ? "bg-emerald-600" : "bg-emerald-500"
                  }`}
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-medium ${
                  paidCount === totalFees
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : paidCount > 0
                      ? "border-amber-200 bg-amber-50 text-amber-800"
                      : "border-[#e2e7e4] bg-white text-[#5e6d69]"
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`h-1.5 w-1.5 rounded-full ${
                    paidCount === totalFees
                      ? "bg-emerald-600"
                      : paidCount > 0
                        ? "bg-amber-500"
                        : "bg-slate-400"
                  }`}
                />
                <span>
                  {paidCount}/{totalFees} Paid
                </span>
              </span>
            </div>
          )}

          {hasPaidFees ? (
            <Link
              to={`/slips/student/${encodeURIComponent(student.id)}`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300/90 bg-white px-3 py-1.5 text-xs font-medium text-[#101917] shadow-2xs transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-emerald-700"
            >
              <Printer size={14} strokeWidth={2} aria-hidden="true" />
              <span>Print / Save Slip</span>
            </Link>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#e2e7e4] bg-[#f1f4f2] px-3 py-1.5 text-xs font-medium text-slate-400">
              <Printer size={14} strokeWidth={2} aria-hidden="true" />
              <span>No Paid Fees</span>
            </span>
          )}
        </div>
      </div>

      <form onSubmit={(e) => void handleSubmit(e)} className="p-4 sm:p-5 space-y-4">
        {errorMessage && (
          <div
            role="alert"
            className="flex items-start justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800"
          >
            <div className="flex items-start gap-2">
              <AlertCircle
                size={16}
                strokeWidth={2}
                className="mt-0.5 shrink-0"
                aria-hidden="true"
              />
              <span>{errorMessage}</span>
            </div>
            <button
              type="button"
              aria-label="Dismiss payment error"
              onClick={() => setErrorMessage(null)}
              className="rounded p-0.5 text-rose-700 hover:bg-rose-100 focus:outline-none focus:ring-2 focus:ring-rose-700"
            >
              <X size={14} strokeWidth={2} aria-hidden="true" />
            </button>
          </div>
        )}

        {lastReceipt && (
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
                Recorded{" "}
                <span className="font-mono font-semibold">
                  {formatPhp(lastReceipt.totalCentavos)}
                </span>{" "}
                (
                <span className="font-mono text-xs">
                  {lastReceipt.payments.map((p) => p.controlNumber).join(", ")}
                </span>
                )
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Link
                to={`/slips/student/${encodeURIComponent(student.id)}`}
                className="inline-flex items-center gap-1 rounded-md border border-emerald-300 bg-white px-2.5 py-1 text-xs font-semibold text-emerald-800 hover:bg-emerald-100/60 focus:outline-none focus:ring-2 focus:ring-emerald-700"
              >
                <Printer size={12} strokeWidth={2} aria-hidden="true" />
                <span>Open Slip</span>
              </Link>
              <button
                type="button"
                aria-label="Dismiss receipt confirmation"
                onClick={() => setLastReceipt(null)}
                className="rounded p-1 text-emerald-800 hover:bg-emerald-100 focus:outline-none focus:ring-2 focus:ring-emerald-700"
              >
                <X size={14} strokeWidth={2} aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {student.fees.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-300 bg-[#f6f7f6] px-4 py-6 text-center text-sm text-[#5e6d69]">
            No active fee categories configured for the selected academic period.
          </p>
        ) : (
          <div className="space-y-2">
            {collectibleUnpaidFees.length > 1 && (
              <div className="flex items-center justify-between px-1">
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#5e6d69]">
                  Fee Obligations
                </p>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={handleToggleSelectAllUnpaid}
                  className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 focus:outline-none focus:underline disabled:opacity-50"
                >
                  {allUnpaidSelected
                    ? "Clear Selection"
                    : `Select All Unpaid (${collectibleUnpaidFees.length})`}
                </button>
              </div>
            )}

            <div className="divide-y divide-[#e2e7e4] overflow-hidden rounded-xl border border-[#e2e7e4]">
              {student.fees.map((fee) => {
                const isPaid = fee.status === "PAID";
                const isChecked = validSelectedIds.includes(fee.feeCategoryId);

                if (isPaid) {
                  return (
                    <div
                      key={fee.feeCategoryId}
                      className="flex flex-wrap items-center justify-between gap-3 border-l-2 border-l-emerald-600 bg-emerald-50/35 px-4 py-3.5"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-emerald-800">
                            <CheckCircle2 size={11} strokeWidth={2.2} aria-hidden="true" />
                            <span>PAID</span>
                          </span>
                          <span className="text-sm font-semibold text-[#101917]">{fee.name}</span>
                          {!fee.isActive && (
                            <span className="rounded bg-slate-200/80 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                              Historical
                            </span>
                          )}
                        </div>
                        <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#5e6d69]">
                          <span>{fee.academicPeriod}</span>
                          <span aria-hidden="true">·</span>
                          <span className="rounded bg-white/90 border border-slate-200/90 px-1.5 py-0.2 font-mono text-[11px] font-medium text-[#101917]">
                            {fee.controlNumber ?? "—"}
                          </span>
                          {fee.paidAtUtc && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono text-[11px]">
                                {formatManilaDateTime(fee.paidAtUtc)}
                              </span>
                            </>
                          )}
                          {fee.collectedByName && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>by {fee.collectedByName}</span>
                            </>
                          )}
                        </p>
                      </div>

                      <div className="flex items-center gap-3">
                        <span className="font-mono text-sm font-semibold text-emerald-900">
                          {formatPhp(fee.amountCentavos)}
                        </span>
                        {isAdmin && fee.paymentId && (
                          <button
                            type="button"
                            onClick={() => onOpenVoid(student, fee)}
                            disabled={isPending}
                            className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-white px-2.5 py-1 text-xs font-medium text-rose-700 transition hover:bg-rose-50 focus:outline-none focus:ring-2 focus:ring-rose-700 disabled:opacity-50"
                          >
                            <Ban size={12} strokeWidth={2} aria-hidden="true" />
                            <span>Void</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                }

                if (!canCollectFee(fee)) {
                  return (
                    <div
                      key={fee.feeCategoryId}
                      className="flex flex-wrap items-center justify-between gap-3 border-l-2 border-l-transparent bg-[#f6f7f6]/70 px-4 py-3.5 opacity-75"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <input
                          type="checkbox"
                          checked={false}
                          disabled
                          aria-label={`${fee.name} restricted`}
                          className="h-4 w-4 cursor-not-allowed rounded border-slate-300 bg-slate-100"
                        />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-md border border-slate-300/90 bg-white px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-[#5e6d69]">
                              UNPAID
                            </span>
                            <span className="text-sm font-semibold text-[#5e6d69]">
                              {fee.name}
                            </span>
                            <span className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-slate-600">
                              <Lock size={10} strokeWidth={2.2} aria-hidden="true" />
                              <span>Restricted</span>
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs text-[#5e6d69]">{fee.academicPeriod}</p>
                        </div>
                      </div>

                      <span className="font-mono text-sm font-semibold text-[#5e6d69]">
                        {formatPhp(fee.amountCentavos)}
                      </span>
                    </div>
                  );
                }

                return (
                  <label
                    key={fee.feeCategoryId}
                    className={`flex cursor-pointer flex-wrap items-center justify-between gap-3 border-l-2 px-4 py-3.5 transition ${
                      isChecked
                        ? "border-l-emerald-600 bg-emerald-50/30"
                        : "border-l-transparent bg-white hover:bg-[#f6f7f6]/80"
                    }`}
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        disabled={isPending}
                        onChange={() => toggleFee(fee.feeCategoryId)}
                        className="h-4 w-4 rounded border-slate-300 accent-emerald-700 focus:ring-2 focus:ring-emerald-700 focus:ring-offset-1"
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-md border border-slate-300/90 bg-[#f1f4f2] px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-[#4a5854]">
                            UNPAID
                          </span>
                          <span className="text-sm font-semibold text-[#101917]">{fee.name}</span>
                        </div>
                        <p className="mt-0.5 text-xs text-[#5e6d69]">{fee.academicPeriod}</p>
                      </div>
                    </div>

                    <span className="font-mono text-sm font-semibold text-[#101917]">
                      {formatPhp(fee.amountCentavos)}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>
        )}

        {collectibleFeeIds.size > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e2e7e4] bg-[#f1f4f2] px-4 py-3">
            <div className="flex items-baseline gap-2.5">
              <span className="text-xs font-medium uppercase tracking-wider text-[#5e6d69]">
                Selected ({validSelectedIds.length})
              </span>
              <span className="font-mono text-lg font-bold tracking-tight text-[#101917]">
                {formatPhp(selectedTotalCentavos)}
              </span>
            </div>

            <button
              type="submit"
              disabled={isPending || validSelectedIds.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-800 focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isPending ? (
                <Loader2 size={16} strokeWidth={2} className="animate-spin" aria-hidden="true" />
              ) : (
                <CreditCard size={16} strokeWidth={2} aria-hidden="true" />
              )}
              <span>{isPending ? "Recording..." : "Confirm Payment"}</span>
            </button>
          </div>
        )}
      </form>
    </article>
  );
}
