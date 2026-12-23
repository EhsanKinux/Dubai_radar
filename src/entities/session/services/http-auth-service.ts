import "server-only";

import * as api from "@/shared/api/generated/auth/auth";
import type { AuthSession, ProblemDetails, User } from "@/shared/api/generated/model";

import type { SessionUser } from "../types";
import type { AuthService, BackendSession, Outcome, Problem } from "./auth-service";

function toSessionUser(user: User): SessionUser {
  return {
    id: user.id,
    email: user.email,
    name: user.fullName,
    phone: user.phone,
    emailVerified: user.emailVerified,
    role: user.role,
  };
}

function toSession(session: AuthSession): BackendSession {
  return { token: session.token, expiresAt: session.expiresAt, user: toSessionUser(session.user) };
}

function toProblem(status: number, data: unknown): Problem {
  const problem = (data ?? {}) as Partial<ProblemDetails>;
  return {
    status,
    code: typeof problem.code === "string" ? problem.code : "internal",
    fields: problem.fields ?? undefined,
  };
}

/**
 * Server errors are bugs, not answers: they throw. `503` is an answer (Google
 * not configured or unreachable, the backend busy) the UI can explain.
 */
function failure(status: number, data: unknown): { ok: false; problem: Problem } {
  if (status >= 500 && status !== 503) throw new Error(`Backend answered ${status} (${toProblem(status, data).code})`);
  return { ok: false, problem: toProblem(status, data) };
}

const bearer = (token: string) => ({ headers: { Authorization: `Bearer ${token}` } });

function done(status: number, data: unknown, success: number): Outcome<void> {
  return status === success ? { ok: true, value: undefined } : failure(status, data);
}

export const httpAuthService: AuthService = {
  async signUp(input) {
    const res = await api.signUp(input);
    return res.status === 201 ? { ok: true, value: toSession(res.data) } : failure(res.status, res.data);
  },

  async signIn(input) {
    const res = await api.signIn(input);
    return res.status === 200 ? { ok: true, value: toSession(res.data) } : failure(res.status, res.data);
  },

  async currentUser(token) {
    const res = await api.me(bearer(token));
    if (res.status === 200) return toSessionUser(res.data);
    if (res.status === 401) return null;
    throw new Error(`Backend answered ${res.status} to /v1/me`);
  },

  async signOut(token) {
    // Already ended (401) is fine: the goal is a session that no longer works.
    const res = await api.signOut(bearer(token));
    if (res.status >= 500) throw new Error(`Backend answered ${res.status} to sign-out`);
  },

  async signOutEverywhere(token) {
    const res = await api.signOutEverywhere(bearer(token));
    if (res.status !== 204 && res.status !== 401) throw new Error(`Backend answered ${res.status}`);
  },

  async sendVerification(token) {
    const res = await api.sendVerification(bearer(token));
    return done(res.status, res.data, 202);
  },

  async verifyEmail(linkToken) {
    const res = await api.verifyEmail({ token: linkToken });
    return done(res.status, res.data, 204);
  },

  async forgotPassword(email) {
    const res = await api.forgotPassword({ email });
    return done(res.status, res.data, 202);
  },

  async resetPassword(linkToken, password) {
    const res = await api.resetPassword({ token: linkToken, password });
    return done(res.status, res.data, 204);
  },

  async googleAuthorize(redirectUri) {
    const res = await api.googleAuthorize({ redirectUri });
    return res.status === 200 ? { ok: true, value: res.data } : failure(res.status, res.data);
  },

  async googleCallback(input) {
    const res = await api.googleCallback(input);
    return res.status === 200 ? { ok: true, value: res.data } : failure(res.status, res.data);
  },

  async googleComplete(signupToken, phone) {
    const res = await api.googleComplete({ signupToken, phone });
    return res.status === 201 ? { ok: true, value: toSession(res.data) } : failure(res.status, res.data);
  },
};
