/**
 * Cookie names and lifetimes of the auth flow. No `server-only` and no
 * `next/headers` here: `src/proxy.ts` uses this file too.
 */

/** The backend's opaque session token (ADR-017). httpOnly. */
export const SESSION_COOKIE = "dr_session";
/** The backend ends a session 90 days after sign-in at the latest. */
export const SESSION_MAX_AGE_SECONDS = 90 * 24 * 60 * 60;

/**
 * Where to go after signing in. The only one of these that the page writes
 * itself (`return-to.ts`); it is checked again before anyone is sent there.
 */
export const RETURN_TO_COOKIE = "dr_return_to";
export const RETURN_TO_MAX_AGE_SECONDS = 30 * 60;

/** Google sign-in in progress: OAuth state, PKCE verifier and the phone typed first. */
export const GOOGLE_FLOW_COOKIE = "dr_google_flow";
export const GOOGLE_FLOW_MAX_AGE_SECONDS = 10 * 60;

/** A new Google user who still has to add a phone number. */
export const GOOGLE_SIGNUP_COOKIE = "dr_google_signup";
export const GOOGLE_SIGNUP_MAX_AGE_SECONDS = 30 * 60;

export const authCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/",
} as const;
