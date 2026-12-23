import type { GoogleAuthorization, GoogleCallbackResult } from "@/shared/api/generated/model";

import type { SignInValues, SignUpValues } from "../schemas";
import type { SessionUser } from "../types";

/** A new session from the backend. The token goes in the httpOnly cookie. */
export interface BackendSession {
  token: string;
  expiresAt: string;
  user: SessionUser;
}

/** The parts of a backend problem+json the app acts on. */
export interface Problem {
  status: number;
  /** Stable backend code, e.g. `auth.phone_taken` (backend docs/API_ERRORS.md). */
  code: string;
  fields?: Record<string, string>;
}

export type Outcome<T> = { ok: true; value: T } | { ok: false; problem: Problem };

/**
 * The boundary between this app and the backend (ADR-004, ADR-017). The HTTP
 * adapter implements it with the Orval-generated client. Network failures
 * throw; answers the person can act on come back as `{ ok: false }`.
 */
export interface AuthService {
  signUp(input: SignUpValues): Promise<Outcome<BackendSession>>;
  signIn(input: SignInValues): Promise<Outcome<BackendSession>>;
  /** `null` when the token is missing, ended or expired. */
  currentUser(token: string): Promise<SessionUser | null>;
  signOut(token: string): Promise<void>;
  signOutEverywhere(token: string): Promise<void>;
  sendVerification(token: string): Promise<Outcome<void>>;
  verifyEmail(linkToken: string): Promise<Outcome<void>>;
  forgotPassword(email: string): Promise<Outcome<void>>;
  resetPassword(linkToken: string, password: string): Promise<Outcome<void>>;
  googleAuthorize(redirectUri: string): Promise<Outcome<GoogleAuthorization>>;
  googleCallback(input: {
    code: string;
    codeVerifier: string;
    redirectUri: string;
    phone?: string;
  }): Promise<Outcome<GoogleCallbackResult>>;
  googleComplete(signupToken: string, phone: string): Promise<Outcome<BackendSession>>;
}
