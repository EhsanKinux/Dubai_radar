import "server-only";
import { cache } from "react";

import { getSessionToken } from "@/entities/session/server/session";
import type { AccountSecurity } from "@/shared/api/generated/model";

import { accountService } from "../services";

/** Sign-in methods and devices, asked once per request. `null` when signed out. */
export const getAccountSecurity = cache(async (): Promise<AccountSecurity | null> => {
  const token = await getSessionToken();
  return token ? accountService.security(token) : null;
});
