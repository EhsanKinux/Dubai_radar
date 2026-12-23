import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";

import { routes } from "@/shared/config/routes";

import {
  RETURN_TO_COOKIE,
  SESSION_COOKIE,
  SESSION_MAX_AGE_SECONDS,
  authCookieOptions,
} from "../lib/cookies";
import { safeReturnTo } from "../lib/return-to";
import { authService } from "../services";
import type { SessionUser } from "../types";

/**
 * The session is the backend's opaque token in an httpOnly cookie (ADR-017):
 * page scripts cannot read it, and only its hash exists in the database. The
 * backend decides whether it is still valid on every request.
 */
export async function createSession(token: string): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, { ...authCookieOptions, maxAge: SESSION_MAX_AGE_SECONDS });
}

export async function getSessionToken(): Promise<string | undefined> {
  const cookieStore = await cookies();
  return cookieStore.get(SESSION_COOKIE)?.value;
}

export async function deleteSession(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE);
}

/**
 * The signed-in user, or `null`. Asks the backend once per request. Reads
 * cookies, so any component that awaits it must sit inside a <Suspense>
 * boundary to keep the rest of the page in the static shell.
 */
export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const token = await getSessionToken();
  return token ? authService.currentUser(token) : null;
});

/**
 * The signed-in user, or a redirect to sign-in that clears the dead cookie
 * and comes back to `returnTo` afterwards.
 */
export async function requireUser(returnTo: string): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) redirect(`${routes.api.sessionEnded}?next=${encodeURIComponent(returnTo)}`);
  return user;
}

/** Where to go after signing in; the cookie is used up. Actions and route handlers only. */
export async function takeReturnTo(): Promise<string> {
  const cookieStore = await cookies();
  const value = cookieStore.get(RETURN_TO_COOKIE)?.value;
  if (value) cookieStore.delete(RETURN_TO_COOKIE);
  return safeReturnTo(value);
}
