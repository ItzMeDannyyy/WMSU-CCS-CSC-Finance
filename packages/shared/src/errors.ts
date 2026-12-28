export type ErrorCode =
  | "VALIDATION_ERROR"
  | "UNAUTHORIZED"
  | "ACCOUNT_DEACTIVATED"
  | "STUDENT_LOOKUP_FAILED"
  | "FORBIDDEN"
  | "PASSWORD_CONFIRMATION_REQUIRED"
  | "INVALID_CONFIRMATION_PASSWORD"
  | "SESSION_LOCKED"
  | "NOT_FOUND"
  | "DUPLICATE_PAYMENT"
  | "CONFLICT"
  | "PAYLOAD_TOO_LARGE"
  | "RATE_LIMITED"
  | "INTERNAL_ERROR";

export interface ApiErrorDetail {
  field: string;
  issue: string;
}

export interface ApiErrorEnvelope {
  error: {
    code: ErrorCode;
    message: string;
    details?: ApiErrorDetail[];
  };
}

export interface HealthResponse {
  ok: true;
  db: "connected";
  serverTimeUtc: string;
}
