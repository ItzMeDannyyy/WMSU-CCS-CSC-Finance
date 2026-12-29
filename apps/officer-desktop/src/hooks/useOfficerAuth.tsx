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
  clearStoredIdleLocked,
  clearStoredToken,
  getMeApi,
  getStoredIdleLocked,
  getStoredToken,
  lockSessionApi,
  loginApi,
  logoutApi,
  setSessionLockedHandler,
  setStoredIdleLocked,
  setStoredToken,
  setUnauthorizedHandler,
  unlockSessionApi,
} from "../api/client";

type AuthStatus = "loading" | "authenticated" | "unauthenticated" | "error";

interface AuthContextValue {
  officer: AuthOfficer | null;
  status: AuthStatus;
  isIdleLocked: boolean;
  lockedAtUtc: string | null;
  authNotice: string | null;
  errorMessage: string | null;
  login: (credentials: LoginRequest) => Promise<AuthOfficer>;
  logout: () => Promise<void>;
  lockWorkstation: () => Promise<void>;
  unlockWorkstation: (password: string) => Promise<void>;
  retrySession: () => Promise<void>;
  setAuthNotice: (notice: string | null) => void;
  clearNotice: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

interface SessionProbeResult {
  status: AuthStatus;
  officer: AuthOfficer | null;
  isLocked: boolean;
  lockedAtUtc: string | null;
  notice: string | null;
  errorMessage: string | null;
}

async function probeStoredSession(signal?: AbortSignal): Promise<SessionProbeResult> {
  const token = getStoredToken();
  if (!token) {
    return {
      status: "unauthenticated",
      officer: null,
      isLocked: false,
      lockedAtUtc: null,
      notice: null,
      errorMessage: null,
    };
  }

  try {
    const response = await getMeApi(signal);
    setStoredIdleLocked(response.isLocked);
    return {
      status: "authenticated",
      officer: response.officer,
      isLocked: response.isLocked,
      lockedAtUtc: response.lockedAtUtc,
      notice: null,
      errorMessage: null,
    };
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      return {
        status: "loading",
        officer: null,
        isLocked: getStoredIdleLocked(),
        lockedAtUtc: null,
        notice: null,
        errorMessage: null,
      };
    }
    if (err instanceof ApiClientError && err.status === 401) {
      clearStoredToken();
      const notice =
        err.code === "ACCOUNT_DEACTIVATED"
          ? "Your officer account has been deactivated. Contact a Finance Admin."
          : "Your session has expired. Please sign in again.";
      return {
        status: "unauthenticated",
        officer: null,
        isLocked: false,
        lockedAtUtc: null,
        notice,
        errorMessage: null,
      };
    }
    const message =
      err instanceof ApiClientError
        ? err.message
        : "Cannot reach finance server. Check your connection and retry.";
    return {
      status: "error",
      officer: null,
      isLocked: getStoredIdleLocked(),
      lockedAtUtc: null,
      notice: null,
      errorMessage: message,
    };
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>(() =>
    getStoredToken() ? "loading" : "unauthenticated"
  );
  const [officer, setOfficer] = useState<AuthOfficer | null>(null);
  const [isIdleLocked, setIsIdleLocked] = useState<boolean>(() =>
    Boolean(getStoredToken() && getStoredIdleLocked())
  );
  const [lockedAtUtc, setLockedAtUtc] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    setUnauthorizedHandler((code, message) => {
      setOfficer(null);
      setIsIdleLocked(false);
      setLockedAtUtc(null);
      setStatus("unauthenticated");
      setErrorMessage(null);
      setAuthNotice(
        code === "ACCOUNT_DEACTIVATED"
          ? "Your officer account has been deactivated. Contact a Finance Admin."
          : message || "Your session has expired. Please sign in again."
      );
    });
    setSessionLockedHandler(() => {
      setIsIdleLocked(true);
    });
    return () => {
      setUnauthorizedHandler(null);
      setSessionLockedHandler(null);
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
      setIsIdleLocked(result.isLocked);
      setLockedAtUtc(result.lockedAtUtc);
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
    setIsIdleLocked(result.isLocked);
    setLockedAtUtc(result.lockedAtUtc);
    setAuthNotice(result.notice);
    setErrorMessage(result.errorMessage);
  }, []);

  const login = useCallback(async (credentials: LoginRequest): Promise<AuthOfficer> => {
    const response = await loginApi(credentials);
    const nextOfficer: AuthOfficer = {
      ...response.officer,
      isActive: true,
    };
    setStoredToken(response.token);
    clearStoredIdleLocked();
    setOfficer(nextOfficer);
    setIsIdleLocked(false);
    setLockedAtUtc(null);
    setStatus("authenticated");
    setAuthNotice(null);
    setErrorMessage(null);
    return nextOfficer;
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
      setIsIdleLocked(false);
      setLockedAtUtc(null);
      setStatus("unauthenticated");
      setErrorMessage(null);
      setAuthNotice(null);
    }
  }, []);

  const lockWorkstation = useCallback(async () => {
    if (!getStoredToken()) return;
    setStoredIdleLocked(true);
    setIsIdleLocked(true);
    try {
      const response = await lockSessionApi();
      setLockedAtUtc(response.lockedAtUtc);
    } catch {
      // Keep client locked locally even if the network call momentarily fails
    }
  }, []);

  const unlockWorkstation = useCallback(async (password: string) => {
    await unlockSessionApi({ password });
    clearStoredIdleLocked();
    setIsIdleLocked(false);
    setLockedAtUtc(null);
  }, []);

  const clearNotice = useCallback(() => {
    setAuthNotice(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      officer,
      status,
      isIdleLocked,
      lockedAtUtc,
      authNotice,
      errorMessage,
      login,
      logout,
      lockWorkstation,
      unlockWorkstation,
      retrySession,
      setAuthNotice,
      clearNotice,
    }),
    [
      officer,
      status,
      isIdleLocked,
      lockedAtUtc,
      authNotice,
      errorMessage,
      login,
      logout,
      lockWorkstation,
      unlockWorkstation,
      retrySession,
      clearNotice,
    ]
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
