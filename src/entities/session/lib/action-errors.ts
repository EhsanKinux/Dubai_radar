import "server-only";
import type { z } from "zod";

import { messages } from "@/shared/i18n";

import type { Problem } from "../services/auth-service";
import type { ActionError } from "../types";

const errors = messages.auth.errors;

/** Server Actions are public endpoints: never trust the argument's type. */
export function invalidInput<Field extends string>(error: z.ZodError): ActionError<Field> {
  const fieldErrors: Partial<Record<string, string>> = {};
  for (const issue of error.issues) {
    const field = issue.path[0];
    if (typeof field === "string") fieldErrors[field] ??= issue.message;
  }
  return {
    code: "invalid_input",
    message: errors.invalidInput,
    fieldErrors: fieldErrors as Partial<Record<Field, string>>,
  };
}

/** Our own wording for the fields the backend may name. */
const fieldMessages: Record<string, string> = {
  fullName: errors.fullNameRequired,
  email: errors.emailInvalid,
  phone: errors.phoneInvalid,
  password: errors.passwordTooShort,
  newPassword: errors.passwordTooShort,
  newEmail: errors.emailInvalid,
  currentPassword: errors.passwordRequired,
};

/**
 * Turns a backend problem into what the form shows. Backend wording is not
 * shown: the codes are stable, the copy lives in `i18n`.
 */
export function fromProblem<Field extends string>(problem: Problem): ActionError<Field> {
  const named = Object.keys(problem.fields ?? {});
  const pick = (byField: (field: string) => string) =>
    Object.fromEntries(named.map((field) => [field, byField(field)])) as Partial<Record<Field, string>>;

  switch (problem.code) {
    case "auth.email_taken":
    case "auth.phone_taken": {
      const phone = problem.code === "auth.phone_taken";
      // The backend names every taken field; fall back to the code's own.
      const fields = named.length ? named : [phone ? "phone" : "email"];
      const byField: Record<string, string> = {
        phone: errors.phoneTaken,
        email: errors.emailTaken,
        newEmail: errors.emailInUse,
      };
      const fieldErrors = Object.fromEntries(
        fields.map((field) => [field, byField[field] ?? errors.emailTaken]),
      ) as Partial<Record<Field, string>>;
      return { code: phone ? "phone_taken" : "email_taken", message: errors.invalidInput, fieldErrors };
    }
    case "validation.failed":
      return {
        code: "invalid_input",
        message: errors.invalidInput,
        fieldErrors: pick((field) => fieldMessages[field] ?? errors.invalidInput),
      };
    case "auth.invalid_credentials":
      // Account changes name the field (the current password); sign-in does not.
      return named.length
        ? { code: "invalid_credentials", message: errors.wrongPassword, fieldErrors: pick(() => errors.wrongPassword) }
        : { code: "invalid_credentials", message: errors.invalidCredentials };
    case "auth.token_invalid_or_expired":
      return { code: "link_invalid", message: errors.linkInvalid };
    case "rate_limited":
      return { code: "rate_limited", message: errors.rateLimited };
    default:
      return { code: "unknown", message: errors.unknown };
  }
}

export const unknownError = (): ActionError<never> => ({ code: "unknown", message: errors.unknown });

