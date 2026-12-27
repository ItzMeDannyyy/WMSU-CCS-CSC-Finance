import { AlertCircle, Loader2, RefreshCw } from "lucide-react";
import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useOfficerAuth } from "../hooks/useOfficerAuth";

export function RequireAuth({ children }: { children: ReactNode }) {
  const { status, errorMessage, retrySession } = useOfficerAuth();
  const location = useLocation();

  if (status === "loading") {
    return (
      <main className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
        <div className="flex items-center gap-3 rounded-lg border border-slate-200 bg-white px-5 py-4 shadow-sm">
          <Loader2 size={18} strokeWidth={2} className="animate-spin text-emerald-700" aria-hidden="true" />
          <span className="text-sm font-medium text-slate-700">Verifying officer session...</span>
        </div>
      </main>
    );
  }

  if (status === "error") {
    return (
      <main className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
        <section className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-start gap-3 mb-5" role="alert">
            <AlertCircle
              size={20}
              strokeWidth={1.75}
              className="mt-0.5 shrink-0 text-rose-700"
              aria-hidden="true"
            />
            <div>
              <h1 className="text-base font-semibold text-slate-900">
                Unable to verify session
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                {errorMessage ?? "Cannot reach finance server — retry."}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void retrySession()}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:ring-offset-2"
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
