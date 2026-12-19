import { API_BASE_URL } from "@/lib/api-client";

/**
 * One-click unsubscribe (RFC 8058): mail apps' own Unsubscribe button POSTs here, with the
 * token from the email's List-Unsubscribe header. Forwarded to the API, which checks it.
 */
export async function POST(request: Request): Promise<Response> {
  const token = new URL(request.url).searchParams.get("token") ?? "";
  const response = await fetch(`${API_BASE_URL}/email-preferences/unsubscribe?token=${encodeURIComponent(token)}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{}",
    signal: AbortSignal.timeout(10_000),
  }).catch(() => null);
  if (!response) return new Response("Couldn't reach Servo. Please try again.", { status: 502 });
  return new Response(response.ok ? "You're unsubscribed." : "This unsubscribe link doesn't work.", {
    status: response.ok ? 200 : response.status,
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}

/** Someone opened the one-click address in a browser: show the normal page instead. */
export function GET(request: Request): Response {
  // A relative address: behind a proxy, request.url may carry an internal host name.
  const { search } = new URL(request.url);
  return new Response(null, { status: 303, headers: { Location: `/unsubscribe${search}` } });
}
