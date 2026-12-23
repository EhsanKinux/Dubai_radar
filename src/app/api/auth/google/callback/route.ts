import { timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";

import {
  GOOGLE_FLOW_COOKIE,
  GOOGLE_SIGNUP_COOKIE,
  GOOGLE_SIGNUP_MAX_AGE_SECONDS,
  authCookieOptions,
} from "@/entities/session/lib/cookies";
import { createSession, takeReturnTo } from "@/entities/session/server/session";
import { authService } from "@/entities/session/services";
import { authErrors, decodeFlow, googleOriginPath, googleRedirectUri } from "@/features/auth/lib/google";
import { authQuery, routes } from "@/shared/config/routes";

function sameState(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

/**
 * Google sends the person back here. The state must match the cookie set when
 * they left (CSRF); the backend swaps the code for their identity. New people
 * go on to add a phone number unless they typed one before choosing Google.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const cookieStore = await cookies();
  const flow = decodeFlow(cookieStore.get(GOOGLE_FLOW_COOKIE)?.value);
  cookieStore.delete(GOOGLE_FLOW_COOKIE);

  const back = flow ? googleOriginPath(flow.origin) : routes.signIn;
  // Annotated so TypeScript knows it never returns.
  const fail: (reason?: string) => never = (reason = authErrors.google) =>
    redirect(`${back}?${authQuery.error}=${reason}`);

  const code = params.get("code");
  const state = params.get("state");
  // `error` is set when the person cancels at Google.
  if (!flow || !code || !state || params.has("error") || !sameState(state, flow.state)) fail();

  let outcome;
  try {
    outcome = await authService.googleCallback({
      code,
      codeVerifier: flow.codeVerifier,
      redirectUri: googleRedirectUri(request.nextUrl.origin),
      phone: flow.phone,
    });
  } catch (error) {
    console.error("Finishing Google sign-in failed", error);
    fail(authErrors.googleUnavailable);
  }
  if (!outcome.ok) {
    fail(outcome.problem.status === 503 ? authErrors.googleUnavailable : authErrors.google);
  }

  const result = outcome.value;
  if (result.status === "signedIn") {
    await createSession(result.session.token);
    redirect(await takeReturnTo());
  }

  cookieStore.set(GOOGLE_SIGNUP_COOKIE, result.signupToken, {
    ...authCookieOptions,
    maxAge: GOOGLE_SIGNUP_MAX_AGE_SECONDS,
  });
  const reason =
    result.phoneError === "auth.phone_taken"
      ? authErrors.phoneTaken
      : result.phoneError
        ? authErrors.phoneInvalid
        : null;
  redirect(reason ? `${routes.googlePhone}?${authQuery.error}=${reason}` : routes.googlePhone);
}
