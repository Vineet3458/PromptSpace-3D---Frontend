export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:4000";

export class ApiClientError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = code;
  }

  get isOfflineOrDbUnavailable(): boolean {
    return this.status === 0 || this.status === 503;
  }

  get isUnauthorized(): boolean {
    return this.status === 401;
  }
}

/** Shared JSON fetch helper configured to include HttpOnly session cookies. */
export async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        ...init?.headers
      }
    });
  } catch (error) {
    throw new ApiClientError(
      0,
      "NETWORK_ERROR",
      error instanceof Error ? error.message : "Backend API is unreachable."
    );
  }

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    body = null;
  }

  if (!response.ok) {
    const errObj =
      typeof body === "object" &&
      body !== null &&
      "error" in body &&
      typeof (body as { error?: unknown }).error === "object" &&
      (body as { error?: unknown }).error !== null
        ? (body as { error: { code?: string; message?: string } }).error
        : null;

    throw new ApiClientError(
      response.status,
      errObj?.code ?? `HTTP_${response.status}`,
      errObj?.message ?? `Request failed with HTTP ${response.status}.`
    );
  }

  return body as T;
}
