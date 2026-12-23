import "server-only";

import type { AuthService } from "./auth-service";
import { httpAuthService } from "./http-auth-service";

/** The one place that chooses the auth implementation: the Rust backend (ADR-017). */
export const authService: AuthService = httpAuthService;
