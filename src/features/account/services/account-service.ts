import type { Outcome } from "@/entities/session/services/auth-service";
import type { SessionUser } from "@/entities/session/types";
import type { AccountExport, AccountSecurity } from "@/shared/api/generated/model";

/**
 * The signed-in person's own account (backend Phase 2, ADR-019). Every call
 * takes the session token. Network failures throw; answers the person can
 * act on come back as `{ ok: false }`.
 */
export interface AccountService {
  security(token: string): Promise<AccountSecurity | null>;
  updateProfile(
    token: string,
    input: { fullName?: string; phone?: string; currentPassword?: string },
  ): Promise<Outcome<SessionUser>>;
  changePassword(token: string, input: { currentPassword?: string; newPassword: string }): Promise<Outcome<void>>;
  requestEmailChange(token: string, input: { newEmail: string; currentPassword?: string }): Promise<Outcome<void>>;
  confirmEmailChange(linkToken: string): Promise<Outcome<void>>;
  revokeSession(token: string, sessionId: string): Promise<Outcome<void>>;
  exportData(token: string): Promise<Outcome<AccountExport>>;
  deleteAccount(token: string, input: { currentPassword?: string }): Promise<Outcome<void>>;
}
