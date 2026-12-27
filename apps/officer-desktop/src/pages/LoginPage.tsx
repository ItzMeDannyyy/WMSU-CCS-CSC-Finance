import {
  AlertCircle,
  Eye,
  EyeOff,
  Loader2,
  LogIn,
  ShieldCheck,
  X,
} from "lucide-react";
import { useState, type FormEvent } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { ApiClientError } from "../api/client";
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
      localErrors.username = "Username is required";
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
      await login({ username: trimmedUsername, password });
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
    <main className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
      <div className="w-full max-w-md space-y-4">
        {networkError && (
          <div
            role="alert"
            className="flex items-start justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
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

        <section className="rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
          <div className="flex items-center gap-3 mb-7">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-emerald-700 text-white">
              <ShieldCheck size={22} strokeWidth={1.9} aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-xl font-semibold tracking-tight text-slate-900">
                WMSU-CCS CSC Finance
              </h1>
              <p className="text-sm text-slate-600">Officer Desktop Sign-In</p>
            </div>
          </div>

          {authNotice && (
            <div
              role="status"
              className="mb-5 flex items-start justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-sm text-amber-900"
            >
              <span>{authNotice}</span>
              <button
                type="button"
                aria-label="Dismiss notice"
                onClick={clearNotice}
                className="rounded p-0.5 text-amber-800 hover:bg-amber-100"
              >
                <X size={14} strokeWidth={2} aria-hidden="true" />
              </button>
            </div>
          )}

          {authError && (
            <div
              role="alert"
              className="mb-5 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800"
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
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                Officer Username
              </label>
              <input
                id="officer-username"
                name="username"
                type="text"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                disabled={isPending}
                placeholder="e.g. csc_treasurer"
                aria-invalid={Boolean(fieldErrors.username)}
                aria-describedby={fieldErrors.username ? "username-error" : undefined}
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20 disabled:bg-slate-50 disabled:text-slate-500"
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
                className="block text-sm font-medium text-slate-700 mb-1.5"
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
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 pr-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20 disabled:bg-slate-50 disabled:text-slate-500"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-500 hover:text-slate-700 focus:outline-none"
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
              className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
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

        <p className="text-center text-xs text-slate-500">
          Authorized WMSU College of Computing Studies Student Council officers only.
        </p>
      </div>
    </main>
  );
}
