import type {
  ApiErrorDetail,
  ApiErrorEnvelope,
  AuditLogsResponse,
  AuditSummaryResponse,
  AuditSummarySlipResponse,
  AuthMeResponse,
  CreateFeeRequest,
  CreateOfficerRequest,
  CreatePaymentsRequest,
  CreatePaymentsResponse,
  CreateStudentRequest,
  ErrorCode,
  FeeResponse,
  ImportStudentsRequest,
  ImportStudentsResponse,
  ListFeesResponse,
  ListOfficersResponse,
  ListStudentsResponse,
  LoginRequest,
  LoginResponse,
  LogoutResponse,
  OfficerResponse,
  SessionLockResponse,
  StudentResponse,
  StudentSlipResponse,
  UnlockSessionRequest,
  UpdateFeeRequest,
  UpdateOfficerRequest,
  UpdateStudentRequest,
  VerifyAdminPasswordRequest,
  VerifyAdminPasswordResponse,
  VerifyFeeCreatePasswordRequest,
  VerifyFeeCreatePasswordResponse,
  VoidPaymentRequest,
  VoidPaymentResponse,
} from "@csc/shared";

export const TOKEN_STORAGE_KEY = "csc_officer_token";
export const IDLE_LOCK_STORAGE_KEY = "csc_officer_idle_locked";

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? "http://localhost:3001").replace(
  /\/+$/,
  ""
);

export function getStoredToken(): string | null {
  try {
    return window.localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string): void {
  try {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function getStoredIdleLocked(): boolean {
  try {
    return window.localStorage.getItem(IDLE_LOCK_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

export function setStoredIdleLocked(locked: boolean): void {
  try {
    if (locked) {
      window.localStorage.setItem(IDLE_LOCK_STORAGE_KEY, "1");
    } else {
      window.localStorage.removeItem(IDLE_LOCK_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function clearStoredIdleLocked(): void {
  setStoredIdleLocked(false);
}

export function clearStoredToken(): void {
  try {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    window.localStorage.removeItem(IDLE_LOCK_STORAGE_KEY);
  } catch {
    // Ignore storage errors cleanly
  }
}

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: ErrorCode | "NETWORK_ERROR";
  public readonly details?: ApiErrorDetail[];

  constructor(
    status: number,
    code: ErrorCode | "NETWORK_ERROR",
    message: string,
    details?: ApiErrorDetail[]
  ) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

type UnauthorizedHandler = (code: ErrorCode, message: string) => void;
type SessionLockedHandler = () => void;

let unauthorizedHandler: UnauthorizedHandler | null = null;
let sessionLockedHandler: SessionLockedHandler | null = null;

export function setUnauthorizedHandler(handler: UnauthorizedHandler | null): void {
  unauthorizedHandler = handler;
}

export function setSessionLockedHandler(handler: SessionLockedHandler | null): void {
  sessionLockedHandler = handler;
}

function isErrorEnvelope(payload: unknown): payload is ApiErrorEnvelope {
  if (typeof payload !== "object" || payload === null) return false;
  const err = (payload as { error?: unknown }).error;
  if (typeof err !== "object" || err === null) return false;
  return (
    typeof (err as { code?: unknown }).code === "string" &&
    typeof (err as { message?: unknown }).message === "string"
  );
}

export interface ApiRequestOptions {
  method?: "GET" | "POST" | "PATCH";
  body?: unknown;
  skipAuth?: boolean;
  skipUnauthorizedRedirect?: boolean;
  signal?: AbortSignal;
}

export async function apiRequest<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const {
    method = "GET",
    body,
    skipAuth = false,
    skipUnauthorizedRedirect = false,
    signal,
  } = options;

  const headers: Record<string, string> = {};
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  if (!skipAuth) {
    const token = getStoredToken();
    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      throw err;
    }
    throw new ApiClientError(
      0,
      "NETWORK_ERROR",
      "Cannot reach finance server. Check your connection and retry."
    );
  }

  let jsonPayload: unknown = null;
  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    try {
      jsonPayload = await response.json();
    } catch {
      jsonPayload = null;
    }
  }

  if (!response.ok) {
    const code: ErrorCode = isErrorEnvelope(jsonPayload)
      ? jsonPayload.error.code
      : response.status === 401
        ? "UNAUTHORIZED"
        : "INTERNAL_ERROR";
    const message = isErrorEnvelope(jsonPayload)
      ? jsonPayload.error.message
      : `Request failed with HTTP ${response.status}`;
    const details = isErrorEnvelope(jsonPayload) ? jsonPayload.error.details : undefined;

    if (response.status === 401 && !skipUnauthorizedRedirect) {
      clearStoredToken();
      if (unauthorizedHandler) {
        unauthorizedHandler(code, message);
      }
    }

    if (response.status === 423 && code === "SESSION_LOCKED") {
      setStoredIdleLocked(true);
      if (sessionLockedHandler) {
        sessionLockedHandler();
      }
    }

    throw new ApiClientError(response.status, code, message, details);
  }

  return jsonPayload as T;
}

export function loginApi(input: LoginRequest): Promise<LoginResponse> {
  return apiRequest<LoginResponse>("/api/auth/login", {
    method: "POST",
    body: input,
    skipAuth: true,
    skipUnauthorizedRedirect: true,
  });
}

export function getMeApi(signal?: AbortSignal): Promise<AuthMeResponse> {
  return apiRequest<AuthMeResponse>("/api/auth/me", {
    skipUnauthorizedRedirect: true,
    signal,
  });
}

export function logoutApi(): Promise<LogoutResponse> {
  return apiRequest<LogoutResponse>("/api/auth/logout", {
    method: "POST",
    skipUnauthorizedRedirect: true,
  });
}

export function lockSessionApi(): Promise<SessionLockResponse> {
  return apiRequest<SessionLockResponse>("/api/auth/lock", {
    method: "POST",
  });
}

export function unlockSessionApi(input: UnlockSessionRequest): Promise<SessionLockResponse> {
  return apiRequest<SessionLockResponse>("/api/auth/unlock", {
    method: "POST",
    body: input,
    skipUnauthorizedRedirect: true,
  });
}

export function listOfficersApi(signal?: AbortSignal): Promise<ListOfficersResponse> {
  return apiRequest<ListOfficersResponse>("/api/officers", { signal });
}

export function createOfficerApi(input: CreateOfficerRequest): Promise<OfficerResponse> {
  return apiRequest<OfficerResponse>("/api/officers", {
    method: "POST",
    body: input,
  });
}

export function updateOfficerApi(
  id: string,
  input: UpdateOfficerRequest
): Promise<OfficerResponse> {
  return apiRequest<OfficerResponse>(`/api/officers/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: input,
  });
}

export function listFeesApi(
  options: { academicPeriod?: string; includeInactive?: boolean } = {},
  signal?: AbortSignal
): Promise<ListFeesResponse> {
  const params = new URLSearchParams();
  if (options.academicPeriod) params.set("academicPeriod", options.academicPeriod);
  if (options.includeInactive !== undefined) {
    params.set("includeInactive", String(options.includeInactive));
  }
  const qs = params.toString();
  return apiRequest<ListFeesResponse>(`/api/fees${qs ? `?${qs}` : ""}`, { signal });
}

export function createFeeApi(input: CreateFeeRequest): Promise<FeeResponse> {
  return apiRequest<FeeResponse>("/api/fees", {
    method: "POST",
    body: input,
  });
}

export function verifyAdminPasswordApi(
  input: VerifyAdminPasswordRequest
): Promise<VerifyAdminPasswordResponse> {
  return apiRequest<VerifyAdminPasswordResponse>("/api/auth/verify-password", {
    method: "POST",
    body: input,
  });
}

export function verifyFeeCreatePasswordApi(
  input: VerifyFeeCreatePasswordRequest
): Promise<VerifyFeeCreatePasswordResponse> {
  return apiRequest<VerifyFeeCreatePasswordResponse>("/api/fees/verify-password", {
    method: "POST",
    body: input,
  });
}

export function updateFeeApi(id: string, input: UpdateFeeRequest): Promise<FeeResponse> {
  return apiRequest<FeeResponse>(`/api/fees/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: input,
  });
}

export function listStudentsApi(
  options: { q?: string; academicPeriod?: string; limit?: number; offset?: number } = {},
  signal?: AbortSignal
): Promise<ListStudentsResponse> {
  const params = new URLSearchParams();
  if (options.q) params.set("q", options.q);
  if (options.academicPeriod) params.set("academicPeriod", options.academicPeriod);
  if (options.limit !== undefined) params.set("limit", String(options.limit));
  if (options.offset !== undefined) params.set("offset", String(options.offset));
  const qs = params.toString();
  return apiRequest<ListStudentsResponse>(`/api/students${qs ? `?${qs}` : ""}`, { signal });
}

export function createStudentApi(input: CreateStudentRequest): Promise<StudentResponse> {
  return apiRequest<StudentResponse>("/api/students", {
    method: "POST",
    body: input,
  });
}

export function updateStudentApi(
  id: string,
  input: UpdateStudentRequest
): Promise<StudentResponse> {
  return apiRequest<StudentResponse>(`/api/students/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: input,
  });
}

export function importStudentsCsvApi(
  input: ImportStudentsRequest
): Promise<ImportStudentsResponse> {
  return apiRequest<ImportStudentsResponse>("/api/students/import", {
    method: "POST",
    body: input,
  });
}

export function recordPaymentsApi(input: CreatePaymentsRequest): Promise<CreatePaymentsResponse> {
  return apiRequest<CreatePaymentsResponse>("/api/payments", {
    method: "POST",
    body: input,
  });
}

export function voidPaymentApi(
  paymentId: string,
  input: VoidPaymentRequest
): Promise<VoidPaymentResponse> {
  return apiRequest<VoidPaymentResponse>(`/api/payments/${encodeURIComponent(paymentId)}/void`, {
    method: "POST",
    body: input,
  });
}

export function getAuditSummaryApi(
  options: {
    academicPeriod?: string;
    from?: string;
    to?: string;
    feeCategoryId?: string;
    officerId?: string;
  } = {},
  signal?: AbortSignal
): Promise<AuditSummaryResponse> {
  const params = new URLSearchParams();
  if (options.academicPeriod) params.set("academicPeriod", options.academicPeriod);
  if (options.from) params.set("from", options.from);
  if (options.to) params.set("to", options.to);
  if (options.feeCategoryId) params.set("feeCategoryId", options.feeCategoryId);
  if (options.officerId) params.set("officerId", options.officerId);
  const qs = params.toString();
  return apiRequest<AuditSummaryResponse>(`/api/audit/summary${qs ? `?${qs}` : ""}`, { signal });
}

export function getAuditLogsApi(
  options: { eventType?: string; limit?: number; offset?: number } = {},
  signal?: AbortSignal
): Promise<AuditLogsResponse> {
  const params = new URLSearchParams();
  if (options.eventType) params.set("eventType", options.eventType);
  if (options.limit !== undefined) params.set("limit", String(options.limit));
  if (options.offset !== undefined) params.set("offset", String(options.offset));
  const qs = params.toString();
  return apiRequest<AuditLogsResponse>(`/api/audit/logs${qs ? `?${qs}` : ""}`, { signal });
}

export function getStudentSlipApi(
  studentUuid: string,
  options: { academicPeriod?: string; batchId?: string } = {},
  signal?: AbortSignal
): Promise<StudentSlipResponse> {
  const params = new URLSearchParams();
  if (options.academicPeriod) params.set("academicPeriod", options.academicPeriod);
  if (options.batchId) params.set("batchId", options.batchId);
  const qs = params.toString();
  return apiRequest<StudentSlipResponse>(
    `/api/slips/student/${encodeURIComponent(studentUuid)}${qs ? `?${qs}` : ""}`,
    { signal }
  );
}

export function getAuditSummarySlipApi(
  options: {
    academicPeriod?: string;
    from?: string;
    to?: string;
    feeCategoryId?: string;
    officerId?: string;
  } = {},
  signal?: AbortSignal
): Promise<AuditSummarySlipResponse> {
  const params = new URLSearchParams();
  if (options.academicPeriod) params.set("academicPeriod", options.academicPeriod);
  if (options.from) params.set("from", options.from);
  if (options.to) params.set("to", options.to);
  if (options.feeCategoryId) params.set("feeCategoryId", options.feeCategoryId);
  if (options.officerId) params.set("officerId", options.officerId);
  const qs = params.toString();
  return apiRequest<AuditSummarySlipResponse>(`/api/slips/audit-summary${qs ? `?${qs}` : ""}`, {
    signal,
  });
}
