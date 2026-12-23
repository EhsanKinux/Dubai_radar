import { routes } from "@/shared/config/routes";

/** Which page started a Google sign-in, so failures go back there. */
export type GoogleOrigin = "sign-in" | "sign-up";

export const googleOriginPath = (origin: GoogleOrigin) =>
  origin === "sign-up" ? routes.signUp : routes.signIn;

/** Values of `?error=` on the auth pages. */
export const authErrors = {
  google: "google",
  googleUnavailable: "google_unavailable",
  phoneTaken: "phone_taken",
  phoneInvalid: "phone_invalid",
} as const;

/** Must match one of the backend's `GOOGLE_REDIRECT_URIS` exactly. */
export function googleRedirectUri(requestOrigin: string): string {
  const site = process.env.NEXT_PUBLIC_SITE_URL || requestOrigin;
  return new URL(routes.api.googleCallback, site).toString();
}

/** Kept in an httpOnly cookie while the person is at Google. */
export interface GoogleFlow {
  state: string;
  codeVerifier: string;
  origin: GoogleOrigin;
  /** Phone typed on the sign-up form before choosing Google. */
  phone?: string;
}

export function encodeFlow(flow: GoogleFlow): string {
  return Buffer.from(JSON.stringify(flow)).toString("base64url");
}

export function decodeFlow(value: string | undefined): GoogleFlow | null {
  if (!value) return null;
  try {
    const flow = JSON.parse(Buffer.from(value, "base64url").toString("utf8")) as Partial<GoogleFlow>;
    if (typeof flow.state !== "string" || typeof flow.codeVerifier !== "string") return null;
    return {
      state: flow.state,
      codeVerifier: flow.codeVerifier,
      origin: flow.origin === "sign-up" ? "sign-up" : "sign-in",
      phone: typeof flow.phone === "string" ? flow.phone : undefined,
    };
  } catch {
    return null;
  }
}
