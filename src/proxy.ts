import { NextResponse, type NextRequest } from "next/server";

import { GOOGLE_SIGNUP_COOKIE, SESSION_COOKIE } from "@/entities/session/lib/cookies";
import { safeReturnTo } from "@/entities/session/lib/return-to";
import {
  authGate,
  authQuery,
  guestOnlyRoutes,
  isUnder,
  membersOnlyRoutes,
  routes,
} from "@/shared/config/routes";

/**
 * Optimistic routing on the session cookie's presence (no backend call):
 *
 * - Members-only pages send people without a session to sign-up. Where they
 *   were going stands in the address, not in a cookie: most of these requests
 *   are links that Next.js asks for in advance, and the last of them would win
 *   (ADR-030).
 * - Sign-in and sign-up send people who have one to that page, or home.
 *
 * This is not access control. Each members-only page checks the session with
 * the backend (`AuthGate`), and the backend checks it again for every API call.
 */
export function proxy(request: NextRequest) {
  const { pathname, search, searchParams } = request.nextUrl;
  const hasSession = request.cookies.has(SESSION_COOKIE);

  if (isUnder(pathname, membersOnlyRoutes) && !hasSession) {
    return NextResponse.redirect(
      new URL(authGate(routes.signUp, `${pathname}${search}`), request.url),
    );
  }

  if ((guestOnlyRoutes as readonly string[]).includes(pathname)) {
    if (hasSession) {
      const wanted = safeReturnTo(searchParams.get(authQuery.next));
      return NextResponse.redirect(new URL(wanted, request.url));
    }
    // The phone step only makes sense in the middle of a Google sign-up.
    if (pathname === routes.googlePhone && !request.cookies.has(GOOGLE_SIGNUP_COOKIE)) {
      return NextResponse.redirect(new URL(routes.signUp, request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  // Must be static literals. Keep in step with `guestOnlyRoutes` and `membersOnlyRoutes`.
  matcher: [
    "/sign-in",
    "/sign-up",
    "/sign-up/phone",
    "/saved",
    "/profile/:path*",
    "/plus",
    "/properties/:path*",
    "/buildings/:path*",
    "/districts/:path*",
  ],
};
