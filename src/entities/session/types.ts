export type UserRole = "user" | "agent" | "admin";

/** The signed-in person, as the backend reports them. No secrets. */
export interface SessionUser {
  id: string;
  email: string;
  name: string;
  /** UAE mobile in E.164 (`+9715XXXXXXXX`). */
  phone: string;
  emailVerified: boolean;
  role: UserRole;
}

export type AuthErrorCode =
  | "invalid_input"
  | "invalid_credentials"
  | "email_taken"
  | "phone_taken"
  | "link_invalid"
  | "rate_limited"
  | "unknown";

/**
 * What an auth Server Action returns when it fails. On success the action
 * redirects (or returns nothing), so nothing is returned.
 */
export interface ActionError<Field extends string = string> {
  code: AuthErrorCode;
  /** Shown above the submit button when no field is to blame. */
  message: string;
  /** Messages to show under specific fields. */
  fieldErrors?: Partial<Record<Field, string>>;
}
