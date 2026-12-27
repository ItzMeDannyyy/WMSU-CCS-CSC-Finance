import type { AuthOfficer, LoginRequest } from "@csc/shared";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  ApiClientError,
  clearStoredToken,
  getMeApi,
  getStoredToken,
  loginApi,
  logoutApi,
  setStoredToken,
  setUnauthorizedHandler,
} from "../api/client";

type AuthStatus = "loading" | "authenticated" | "unauthenticated" | "error";

interface AuthContextValue {
  officer: AuthOfficer | null;
  status: AuthStatus;
  authNotice: string | null;
  errorMessage: string | null;
  login: (credentials: LoginRequest) => Promise<void>;
  logout: () => Promise<void>;
  retrySession: () => Promise<void>;
  setAuthNotice: (notice: string | null) => void;
  clearNotice: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

interface SessionProbeResult {
  status: AuthStatus;
  officer: AuthOfficer | null;
  notice: string | null;
  errorMessage: string | null;
}

async function probeStoredSession(signal?: AbortSignal): Promise<SessionProbeResult> {
  const token = getStoredToken();
  if (!token) {
    return { status: "unauthenticated", officer: null, notice: null, errorMessage: null };
  }

  try {
    const response = await getMeApi(signal);
    return {
      status: "authenticated",
      officer: response.officer,
      notice: null,
      errorMessage: null,
    };
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      return { status: "loading", officer: null, notice: null, errorMessage: null };
    }
    if (err instanceof ApiClientError && err.status === 401) {
      clearStoredToken();
      const notice =
        err.code === "ACCOUNT_DEACTIVATED"
          ? "Your officer account has been deactivated. Contact a Finance Admin."
          : "Your session has expired. Please sign in again.";
      return { status: "unauthenticated", officer: null, notice, errorMessage: null };
    }
    const message =
      err instanceof ApiClientError
        ? err.message
        : "Cannot reach finance server. Check your connection and retry.";
    return { status: "error", officer: null, notice: null, errorMessage: message };
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>(() =>
    getStoredToken() ? "loading" : "unauthenticated"
  );
  const [officer, setOfficer] = useState<AuthOfficer | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    setUnauthorizedHandler((code, message) => {
      setOfficer(null);
      setStatus("unauthenticated");
      setErrorMessage(null);
      setAuthNotice(
        code === "ACCOUNT_DEACTIVATED"
          ? "Your officer account has been deactivated. Contact a Finance Admin."
          : message || "Your session has expired. Please sign in again."
      );
    });
    return () => {
      setUnauthorizedHandler(null);
    };
  }, []);

  useEffect(() => {
    if (!getStoredToken()) {
      return;
    }
    const controller = new AbortController();
    void probeStoredSession(controller.signal).then((result) => {
      if (controller.signal.aborted) return;
      setStatus(result.status);
      setOfficer(result.officer);
      setAuthNotice(result.notice);
      setErrorMessage(result.errorMessage);
    });
    return () => {
      controller.abort();
    };
  }, []);

  const retrySession = useCallback(async () => {
    setStatus("loading");
    setErrorMessage(null);
    const result = await probeStoredSession();
    setStatus(result.status);
    setOfficer(result.officer);
    setAuthNotice(result.notice);
    setErrorMessage(result.errorMessage);
  }, []);

  const login = useCallback(async (credentials: LoginRequest) => {
    const response = await loginApi(credentials);
    setStoredToken(response.token);
    setOfficer({
      ...response.officer,
      isActive: true,
    });
    setStatus("authenticated");
    setAuthNotice(null);
    setErrorMessage(null);
  }, []);

  const logout = useCallback(async () => {
    try {
      if (getStoredToken()) {
        await logoutApi();
      }
    } catch {
      // Clear local session regardless of network/expiry error during logout
    } finally {
      clearStoredToken();
      setOfficer(null);
      setStatus("unauthenticated");
      setErrorMessage(null);
      setAuthNotice(null);
    }
  }, []);

  const clearNotice = useCallback(() => {
    setAuthNotice(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      officer,
      status,
      authNotice,
      errorMessage,
      login,
      logout,
      retrySession,
      setAuthNotice,
      clearNotice,
    }),
    [officer, status, authNotice, errorMessage, login, logout, retrySession, clearNotice]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useOfficerAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useOfficerAuth must be used within AuthProvider");
  }
  return ctx;
}
