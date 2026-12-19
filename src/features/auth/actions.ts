"use server";

import { redirect } from "next/navigation";
import { z } from "zod";

import { routes } from "@/config/routes";
import { messages } from "@/i18n";

import { signInSchema, signUpSchema, type SignInValues, type SignUpValues } from "./schemas";
import { createSession, deleteSession } from "./server/session";
import { authService } from "./services";
import type { ActionError } from "./types";

const errors = messages.auth.errors;

/** Server Actions are public endpoints: never trust the argument's type. */
function invalidInput<Field extends string>(error: z.ZodError): ActionError<Field> {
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

export async function signInAction(
  input: SignInValues,
): Promise<ActionError<keyof SignInValues> | undefined> {
  const parsed = signInSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed.error);

  let user;
  try {
    const result = await authService.signIn(parsed.data);
    // One message for both "no such account" and "wrong password".
    if (!result.ok) return { code: "invalid_credentials", message: errors.invalidCredentials };
    user = result.user;
  } catch (error) {
    console.error("Sign-in failed", error);
    return { code: "unknown", message: errors.unknown };
  }

  await createSession(user);
  redirect(routes.home);
}

export async function signUpAction(
  input: SignUpValues,
): Promise<ActionError<keyof SignUpValues> | undefined> {
  const parsed = signUpSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed.error);

  let user;
  try {
    const result = await authService.signUp(parsed.data);
    if (!result.ok) {
      return {
        code: "email_taken",
        message: errors.emailTaken,
        fieldErrors: { email: errors.emailTaken },
      };
    }
    user = result.user;
  } catch (error) {
    console.error("Sign-up failed", error);
    return { code: "unknown", message: errors.unknown };
  }

  await createSession(user);
  redirect(routes.home);
}

export async function signOutAction(): Promise<void> {
  await deleteSession();
  redirect(routes.home);
}
