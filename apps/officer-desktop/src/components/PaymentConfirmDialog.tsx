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
} from "lucide-react";
import { useState, type MouseEvent } from "react";
import { Link } from "react-router-dom";
import { ApiClientError } from "@/api/client";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

interface PaymentConfirmDialogProps {
  student: StudentWithFees | null;
  isAdmin: boolean;
  targetFeeCategoryId: string | null;
  onClose: () => void;
  onConfirmPayment: (
    studentId: string,
    feeCategoryIds: string[]
  ) => Promise<CreatePaymentsResponse>;
  onPaymentSuccess: (student: StudentWithFees, receipt: CreatePaymentsResponse) => void;
  onOpenVoid: (student: StudentWithFees, fee: StudentFeeStatusItem) => void;
}

export function PaymentConfirmDialog({
  student,
  isAdmin,
  targetFeeCategoryId,
  onClose,
  onConfirmPayment,
  onPaymentSuccess,
  onOpenVoid,
}: PaymentConfirmDialogProps) {
  const [isPending, setIsPending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [selectedFeeIds, setSelectedFeeIds] = useState<string[]>([]);
  const [selectionStudentId, setSelectionStudentId] = useState<string | null>(null);

  const unpaidActiveFees = student
    ? student.fees.filter((fee) => fee.status === "UNPAID" && fee.isActive)
    : [];
  const paidFees = student ? student.fees.filter((fee) => fee.status === "PAID") : [];

  // Default Admin All-Fees selection to all unpaid active fees when switching students
  const activeSelectedIds =
    student && selectionStudentId === student.id
      ? selectedFeeIds.filter((id) => unpaidActiveFees.some((f) => f.feeCategoryId === id))
      : unpaidActiveFees.map((f) => f.feeCategoryId);

  const targetFee =
    student && targetFeeCategoryId
      ? (student.fees.find((f) => f.feeCategoryId === targetFeeCategoryId) ?? null)
      : null;

  function resetAndClose() {
    if (isPending) return;
    setErrorMessage(null);
    setSelectionStudentId(null);
    setSelectedFeeIds([]);
    onClose();
  }

  function toggleAdminFee(feeCategoryId: string) {
    if (!student) return;
    setErrorMessage(null);
    const current = activeSelectedIds;
    const next = current.includes(feeCategoryId)
      ? current.filter((id) => id !== feeCategoryId)
      : [...current, feeCategoryId];
    setSelectionStudentId(student.id);
    setSelectedFeeIds(next);
  }

  async function handleConfirmSingle(event: MouseEvent<HTMLButtonElement>) {
    event.preventDefault();
    if (!student || !targetFee || isPending) return;

    setErrorMessage(null);
    setIsPending(true);
    try {
      const receipt = await onConfirmPayment(student.id, [targetFee.feeCategoryId]);
      onPaymentSuccess(student, receipt);
      setSelectionStudentId(null);
      setSelectedFeeIds([]);
      onClose();
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError
          ? err.message
          : "Cannot reach finance server. Payment was not recorded — retry."
      );
    } finally {
      setIsPending(false);
    }
  }

  async function handleConfirmBatch(event: MouseEvent<HTMLButtonElement>) {
    event.preventDefault();
    if (!student || isPending) return;

    if (activeSelectedIds.length === 0) {
      setErrorMessage("Select at least one unpaid fee category to mark as paid.");
      return;
    }

    setErrorMessage(null);
    setIsPending(true);
    try {
      const receipt = await onConfirmPayment(student.id, activeSelectedIds);
      onPaymentSuccess(student, receipt);
      setSelectionStudentId(null);
      setSelectedFeeIds([]);
      onClose();
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError
          ? err.message
          : "Cannot reach finance server. Payment was not recorded — retry."
      );
    } finally {
      setIsPending(false);
    }
  }

  const selectedBatchTotal = unpaidActiveFees.reduce((sum, fee) => {
    if (activeSelectedIds.includes(fee.feeCategoryId)) {
      return sum + fee.amountCentavos;
    }
    return sum;
  }, 0);

  const isUnassignedCollector = !isAdmin && !targetFeeCategoryId;
  const isSingleFeeMode = targetFeeCategoryId !== null;
  const canConfirmSingle = Boolean(
    targetFee && targetFee.status === "UNPAID" && targetFee.isActive
  );

  return (
    <AlertDialog
      open={Boolean(student)}
      onOpenChange={(open) => {
        if (!open && !isPending) {
          resetAndClose();
        }
      }}
    >
      <AlertDialogContent className="animate-[modal-in_140ms_ease-out] rounded-2xl border-[#e2e7e4] bg-white sm:max-w-lg">
        {student && (
          <>
            <AlertDialogHeader>
              <div className="flex items-center gap-3 text-left">
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
                    isUnassignedCollector
                      ? "border-amber-200 bg-amber-50 text-amber-700"
                      : targetFee?.status === "PAID"
                        ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                        : "border-emerald-200 bg-emerald-50 text-emerald-700"
                  }`}
                >
                  {isUnassignedCollector ? (
                    <Lock size={17} strokeWidth={2} aria-hidden="true" />
                  ) : targetFee?.status === "PAID" ? (
                    <CheckCircle2 size={18} strokeWidth={2} aria-hidden="true" />
                  ) : (
                    <CreditCard size={17} strokeWidth={2} aria-hidden="true" />
                  )}
                </div>
                <div>
                  <AlertDialogTitle className="text-base font-semibold text-[#101917]">
                    {isUnassignedCollector
                      ? "No Fee Assigned"
                      : isSingleFeeMode
                        ? targetFee?.status === "PAID"
                          ? "Payment Already Recorded"
                          : "Confirm Fee Payment"
                        : "Record Student Payments"}
                  </AlertDialogTitle>
                  <AlertDialogDescription className="text-xs text-[#5e6d69]">
                    {isUnassignedCollector
                      ? "Your Council Collector account has no assigned fee category."
                      : isSingleFeeMode
                        ? targetFee?.status === "PAID"
                          ? "Review official receipt details below."
                          : "Verify the student and fee details before marking this payment as PAID."
                        : "Select unpaid fee categories to mark as PAID or review existing receipts."}
                  </AlertDialogDescription>
                </div>
              </div>
            </AlertDialogHeader>

            <div className="space-y-4 py-1">
              <div className="rounded-xl border border-[#e2e7e4] bg-[#f6f7f6] px-4 py-3 text-sm">
                <p className="font-semibold text-[#101917]">{student.fullName}</p>
                <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-[#5e6d69]">
                  <span className="rounded border border-slate-300/90 bg-white px-1.5 py-0.5 font-mono font-medium text-[#101917]">
                    {student.studentId}
                  </span>
                  <span className="break-all">{student.schoolEmail}</span>
                </div>
              </div>

              {errorMessage && (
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
                  <span>{errorMessage}</span>
                </div>
              )}

              {isUnassignedCollector && (
                <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs text-amber-900">
                  <AlertCircle
                    size={15}
                    strokeWidth={2}
                    className="mt-0.5 shrink-0 text-amber-700"
                    aria-hidden="true"
                  />
                  <span>
                    Contact a Finance Admin to assign a fee category to your account before
                    collecting payments.
                  </span>
                </div>
              )}

              {!isUnassignedCollector && isSingleFeeMode && !targetFee && (
                <div className="rounded-xl border border-dashed border-slate-300 bg-[#f6f7f6] px-4 py-5 text-center text-xs text-[#5e6d69]">
                  This fee category is not part of the currently filtered academic period.
                </div>
              )}

              {!isUnassignedCollector && isSingleFeeMode && targetFee && (
                <div
                  className={`rounded-xl border px-4 py-3.5 ${
                    targetFee.status === "PAID"
                      ? "border-emerald-200 bg-emerald-50/50"
                      : "border-[#e2e7e4] bg-white"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-[11px] font-medium uppercase tracking-wider text-[#5e6d69]">
                        {targetFee.academicPeriod}
                      </p>
                      <p className="mt-0.5 text-sm font-semibold text-[#101917]">
                        {targetFee.name}
                      </p>
                    </div>
                    <div className="text-right">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold tracking-wide ${
                          targetFee.status === "PAID"
                            ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                            : "border-slate-300 bg-[#f1f4f2] text-[#4a5854]"
                        }`}
                      >
                        {targetFee.status === "PAID" && (
                          <CheckCircle2 size={10} strokeWidth={2.2} aria-hidden="true" />
                        )}
                        <span>{targetFee.status}</span>
                      </span>
                      <p className="mt-1 font-mono text-lg font-bold tracking-tight text-[#101917]">
                        {formatPhp(targetFee.amountCentavos)}
                      </p>
                    </div>
                  </div>

                  {targetFee.status === "PAID" && (
                    <div className="mt-3 space-y-1.5 border-t border-emerald-200/80 pt-3 text-xs text-[#4a5854]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[#5e6d69]">Control Number</span>
                        <span className="font-mono font-semibold text-[#101917]">
                          {targetFee.controlNumber ?? "—"}
                        </span>
                      </div>
                      {targetFee.paidAtUtc && (
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[#5e6d69]">Paid At (PHT)</span>
                          <span className="font-mono">
                            {formatManilaDateTime(targetFee.paidAtUtc)}
                          </span>
                        </div>
                      )}
                      {targetFee.collectedByName && (
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[#5e6d69]">Collected By</span>
                          <span className="font-medium text-[#101917]">
                            {targetFee.collectedByName}
                          </span>
                        </div>
                      )}
                    </div>
                  )}

                  {targetFee.status === "UNPAID" && !targetFee.isActive && (
                    <p className="mt-2 border-t border-[#e2e7e4] pt-2 text-xs text-amber-800">
                      This fee category is inactive and cannot accept new payments.
                    </p>
                  )}
                </div>
              )}

              {!isUnassignedCollector && !isSingleFeeMode && (
                <div className="space-y-3">
                  {unpaidActiveFees.length > 0 && (
                    <div className="divide-y divide-[#e2e7e4] overflow-hidden rounded-xl border border-[#e2e7e4]">
                      {unpaidActiveFees.map((fee) => {
                        const checked = activeSelectedIds.includes(fee.feeCategoryId);
                        return (
                          <label
                            key={fee.feeCategoryId}
                            className={`flex cursor-pointer items-center justify-between gap-3 px-3.5 py-2.5 text-sm transition ${
                              checked ? "bg-emerald-50/40" : "bg-white hover:bg-[#f6f7f6]"
                            }`}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <input
                                type="checkbox"
                                checked={checked}
                                disabled={isPending}
                                onChange={() => toggleAdminFee(fee.feeCategoryId)}
                                className="h-4 w-4 rounded border-slate-300 accent-emerald-700 focus:ring-emerald-700"
                              />
                              <div className="min-w-0">
                                <p className="font-medium text-[#101917]">{fee.name}</p>
                                <p className="text-[11px] text-[#5e6d69]">
                                  {fee.academicPeriod}
                                </p>
                              </div>
                            </div>
                            <span className="font-mono text-xs font-semibold text-[#101917]">
                              {formatPhp(fee.amountCentavos)}
                            </span>
                          </label>
                        );
                      })}
                      <div className="flex items-center justify-between bg-[#f1f4f2] px-3.5 py-2 text-xs">
                        <span className="font-medium uppercase tracking-wider text-[#5e6d69]">
                          Selected Total ({activeSelectedIds.length})
                        </span>
                        <span className="font-mono text-sm font-bold text-[#101917]">
                          {formatPhp(selectedBatchTotal)}
                        </span>
                      </div>
                    </div>
                  )}

                  {paidFees.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5e6d69]">
                        Already Paid
                      </p>
                      <div className="divide-y divide-[#e2e7e4] overflow-hidden rounded-xl border border-emerald-200/80 bg-emerald-50/30">
                        {paidFees.map((fee) => (
                          <div
                            key={fee.feeCategoryId}
                            className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs"
                          >
                            <div className="min-w-0">
                              <p className="font-semibold text-[#101917]">
                                {fee.name}{" "}
                                <span className="font-normal text-[#5e6d69]">
                                  ({fee.academicPeriod})
                                </span>
                              </p>
                              <p className="font-mono text-[11px] text-[#5e6d69]">
                                {fee.controlNumber ?? "—"}
                                {fee.collectedByName ? ` · by ${fee.collectedByName}` : ""}
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-semibold text-emerald-900">
                                {formatPhp(fee.amountCentavos)}
                              </span>
                              {isAdmin && fee.paymentId && (
                                <button
                                  type="button"
                                  disabled={isPending}
                                  onClick={() => {
                                    resetAndClose();
                                    onOpenVoid(student, fee);
                                  }}
                                  className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-white px-2 py-1 text-[11px] font-medium text-rose-700 hover:bg-rose-50 focus:outline-none focus:ring-2 focus:ring-rose-700"
                                >
                                  <Ban size={11} strokeWidth={2} aria-hidden="true" />
                                  <span>Void</span>
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {unpaidActiveFees.length === 0 && paidFees.length === 0 && (
                    <div className="rounded-xl border border-dashed border-slate-300 bg-[#f6f7f6] px-4 py-5 text-center text-xs text-[#5e6d69]">
                      No active fee categories configured for the selected academic period.
                    </div>
                  )}
                </div>
              )}
            </div>

            <AlertDialogFooter className="gap-2 sm:gap-2">
              {isSingleFeeMode && targetFee?.status === "PAID" && (
                <>
                  <Link
                    to={`/slips/student/${encodeURIComponent(student.id)}`}
                    onClick={resetAndClose}
                    className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md border border-emerald-300 bg-emerald-50 px-3.5 text-sm font-medium text-emerald-800 hover:bg-emerald-100 focus:outline-none focus:ring-2 focus:ring-emerald-700"
                  >
                    <Printer size={15} strokeWidth={2} aria-hidden="true" />
                    <span>Print / Save Slip</span>
                  </Link>
                  {isAdmin && targetFee.paymentId && (
                    <button
                      type="button"
                      onClick={() => {
                        resetAndClose();
                        onOpenVoid(student, targetFee);
                      }}
                      className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md border border-rose-200 bg-white px-3.5 text-sm font-medium text-rose-700 hover:bg-rose-50 focus:outline-none focus:ring-2 focus:ring-rose-700"
                    >
                      <Ban size={15} strokeWidth={2} aria-hidden="true" />
                      <span>Void Payment</span>
                    </button>
                  )}
                </>
              )}

              {!isSingleFeeMode && paidFees.length > 0 && (
                <Link
                  to={`/slips/student/${encodeURIComponent(student.id)}`}
                  onClick={resetAndClose}
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 text-sm font-medium text-[#101917] hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-emerald-700"
                >
                  <Printer size={15} strokeWidth={2} aria-hidden="true" />
                  <span>Print Slip</span>
                </Link>
              )}

              <AlertDialogCancel
                disabled={isPending}
                onClick={resetAndClose}
                className="border-slate-300 bg-white text-[#4a5854] hover:bg-slate-50 hover:text-[#101917]"
              >
                {(!isUnassignedCollector &&
                  ((isSingleFeeMode && canConfirmSingle) ||
                    (!isSingleFeeMode && unpaidActiveFees.length > 0)))
                  ? "Cancel"
                  : "Close"}
              </AlertDialogCancel>

              {!isUnassignedCollector && isSingleFeeMode && canConfirmSingle && (
                <AlertDialogAction
                  disabled={isPending}
                  onClick={(event) => void handleConfirmSingle(event)}
                  className="bg-emerald-700 text-white hover:bg-emerald-800 focus-visible:ring-emerald-700"
                >
                  {isPending ? (
                    <Loader2
                      size={15}
                      strokeWidth={2}
                      className="animate-spin"
                      aria-hidden="true"
                    />
                  ) : (
                    <CheckCircle2 size={15} strokeWidth={2} aria-hidden="true" />
                  )}
                  <span>{isPending ? "Recording..." : "Mark as Paid"}</span>
                </AlertDialogAction>
              )}

              {!isUnassignedCollector && !isSingleFeeMode && unpaidActiveFees.length > 0 && (
                <AlertDialogAction
                  disabled={isPending || activeSelectedIds.length === 0}
                  onClick={(event) => void handleConfirmBatch(event)}
                  className="bg-emerald-700 text-white hover:bg-emerald-800 focus-visible:ring-emerald-700"
                >
                  {isPending ? (
                    <Loader2
                      size={15}
                      strokeWidth={2}
                      className="animate-spin"
                      aria-hidden="true"
                    />
                  ) : (
                    <CheckCircle2 size={15} strokeWidth={2} aria-hidden="true" />
                  )}
                  <span>
                    {isPending
                      ? "Recording..."
                      : `Mark Selected Paid (${formatPhp(selectedBatchTotal)})`}
                  </span>
                </AlertDialogAction>
              )}
            </AlertDialogFooter>
          </>
        )}
      </AlertDialogContent>
    </AlertDialog>
  );
}
