import { formatManilaDateTime } from "@csc/shared";
import { AlertCircle, Eye, EyeOff, Loader2, Lock, ShieldCheck } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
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
import { useOfficerAuth } from "@/hooks/useOfficerAuth";
import { toast } from "@/hooks/use-toast";

export function IdleLockScreen() {
  const { officer, lockedAtUtc, unlockWorkstation } = useOfficerAuth();
  const [unlockOpen, setUnlockOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isPending, setIsPending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      const isUnlockCombo =
        event.ctrlKey &&
        event.shiftKey &&
        event.altKey &&
        event.key === "Enter" &&
        !event.repeat;

      if (!isUnlockCombo) return;
      event.preventDefault();
      event.stopPropagation();
      setErrorMessage(null);
      setUnlockOpen(true);
    }

    window.addEventListener("keydown", handleKeyDown, { capture: true });
    return () => {
      window.removeEventListener("keydown", handleKeyDown, { capture: true });
    };
  }, []);

  function handleCloseDialog() {
    if (isPending) return;
    setPassword("");
    setShowPassword(false);
    setErrorMessage(null);
    setUnlockOpen(false);
  }

  async function handleUnlockSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isPending) return;

    setErrorMessage(null);
    if (password.length === 0) {
      setErrorMessage("Enter your password to unlock this workstation.");
      return;
    }

    setIsPending(true);
    try {
      await unlockWorkstation(password);
      toast({
        variant: "success",
        title: "Workstation unlocked",
        description: `Session resumed for ${officer?.fullName ?? "officer"}.`,
      });
      setPassword("");
      setShowPassword(false);
      setUnlockOpen(false);
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError
          ? err.message
          : "Cannot reach finance server to verify password. Please retry."
      );
    } finally {
      setIsPending(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[100] flex select-none flex-col items-center justify-center bg-[#0e1b18] p-6 text-white"
      role="region"
      aria-label="Workstation locked in idle mode"
    >
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(16,185,129,0.14),transparent_60%)]" />

      <div className="relative z-10 flex w-full max-w-md flex-col items-center rounded-2xl border border-[#1e332d] bg-[#132622]/90 px-8 py-10 text-center shadow-2xl">
        <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-emerald-500/35 bg-emerald-500/15 text-emerald-300 shadow-inner">
          <Lock size={30} strokeWidth={1.75} aria-hidden="true" />
        </div>

        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-emerald-300/80">
          Security Hold
        </p>
        <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-white">
          Workstation Idle — Locked
        </h1>
        <p className="mt-2.5 text-sm leading-relaxed text-slate-300/85">
          All controls and payment actions are disabled while this workstation is unattended.
        </p>

        <div className="mt-6 w-full space-y-1.5 rounded-xl border border-white/10 bg-[#0e1b18]/80 px-4 py-3 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-400">Active Officer</span>
            <span className="font-medium text-white">{officer?.fullName ?? "Officer"}</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-400">Username</span>
            <span className="font-mono text-emerald-200">@{officer?.username ?? "—"}</span>
          </div>
          {lockedAtUtc && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-400">Locked Since (PHT)</span>
              <span className="font-mono text-slate-200">
                {formatManilaDateTime(lockedAtUtc)}
              </span>
            </div>
          )}
        </div>

        <div className="mt-6 w-full rounded-xl border border-emerald-500/20 bg-emerald-500/[0.07] px-4 py-3">
          <p className="text-[11px] font-medium uppercase tracking-wider text-emerald-200/80">
            To Unlock
          </p>
          <p className="mt-1.5 flex flex-wrap items-center justify-center gap-1.5 text-xs text-slate-200">
            <span>Press</span>
            <kbd className="rounded border border-white/20 bg-white/10 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-white">
              Ctrl
            </kbd>
            <span>+</span>
            <kbd className="rounded border border-white/20 bg-white/10 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-white">
              Shift
            </kbd>
            <span>+</span>
            <kbd className="rounded border border-white/20 bg-white/10 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-white">
              Alt
            </kbd>
            <span>+</span>
            <kbd className="rounded border border-white/20 bg-white/10 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-white">
              Enter
            </kbd>
          </p>
        </div>
      </div>

      <AlertDialog
        open={unlockOpen}
        onOpenChange={(open) => {
          if (!open && !isPending) {
            handleCloseDialog();
          }
        }}
      >
        <AlertDialogContent className="z-[110] animate-[modal-in_140ms_ease-out] rounded-2xl border-[#e2e7e4] bg-white text-[#101917] sm:max-w-md">
          <AlertDialogHeader>
            <div className="flex items-center gap-3 text-left">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700">
                <ShieldCheck size={18} strokeWidth={2} aria-hidden="true" />
              </div>
              <div>
                <AlertDialogTitle className="text-base font-semibold text-[#101917]">
                  Unlock Workstation
                </AlertDialogTitle>
                <AlertDialogDescription className="text-xs text-[#5e6d69]">
                  Enter the password for{" "}
                  <span className="font-mono font-medium text-[#101917]">
                    @{officer?.username}
                  </span>{" "}
                  to resume control.
                </AlertDialogDescription>
              </div>
            </div>
          </AlertDialogHeader>

          <form
            id="idle-unlock-form"
            onSubmit={(e) => void handleUnlockSubmit(e)}
            noValidate
            className="space-y-4 py-1"
          >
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
                htmlFor="idle-unlock-password"
                className="mb-1.5 block text-sm font-medium text-[#101917]"
              >
                Officer Password
              </label>
              <div className="relative">
                <Lock
                  size={15}
                  strokeWidth={2}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="idle-unlock-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  autoFocus
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={isPending}
                  aria-invalid={Boolean(errorMessage)}
                  placeholder="Enter your password"
                  className="w-full rounded-lg border border-slate-300 py-2.5 pl-9 pr-10 text-sm text-[#101917] placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20 disabled:bg-slate-50"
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

            <AlertDialogFooter className="gap-2 sm:gap-2">
              <AlertDialogCancel
                type="button"
                disabled={isPending}
                onClick={handleCloseDialog}
                className="border-slate-300 bg-white text-[#4a5854] hover:bg-slate-50 hover:text-[#101917]"
              >
                Cancel
              </AlertDialogCancel>
              <AlertDialogAction
                type="submit"
                disabled={isPending}
                onClick={(event) => {
                  event.preventDefault();
                  const form = document.getElementById("idle-unlock-form");
                  if (form instanceof HTMLFormElement) {
                    form.requestSubmit();
                  }
                }}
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
                  <ShieldCheck size={15} strokeWidth={2} aria-hidden="true" />
                )}
                <span>{isPending ? "Verifying..." : "Unlock"}</span>
              </AlertDialogAction>
            </AlertDialogFooter>
          </form>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
