import "server-only";

import { httpAccountService } from "./http-account-service";

export const accountService = httpAccountService;
export type { AccountService } from "./account-service";
