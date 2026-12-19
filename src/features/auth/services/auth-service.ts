import type { SignInValues, SignUpValues } from "../schemas";
import type { SessionUser } from "../types";

export type AuthResult =
  | { ok: true; user: SessionUser }
  | { ok: false; code: "invalid_credentials" | "email_taken" };

/**
 * The boundary between this app and whatever verifies identities. Today that
 * is the in-memory mock; when the backend exists, an HTTP adapter built on
 * the Orval-generated client implements the same interface and nothing above
 * this file changes (docs/DECISIONS.md, ADR-004).
 */
export interface AuthService {
  signIn(input: SignInValues): Promise<AuthResult>;
  signUp(input: SignUpValues): Promise<AuthResult>;
}
