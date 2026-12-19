import type { ApiErrorResponse, ApiResponse } from "@servo/contracts";

const PUBLIC_API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001/api";

/**
 * Browsers use the public URL (in production just "/api" behind the proxy). The Next.js
 * server can't call a relative URL and is usually on a private network with the API,
 * so it uses API_INTERNAL_URL (read at runtime, e.g. "http://api:3001/api").
 */
export const API_BASE_URL =
  typeof window === "undefined" ? (process.env.API_INTERNAL_URL ?? PUBLIC_API_URL) : PUBLIC_API_URL;

/**
 * A browser-facing API address for links people open directly (downloads, calendar feeds).
 * Absolute when `origin` is given, as calendar apps need; else as configured (maybe "/api/...").
 */
export function publicApiUrl(path: string, origin?: string): string {
  const url = `${PUBLIC_API_URL}${path}`;
  return origin ? new URL(url, origin).toString() : url;
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

type QueryValue = string | number | boolean | null | undefined;

/** Builds "?a=1&b=2" from an object, skipping empty values. */
export function toQueryString(params: Record<string, QueryValue>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") continue;
    search.set(key, String(value));
  }
  const query = search.toString();
  return query ? `?${query}` : "";
}

/** Fetches JSON from the Servo API, sending the auth cookie, and unwraps the `data` envelope. */
export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      credentials: "include",
      headers: {
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...init.headers,
      },
    });
  } catch {
    throw new ApiError("Can't reach the Servo server. Please try again.", 0, "NETWORK_ERROR");
  }

  const body = (await response.json().catch(() => null)) as ApiResponse<T> | ApiErrorResponse | null;

  if (!response.ok || !body || !body.success) {
    const error = body && !body.success ? body : null;
    throw new ApiError(
      error?.message ?? `Request failed with status ${response.status}.`,
      response.status,
      error?.code,
      error?.details,
    );
  }

  return body.data as T;
}
