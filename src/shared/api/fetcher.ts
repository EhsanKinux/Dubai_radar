import "server-only";
import { headers as requestHeaders } from "next/headers";
import { connection } from "next/server";

/**
 * The one function every generated API call goes through (Orval mutator).
 *
 * Server-only: the backend is called from the Next.js server, never from the
 * browser (ADR-017). It adds the internal key that proves the caller is this
 * server and, when there is an incoming request, the end user's IP and
 * browser so the backend can rate-limit and audit per person. It returns
 * `{ data, status, headers }`, the shape the generated functions are typed
 * with. Errors are problem+json bodies with a stable `code`.
 */

/** Longest a backend call may take before it is aborted. */
const TIMEOUT_MS = 10_000;

function backendUrl(): string {
  const url = process.env.DR_API_URL;
  if (!url) throw new Error("DR_API_URL is not set. See .env.example.");
  return url;
}

/**
 * The visitor's address. The right-most `X-Forwarded-For` entry is the one
 * added by the closest proxy (Next.js itself in development, the load
 * balancer in production); entries to its left are whatever the browser
 * sent and cannot be trusted.
 */
async function visitor(): Promise<{ ip?: string; userAgent?: string }> {
  try {
    // Live data: never run ahead of the request, where the clock is not allowed.
    await connection();
    const incoming = await requestHeaders();
    const forwarded = incoming.get("x-forwarded-for")?.split(",").at(-1)?.trim();
    return {
      ip: forwarded || incoming.get("x-real-ip") || undefined,
      userAgent: incoming.get("user-agent") ?? undefined,
    };
  } catch {
    // Outside a request (build time, scripts): nothing to forward.
    return {};
  }
}

export async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set("Accept", "application/json, application/problem+json");
  const key = process.env.DR_INTERNAL_API_KEY;
  if (key) headers.set("X-Internal-Key", key);
  const { ip, userAgent } = await visitor();
  if (ip && !headers.has("X-Client-IP")) headers.set("X-Client-IP", ip);
  if (userAgent && !headers.has("User-Agent")) headers.set("User-Agent", userAgent);

  const response = await fetch(new URL(path, backendUrl()), {
    ...options,
    headers,
    cache: "no-store",
    signal: options.signal ?? AbortSignal.timeout(TIMEOUT_MS),
  });

  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.includes("vector-tile")) {
    return { data: await response.arrayBuffer(), status: response.status, headers: response.headers } as T;
  }
  const text = response.status === 204 ? "" : await response.text();
  const data: unknown = text && contentType.includes("json") ? JSON.parse(text) : text || undefined;

  return { data, status: response.status, headers: response.headers } as T;
}
