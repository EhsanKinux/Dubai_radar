import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";

import { SESSION_COOKIE } from "@/entities/session/lib/cookies";
import { safeReturnTo } from "@/entities/session/lib/return-to";
import { authService } from "@/entities/session/services";
import { authGate, authQuery, routes } from "@/shared/config/routes";

/**
 * A members-only page found no live session: forget the dead cookie and ask
 * the person to sign in (or sign up if they never had one). The page they
 * wanted goes along in the address. A route handler because Server Components
 * cannot change cookies.
 *
 * It asks the backend once more before it ends anything. The router can still
 * remember this redirect from before someone signed in, and a link from
 * elsewhere can lead here: neither may sign out a person with a live session.
 */
export async function GET(request: NextRequest) {
  const wanted = safeReturnTo(request.nextUrl.searchParams.get(authQuery.next));
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) redirect(authGate(routes.signUp, wanted));

  // Without an answer the page's own finding counts: the session has ended.
  const user = await authService.currentUser(token).catch(() => null);
  if (user) redirect(wanted);

  cookieStore.delete(SESSION_COOKIE);
  redirect(authGate(routes.signIn, wanted));
}
