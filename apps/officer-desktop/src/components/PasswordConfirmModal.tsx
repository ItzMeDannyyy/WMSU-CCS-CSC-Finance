import type { VerifyAdminPasswordResponse } from "@csc/shared";
import { AlertCircle, Eye, EyeOff, Loader2, Lock, ShieldAlert, ShieldCheck, X } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { ApiClientError, verifyAdminPasswordApi } from "../api/client";

interface PasswordConfirmModalProps {
  officerUsername?: string;
  isGuardrailRetry?: boolean;
  title?: string;
  description?: string;
  retryDescription?: string;
  confirmLabel?: string;
  tone?: "emerald" | "rose";
  onCancel: () => void;
  onConfirmed: (confirmation: VerifyAdminPasswordResponse) => Promise<void> | void;
}

export function PasswordConfirmModal({
  officerUsername,
  isGuardrailRetry = false,
  title,
  description = "Enter your Finance Head password to unlock Add Fee Category.",
  retryDescription = "Security check required: password confirmation is missing, expired, or invalid. Re-enter your Finance Head password to continue.",
  confirmLabel = "Verify & Continue",
  tone = "emerald",
  onCancel,
  onConfirmed,
}: PasswordConfirmModalProps) {
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isPending, setIsPending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isRose = tone === "rose";
  const resolvedTitle =
    title ?? (isGuardrailRetry ? "Re-verify Finance Head Password" : "Confirm Finance Head Password");

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !isPending) {
        event.preventDefault();
        event.stopPropagation();
        onCancel();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isPending, onCancel]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isPending) return;

    setErrorMessage(null);
    if (password.length === 0) {
      setErrorMessage("Enter your Finance Head password to continue.");
      return;
    }

    setIsPending(true);
    try {
      const confirmation = await verifyAdminPasswordApi({ password });
      setPassword("");
      await onConfirmed(confirmation);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage("Unable to verify password. Check server connection and retry.");
      }
    } finally {
      setIsPending(false);
    }
  }

  return (
    <div
      data-password-confirm-modal="true"
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-password-confirm-title"
      onClick={(event) => {
        if (event.target === event.currentTarget && !isPending) {
          onCancel();
        }
      }}
    >
      <div className="w-full max-w-md animate-[modal-in_140ms_ease-out] rounded-2xl border border-[#e2e7e4] bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-[#e2e7e4] px-6 py-4">
          <div className="flex items-center gap-3">
            <div
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${
                isGuardrailRetry
                  ? "border-amber-200 bg-amber-50 text-amber-700"
                  : isRose
                    ? "border-rose-200 bg-rose-50 text-rose-700"
                    : "border-emerald-200 bg-emerald-50 text-emerald-700"
              }`}
            >
              {isGuardrailRetry ? (
                <ShieldAlert size={16} strokeWidth={2} aria-hidden="true" />
              ) : (
                <ShieldCheck size={16} strokeWidth={2} aria-hidden="true" />
              )}
            </div>
            <div>
              <h2
                id="admin-password-confirm-title"
                className="text-base font-semibold text-[#101917]"
              >
                {resolvedTitle}
              </h2>
              {officerUsername && (
                <p className="font-mono text-[11px] text-[#5e6d69]">Signed in as {officerUsername}</p>
              )}
            </div>
          </div>
          <button
            type="button"
            aria-label="Close password confirmation"
            disabled={isPending}
            onClick={onCancel}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-700 disabled:opacity-50"
          >
            <X size={18} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-4 p-6">
          {isGuardrailRetry ? (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs leading-relaxed text-amber-900"
            >
              <ShieldAlert
                size={16}
                strokeWidth={2}
                className="mt-0.5 shrink-0 text-amber-700"
                aria-hidden="true"
              />
              <span>{retryDescription}</span>
            </div>
          ) : (
            <p className="text-sm leading-relaxed text-[#4a5854]">{description}</p>
          )}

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

          <div>
            <label
              htmlFor="admin-confirm-password"
              className="mb-1.5 block text-sm font-medium text-[#101917]"
            >
              Finance Head Password
            </label>
            <div className="relative">
              <Lock
                size={15}
                strokeWidth={2}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="admin-confirm-password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                autoFocus
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={isPending}
                aria-invalid={Boolean(errorMessage)}
                placeholder="Enter your password"
                className={`w-full rounded-lg border border-slate-300 py-2.5 pl-9 pr-10 text-sm text-[#101917] placeholder:text-slate-400 focus:outline-none focus:ring-2 disabled:bg-slate-50 ${
                  isRose
                    ? "focus:border-rose-700 focus:ring-rose-700/20"
                    : "focus:border-emerald-700 focus:ring-emerald-700/20"
                }`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                disabled={isPending}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-700 disabled:opacity-50"
              >
                {showPassword ? (
                  <EyeOff size={15} strokeWidth={2} aria-hidden="true" />
                ) : (
                  <Eye size={15} strokeWidth={2} aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onCancel}
              disabled={isPending}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-[#4a5854] hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:ring-offset-1 disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isPending}
              className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold text-white shadow-xs transition focus:outline-none focus:ring-2 focus:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-60 ${
                isRose
                  ? "bg-rose-700 hover:bg-rose-800 focus:ring-rose-700"
                  : "bg-emerald-700 hover:bg-emerald-800 focus:ring-emerald-700"
              }`}
            >
              {isPending ? (
                <Loader2 size={16} strokeWidth={2} className="animate-spin" aria-hidden="true" />
              ) : (
                <ShieldCheck size={16} strokeWidth={2} aria-hidden="true" />
              )}
              <span>{isPending ? "Verifying..." : confirmLabel}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
