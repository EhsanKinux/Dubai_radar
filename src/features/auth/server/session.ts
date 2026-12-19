import "server-only";

import { cookies } from "next/headers";
import { cache } from "react";

import type { SessionUser } from "../types";
import {
  SESSION_COOKIE,
  SESSION_MAX_AGE_SECONDS,
  signSessionToken,
  verifySessionToken,
} from "./session-token";

/**
 * The session is a signed token in an httpOnly cookie: page scripts cannot
 * read it, and it is not kept in localStorage or React state.
 */
export async function createSession(user: SessionUser): Promise<void> {
  const token = await signSessionToken(user);
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

export async function deleteSession(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE);
}

/**
 * The signed-in user, or `null`. Deduplicated per request. Reads cookies, so
 * any component that awaits it must sit inside a <Suspense> boundary to keep
 * the rest of the page in the static shell.
 */
export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const cookieStore = await cookies();
  return verifySessionToken(cookieStore.get(SESSION_COOKIE)?.value);
});
