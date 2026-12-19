import "server-only";

import type { AuthService } from "./auth-service";
import { mockAuthService } from "./mock-auth-service";

/** The one place that chooses the auth implementation. */
export const authService: AuthService = mockAuthService;
