import type {
  ApiErrorDetail,
  ApiErrorEnvelope,
  ErrorCode,
  PortalLookupRequest,
  PortalLookupResponse,
} from "@csc/shared";

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? "http://localhost:3001").replace(
  /\/+$/,
  ""
);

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

function isErrorEnvelope(payload: unknown): payload is ApiErrorEnvelope {
  if (typeof payload !== "object" || payload === null) return false;
  const err = (payload as { error?: unknown }).error;
  if (typeof err !== "object" || err === null) return false;
  return (
    typeof (err as { code?: unknown }).code === "string" &&
    typeof (err as { message?: unknown }).message === "string"
  );
}

export async function lookupStudentPortalApi(
  input: PortalLookupRequest
): Promise<PortalLookupResponse> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/api/portal/lookup`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
  } catch {
    throw new ApiClientError(
      0,
      "NETWORK_ERROR",
      "Cannot reach portal server right now. Please check your connection and retry."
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
      : "INTERNAL_ERROR";
    const message = isErrorEnvelope(jsonPayload)
      ? jsonPayload.error.message
      : `Request failed with HTTP ${response.status}`;
    const details = isErrorEnvelope(jsonPayload) ? jsonPayload.error.details : undefined;
    throw new ApiClientError(response.status, code, message, details);
  }

  return jsonPayload as PortalLookupResponse;
}
