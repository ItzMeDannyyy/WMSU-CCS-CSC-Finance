import { formatManilaDateTime, type HealthResponse } from "@csc/shared";
import { AlertCircle, CheckCircle2, GraduationCap, Loader2, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

type HealthState =
  | { status: "loading" }
  | { status: "connected"; data: HealthResponse }
  | { status: "error"; message: string };

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? "http://localhost:3001").replace(
  /\/+$/,
  ""
);

async function fetchApiHealth(signal?: AbortSignal): Promise<HealthState> {
  try {
    const response = await fetch(`${API_BASE_URL}/api/health`, { signal });
    if (!response.ok) {
      return {
        status: "error",
        message: `API responded with HTTP ${response.status}`,
      };
    }
    const data = (await response.json()) as HealthResponse;
    return { status: "connected", data };
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      return { status: "loading" };
    }
    return {
      status: "error",
      message: "Cannot reach portal API server. Please try again later.",
    };
  }
}

export function App() {
  const [health, setHealth] = useState<HealthState>({ status: "loading" });

  const checkHealth = useCallback(async () => {
    setHealth({ status: "loading" });
    const next = await fetchApiHealth();
    setHealth(next);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void fetchApiHealth(controller.signal).then((next) => {
      if (!controller.signal.aborted) {
        setHealth(next);
      }
    });
    return () => {
      controller.abort();
    };
  }, []);

  return (
    <main className="min-h-screen flex items-center justify-center bg-slate-50 px-4 py-8">
      <section className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-3 mb-5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200">
            <GraduationCap className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-lg font-semibold tracking-tight text-slate-900">
              WMSU-CCS CSC Portal
            </h1>
            <p className="text-xs text-slate-600">Student Fee Status Lookup</p>
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 mb-5">
          <div className="text-xs font-medium uppercase tracking-wider text-slate-500 mb-2">
            Service Status
          </div>

          {health.status === "loading" && (
            <div className="flex items-center gap-2 text-sm text-slate-700">
              <Loader2 className="h-4 w-4 animate-spin text-slate-500" aria-hidden="true" />
              <span>Checking portal connection...</span>
            </div>
          )}

          {health.status === "connected" && (
            <div className="space-y-1 text-sm">
              <div className="flex items-center gap-2 font-medium text-emerald-700">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>Online (Database: {health.data.db})</span>
              </div>
              <p className="text-xs text-slate-600">
                Updated (PHT): {formatManilaDateTime(health.data.serverTimeUtc)}
              </p>
            </div>
          )}

          {health.status === "error" && (
            <div className="flex items-start gap-2 text-sm text-rose-700" role="alert">
              <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" aria-hidden="true" />
              <span>{health.message}</span>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => void checkHealth()}
          disabled={health.status === "loading"}
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <RefreshCw
            className={`h-4 w-4 ${health.status === "loading" ? "animate-spin" : ""}`}
            aria-hidden="true"
          />
          <span>Retry Connection</span>
        </button>
      </section>
    </main>
  );
}
