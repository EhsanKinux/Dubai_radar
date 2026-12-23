import { isUnder, membersOnlyRoutes, routes } from "@/shared/config/routes";

import { RETURN_TO_COOKIE, RETURN_TO_MAX_AGE_SECONDS } from "./cookies";

/** Stands for this app while an address is read. No website can have this name. */
const HERE = "http://here.invalid";

/** The address as a browser follows it, with dots, backslashes and escapes worked out. */
function read(path: string): URL | null {
  try {
    return new URL(path, HERE);
  } catch {
    return null;
  }
}

/**
 * A path we may send someone back to after signing in: one of our own
 * members-only pages, never another site. Anything else becomes home.
 *
 * Anyone can write such an address into a link, so it is read first and checked
 * then: "/saved/..//elsewhere.com" begins like one of our pages and leads away.
 */
export function safeReturnTo(value: string | undefined | null): string {
  const url = value?.startsWith("/") ? read(value) : null;
  if (url?.origin !== HERE || !isUnder(url.pathname, membersOnlyRoutes)) return routes.home;
  return url.pathname + url.search;
}

/**
 * Remembers where to go after signing in. In a cookie, because the way there
 * can lead through Google, or through an email about a forgotten password.
 */
export function rememberReturnTo(wanted: string): void {
  const secure = window.location.protocol === "https:" ? "; secure" : "";
  document.cookie = `${RETURN_TO_COOKIE}=${encodeURIComponent(safeReturnTo(wanted))}; path=/; max-age=${RETURN_TO_MAX_AGE_SECONDS}; samesite=lax${secure}`;
}
