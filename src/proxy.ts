import { NextResponse, type NextRequest } from "next/server";

import { routes } from "@/config/routes";
import { SESSION_COOKIE, verifySessionToken } from "@/features/auth/server/session-token";

/**
 * Sends people who are already signed in away from the sign-in and sign-up
 * pages. This is a convenience redirect, not access control: anything that
 * must be protected checks the session where the data is read.
 */
export async function proxy(request: NextRequest) {
  const user = await verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value);
  if (user) return NextResponse.redirect(new URL(routes.home, request.url));
  return NextResponse.next();
}

export const config = {
  // Must be static literals. Keep in step with `guestOnlyRoutes`.
  matcher: ["/sign-in", "/sign-up"],
};
