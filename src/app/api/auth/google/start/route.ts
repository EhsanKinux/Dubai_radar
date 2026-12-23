import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";

import {
  GOOGLE_FLOW_COOKIE,
  GOOGLE_FLOW_MAX_AGE_SECONDS,
  authCookieOptions,
} from "@/entities/session/lib/cookies";
import { authService } from "@/entities/session/services";
import {
  authErrors,
  encodeFlow,
  googleOriginPath,
  googleRedirectUri,
  type GoogleOrigin,
} from "@/features/auth/lib/google";
import { authQuery } from "@/shared/config/routes";
import { siteConfig } from "@/shared/config/site";

const MAX_PHONE_LENGTH = 32;

/**
 * Starts Google sign-in. A POST from the Google button, so the phone number
 * typed on the sign-up form never appears in a URL. The backend builds the
 * Google URL (PKCE); state and verifier wait in an httpOnly cookie.
 */
export async function POST(request: NextRequest) {
  // Only our own pages may start a sign-in. They come from the public address; the
  // one the server has for itself is another, once it runs behind a reverse proxy.
  const origin = request.headers.get("origin");
  const ours = [request.nextUrl.origin, new URL(siteConfig.url).origin];
  if (origin && !ours.includes(origin)) return new Response(null, { status: 403 });

  const form = await request.formData();
  const from: GoogleOrigin = form.get("from") === "sign-up" ? "sign-up" : "sign-in";
  const rawPhone = form.get("phone");
  const phone =
    typeof rawPhone === "string" && rawPhone.trim() && rawPhone.length <= MAX_PHONE_LENGTH
      ? rawPhone.trim()
      : undefined;

  let result;
  try {
    result = await authService.googleAuthorize(googleRedirectUri(request.nextUrl.origin));
  } catch (error) {
    console.error("Starting Google sign-in failed", error);
  }
  if (!result?.ok) redirect(`${googleOriginPath(from)}?${authQuery.error}=${authErrors.googleUnavailable}`);

  const { state, codeVerifier, authorizationUrl } = result.value;
  const cookieStore = await cookies();
  cookieStore.set(GOOGLE_FLOW_COOKIE, encodeFlow({ state, codeVerifier, origin: from, phone }), {
    ...authCookieOptions,
    maxAge: GOOGLE_FLOW_MAX_AGE_SECONDS,
  });
  redirect(authorizationUrl);
}
