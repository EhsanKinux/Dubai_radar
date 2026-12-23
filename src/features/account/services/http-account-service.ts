import "server-only";

import type { Problem } from "@/entities/session/services/auth-service";
import type { SessionUser } from "@/entities/session/types";
import * as api from "@/shared/api/generated/account/account";
import type { ProblemDetails, User } from "@/shared/api/generated/model";

import type { AccountService } from "./account-service";

function toProblem(status: number, data: unknown): Problem {
  const problem = (data ?? {}) as Partial<ProblemDetails>;
  return {
    status,
    code: typeof problem.code === "string" ? problem.code : "internal",
    fields: problem.fields ?? undefined,
  };
}

/** Server errors are bugs and throw; anything else is an answer. */
function failure(status: number, data: unknown): { ok: false; problem: Problem } {
  if (status >= 500 && status !== 503) throw new Error(`Backend answered ${status} (${toProblem(status, data).code})`);
  return { ok: false, problem: toProblem(status, data) };
}

const bearer = (token: string) => ({ headers: { Authorization: `Bearer ${token}` } });

const toSessionUser = (user: User): SessionUser => ({
  id: user.id,
  email: user.email,
  name: user.fullName,
  phone: user.phone,
  emailVerified: user.emailVerified,
  role: user.role,
});

/** Empty strings mean "not given" (the forms send one for Google-only accounts). */
const optional = (value: string | undefined) => (value ? value : undefined);

export const httpAccountService: AccountService = {
  async security(token) {
    const res = await api.security(bearer(token));
    if (res.status === 200) return res.data;
    if (res.status === 401) return null;
    throw new Error(`Backend answered ${res.status} to /v1/me/security`);
  },

  async updateProfile(token, input) {
    const res = await api.updateProfile(
      { fullName: input.fullName, phone: input.phone, currentPassword: optional(input.currentPassword) },
      bearer(token),
    );
    return res.status === 200 ? { ok: true, value: toSessionUser(res.data) } : failure(res.status, res.data);
  },

  async changePassword(token, input) {
    const res = await api.changePassword(
      { currentPassword: optional(input.currentPassword), newPassword: input.newPassword },
      bearer(token),
    );
    return res.status === 204 ? { ok: true, value: undefined } : failure(res.status, res.data);
  },

  async requestEmailChange(token, input) {
    const res = await api.requestEmailChange(
      { newEmail: input.newEmail, currentPassword: optional(input.currentPassword) },
      bearer(token),
    );
    return res.status === 202 ? { ok: true, value: undefined } : failure(res.status, res.data);
  },

  async confirmEmailChange(linkToken) {
    const res = await api.confirmEmailChange({ token: linkToken });
    return res.status === 204 ? { ok: true, value: undefined } : failure(res.status, res.data);
  },

  async revokeSession(token, sessionId) {
    const res = await api.revokeSession(sessionId, bearer(token));
    // Already gone counts as done.
    return res.status === 204 || res.status === 404 ? { ok: true, value: undefined } : failure(res.status, res.data);
  },

  async exportData(token) {
    const res = await api._export(bearer(token));
    return res.status === 200 ? { ok: true, value: res.data } : failure(res.status, res.data);
  },

  async deleteAccount(token, input) {
    const res = await api.deleteAccount({ currentPassword: optional(input.currentPassword) }, bearer(token));
    return res.status === 204 ? { ok: true, value: undefined } : failure(res.status, res.data);
  },
};
