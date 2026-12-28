import { AlertCircle, Loader2, RefreshCw } from "lucide-react";
import { useEffect, type ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useOfficerAuth } from "../hooks/useOfficerAuth";
import { IdleLockScreen } from "./IdleLockScreen";

export function RequireAuth({ children }: { children: ReactNode }) {
  const { status, isIdleLocked, errorMessage, retrySession, lockWorkstation } =
    useOfficerAuth();
  const location = useLocation();

  useEffect(() => {
    if (status !== "authenticated" || isIdleLocked) return;

    function handleLockShortcut(event: KeyboardEvent) {
      const isLockCombo =
        event.ctrlKey &&
        event.shiftKey &&
        event.altKey &&
        event.key === "Enter" &&
        !event.repeat;

      if (!isLockCombo) return;
      event.preventDefault();
      event.stopPropagation();
      void lockWorkstation();
    }

    window.addEventListener("keydown", handleLockShortcut, { capture: true });
    return () => {
      window.removeEventListener("keydown", handleLockShortcut, { capture: true });
    };
  }, [status, isIdleLocked, lockWorkstation]);

  if (status === "loading") {
    return (
      <main className="min-h-screen flex items-center justify-center bg-[#f6f7f6] p-6">
        <div className="flex items-center gap-3 rounded-2xl border border-[#e2e7e4] bg-white px-5 py-4 shadow-sm ring-1 ring-slate-900/[0.03]">
          <Loader2
            size={18}
            strokeWidth={2}
            className="animate-spin text-emerald-700"
            aria-hidden="true"
          />
          <span className="text-sm font-medium text-[#4a5854]">Verifying officer session...</span>
        </div>
      </main>
    );
  }

  if (status === "error") {
    return (
      <main className="min-h-screen flex items-center justify-center bg-[#f6f7f6] p-6">
        <section className="w-full max-w-md rounded-2xl border border-[#e2e7e4] bg-white p-6 shadow-sm ring-1 ring-slate-900/[0.03]">
          <div className="mb-5 flex items-start gap-3" role="alert">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-rose-200 bg-rose-50 text-rose-700">
              <AlertCircle size={18} strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-base font-semibold text-[#101917]">
                Unable to verify session
              </h1>
              <p className="mt-1 text-sm text-[#5e6d69]">
                {errorMessage ?? "Cannot reach finance server — retry."}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void retrySession()}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-800 focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:ring-offset-2"
          >
            <RefreshCw size={16} strokeWidth={2} aria-hidden="true" />
            <span>Retry Connection</span>
          </button>
        </section>
      </main>
    );
  }

  if (status === "unauthenticated") {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  if (isIdleLocked) {
    return <IdleLockScreen />;
  }

  return <>{children}</>;
}

export function RequireAdmin({ children }: { children: ReactNode }) {
  const { officer } = useOfficerAuth();

  if (!officer || officer.role !== "FINANCE_ADMIN") {
    return (
      <Navigate
        to="/collect"
        replace
        state={{
          accessDenied: "Finance Admin access is required for that section.",
        }}
      />
    );
  }

  return <>{children}</>;
}
