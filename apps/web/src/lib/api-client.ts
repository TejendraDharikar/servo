import type { ApiErrorResponse, ApiResponse } from "@servo/contracts";
import { serverAwake } from "./server-wake";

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

const IN_BROWSER = typeof window !== "undefined";
/** While the API wakes up, pages show without its data sooner than waiting for it. */
const SERVER_TIMEOUT = 10_000;
/** A browser request open this long makes us check whether the API is waking up. */
const SLOW_REQUEST = 5_000;

/** No answer from the API itself: it can't be reached, or its host answered in its place. */
function isAsleep(error: unknown): boolean {
  return error instanceof ApiError && (error.code === "NETWORK_ERROR" || error.code === "SERVER_ASLEEP");
}

/**
 * Fetches JSON from the Servo API, sending the auth cookie, and unwraps the `data` envelope.
 *
 * In the browser, reading something while the API is asleep waits for it to wake and then asks
 * again. Anything that changes data is never sent twice: it fails, and the person decides.
 */
export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  if (!IN_BROWSER) return request<T>(path, { signal: AbortSignal.timeout(SERVER_TIMEOUT), ...init });

  // Photos can take a while on a slow connection: that says nothing about the API.
  const upload = init.body instanceof Blob;
  const slow = upload ? undefined : setTimeout(() => void serverAwake(), SLOW_REQUEST);
  try {
    return await request<T>(path, init);
  } catch (error) {
    if (!isAsleep(error) || !navigator.onLine) throw error;
    const waking = serverAwake();
    if ((init.method ?? "GET") !== "GET" || (await waking) === "down") throw error;
    return await request<T>(path, init);
  } finally {
    clearTimeout(slow);
  }
}

async function request<T>(path: string, init: RequestInit): Promise<T> {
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

  // The API always answers in JSON, so these came from its host.
  if (!body && [429, 502, 503, 504].includes(response.status)) {
    throw new ApiError("Servo is waking up. Please try again in a minute.", response.status, "SERVER_ASLEEP");
  }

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
