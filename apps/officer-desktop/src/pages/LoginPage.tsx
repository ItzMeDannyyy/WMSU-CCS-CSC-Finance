import {
  AlertCircle,
  ClipboardCheck,
  Eye,
  EyeOff,
  Loader2,
  LogIn,
  ReceiptText,
  ShieldCheck,
  X,
} from "lucide-react";
import { useState, type FormEvent } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { ApiClientError } from "../api/client";
import { toast } from "@/hooks/use-toast";
import { useOfficerAuth } from "../hooks/useOfficerAuth";

interface FieldErrors {
  username?: string;
  password?: string;
}

export function LoginPage() {
  const { status, authNotice, clearNotice, login } = useOfficerAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isPending, setIsPending] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [authError, setAuthError] = useState<string | null>(null);
  const [networkError, setNetworkError] = useState<string | null>(null);

  if (status === "authenticated") {
    return <Navigate to="/collect" replace />;
  }

  const fromPath =
    (location.state as { from?: string } | null)?.from &&
    (location.state as { from?: string } | null)?.from !== "/login"
      ? (location.state as { from: string }).from
      : "/collect";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isPending) return;

    clearNotice();
    setAuthError(null);
    setNetworkError(null);

    const trimmedUsername = username.trim();
    const localErrors: FieldErrors = {};
    if (trimmedUsername.length === 0) {
      localErrors.username = "School email or username is required";
    }
    if (password.length === 0) {
      localErrors.password = "Password is required";
    }

    if (localErrors.username || localErrors.password) {
      setFieldErrors(localErrors);
      return;
    }

    setFieldErrors({});
    setIsPending(true);

    try {
      const loggedIn = await login({ username: trimmedUsername, password });
      toast({
        variant: "success",
        title: "Signed in",
        description: `Welcome back, ${loggedIn.fullName}.`,
      });
      navigate(fromPath, { replace: true });
    } catch (err) {
      if (err instanceof ApiClientError) {
        if (err.code === "NETWORK_ERROR" || err.status >= 500) {
          setNetworkError("Cannot reach finance server — retry");
        } else if (err.code === "VALIDATION_ERROR" && err.details) {
          const mapped: FieldErrors = {};
          for (const detail of err.details) {
            if (detail.field === "username") mapped.username = detail.issue;
            if (detail.field === "password") mapped.password = detail.issue;
          }
          setFieldErrors(mapped);
          if (!mapped.username && !mapped.password) {
            setAuthError(err.message);
          }
        } else {
          setAuthError(err.message);
        }
      } else {
        setNetworkError("Cannot reach finance server — retry");
      }
    } finally {
      setIsPending(false);
    }
  }

  return (
    <div className="min-h-screen grid lg:grid-cols-12 bg-[#f6f7f6] text-[#101917]">
      <aside className="hidden lg:flex lg:col-span-5 flex-col justify-between bg-[#0e1b18] p-10 xl:p-14 text-white border-r border-[#1e332d]">
        <div className="flex items-center gap-3">
          <img
            src="/ccs-logo.svg"
            alt="WMSU CCS Logo"
            className="h-11 w-11 shrink-0 rounded-full"
          />
          <div>
            <p className="text-sm font-semibold tracking-tight text-white">WMSU-CCS CSC</p>
            <p className="text-xs text-emerald-100/60">Finance &amp; Fee Audit System</p>
          </div>
        </div>

        <div className="space-y-8 max-w-md">
          <div className="space-y-3">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-emerald-300/80">
              Officer Desktop Workspace
            </p>
            <h1 className="text-3xl font-semibold tracking-tight leading-tight text-white">
              Exact-centavo fee collection &amp; transparent council auditing.
            </h1>
            <p className="text-sm leading-relaxed text-slate-300/85">
              Purpose-built for College of Computing Studies Student Council treasurers and
              authorized collectors.
            </p>
          </div>

          <ul className="space-y-4">
            <li className="flex items-start gap-3">
              <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-emerald-500/25 bg-emerald-500/10 text-emerald-300">
                <ShieldCheck size={16} strokeWidth={1.75} aria-hidden="true" />
              </div>
              <div>
                <p className="text-sm font-medium text-white">Role-scoped access</p>
                <p className="text-xs text-slate-400">
                  Separate Collector and Finance Admin privileges with instant session revocation.
                </p>
              </div>
            </li>
            <li className="flex items-start gap-3">
              <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-emerald-500/25 bg-emerald-500/10 text-emerald-300">
                <ReceiptText size={16} strokeWidth={1.75} aria-hidden="true" />
              </div>
              <div>
                <p className="text-sm font-medium text-white">Sequential control slips</p>
                <p className="text-xs text-slate-400">
                  System-generated control numbers and frozen fee snapshots on every payment.
                </p>
              </div>
            </li>
            <li className="flex items-start gap-3">
              <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-emerald-500/25 bg-emerald-500/10 text-emerald-300">
                <ClipboardCheck size={16} strokeWidth={1.75} aria-hidden="true" />
              </div>
              <div>
                <p className="text-sm font-medium text-white">Append-only audit trail</p>
                <p className="text-xs text-slate-400">
                  Non-destructive voiding and live per-fee, per-officer reconciliation.
                </p>
              </div>
            </li>
          </ul>
        </div>

        <p className="text-xs text-slate-400/80">
          Western Mindanao State University · College of Computing Studies
        </p>
      </aside>

      <main className="lg:col-span-7 flex items-center justify-center p-5 sm:p-10">
        <div className="w-full max-w-md space-y-5 animate-[fade-up_180ms_ease-out]">
          <div className="flex items-center gap-3 lg:hidden">
            <img
              src="/ccs-logo.svg"
              alt="WMSU CCS Logo"
              className="h-11 w-11 shrink-0 rounded-full"
            />
            <div>
              <p className="text-base font-semibold tracking-tight text-[#101917]">
                WMSU-CCS CSC Finance
              </p>
              <p className="text-xs text-[#5e6d69]">Officer Desktop Sign-In</p>
            </div>
          </div>

          {networkError && (
            <div
              role="alert"
              className="flex items-start justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
            >
              <div className="flex items-start gap-2">
                <AlertCircle
                  size={18}
                  strokeWidth={1.75}
                  className="mt-0.5 shrink-0"
                  aria-hidden="true"
                />
                <span>{networkError}</span>
              </div>
              <button
                type="button"
                aria-label="Dismiss network error"
                onClick={() => setNetworkError(null)}
                className="rounded p-0.5 text-rose-700 hover:bg-rose-100 focus:outline-none focus:ring-2 focus:ring-rose-700"
              >
                <X size={15} strokeWidth={2} aria-hidden="true" />
              </button>
            </div>
          )}

          <section className="rounded-2xl border border-[#e2e7e4] bg-white p-7 sm:p-8 shadow-sm ring-1 ring-slate-900/[0.03]">
            <div className="mb-6 space-y-1.5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-emerald-700">
                Authorized Sign-In
              </p>
              <h2 className="text-xl font-semibold tracking-tight text-[#101917]">
                Sign in to your officer account
              </h2>
              <p className="text-sm text-[#5e6d69]">
                Enter your school email or username and password to open the finance workspace.
              </p>
            </div>

            {authNotice && (
              <div
                role="status"
                className="mb-5 flex items-start justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-sm text-amber-900"
              >
                <span>{authNotice}</span>
                <button
                  type="button"
                  aria-label="Dismiss notice"
                  onClick={clearNotice}
                  className="rounded p-0.5 text-amber-800 hover:bg-amber-100 focus:outline-none focus:ring-2 focus:ring-amber-700"
                >
                  <X size={14} strokeWidth={2} aria-hidden="true" />
                </button>
              </div>
            )}

            {authError && (
              <div
                role="alert"
                className="mb-5 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800"
              >
                <AlertCircle
                  size={16}
                  strokeWidth={2}
                  className="mt-0.5 shrink-0"
                  aria-hidden="true"
                />
                <span>{authError}</span>
              </div>
            )}

            <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-4">
              <div>
                <label
                  htmlFor="officer-username"
                  className="mb-1.5 block text-sm font-medium text-[#101917]"
                >
                  Officer School Email or Username
                </label>
                <input
                  id="officer-username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  disabled={isPending}
                  placeholder="e.g. hz202300349@wmsu.edu.ph"
                  aria-invalid={Boolean(fieldErrors.username)}
                  aria-describedby={fieldErrors.username ? "username-error" : undefined}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#101917] placeholder:text-slate-400 transition focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20 disabled:bg-slate-50 disabled:text-slate-500"
                />
                {fieldErrors.username && (
                  <p id="username-error" className="mt-1.5 text-xs font-medium text-rose-700">
                    {fieldErrors.username}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="officer-password"
                  className="mb-1.5 block text-sm font-medium text-[#101917]"
                >
                  Password
                </label>
                <div className="relative">
                  <input
                    id="officer-password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={isPending}
                    placeholder="Enter your password"
                    aria-invalid={Boolean(fieldErrors.password)}
                    aria-describedby={fieldErrors.password ? "password-error" : undefined}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 pr-11 text-sm text-[#101917] placeholder:text-slate-400 transition focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20 disabled:bg-slate-50 disabled:text-slate-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute inset-y-1 right-1 flex items-center rounded-md px-2.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-700"
                  >
                    {showPassword ? (
                      <EyeOff size={16} strokeWidth={2} aria-hidden="true" />
                    ) : (
                      <Eye size={16} strokeWidth={2} aria-hidden="true" />
                    )}
                  </button>
                </div>
                {fieldErrors.password && (
                  <p id="password-error" className="mt-1.5 text-xs font-medium text-rose-700">
                    {fieldErrors.password}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={isPending}
                className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-800 focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isPending ? (
                  <Loader2 size={16} strokeWidth={2} className="animate-spin" aria-hidden="true" />
                ) : (
                  <LogIn size={16} strokeWidth={2} aria-hidden="true" />
                )}
                <span>{isPending ? "Signing in..." : "Sign In"}</span>
              </button>
            </form>
          </section>

          <p className="text-center text-xs text-[#5e6d69]">
            Authorized WMSU College of Computing Studies Student Council officers only.
          </p>
        </div>
      </main>
    </div>
  );
}
