"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { fromProblem, invalidInput, unknownError } from "@/entities/session/lib/action-errors";
import { GOOGLE_SIGNUP_COOKIE } from "@/entities/session/lib/cookies";
import {
  forgotPasswordSchema,
  googlePhoneSchema,
  resetPasswordSchema,
  signInSchema,
  signUpSchema,
  type ForgotPasswordValues,
  type GooglePhoneValues,
  type ResetPasswordValues,
  type SignInValues,
  type SignUpValues,
} from "@/entities/session/schemas";
import { createSession, deleteSession, takeReturnTo } from "@/entities/session/server/session";
import { authService } from "@/entities/session/services";
import type { ActionError } from "@/entities/session/types";
import { messages } from "@/shared/i18n";

export async function signInAction(
  input: SignInValues,
): Promise<ActionError<keyof SignInValues> | undefined> {
  const parsed = signInSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed.error);

  let token;
  try {
    const result = await authService.signIn(parsed.data);
    if (!result.ok) return fromProblem(result.problem);
    token = result.value.token;
  } catch (error) {
    console.error("Sign-in failed", error);
    return unknownError();
  }

  await createSession(token);
  redirect(await takeReturnTo());
}

export async function signUpAction(
  input: SignUpValues,
): Promise<ActionError<keyof SignUpValues> | undefined> {
  const parsed = signUpSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed.error);

  let token;
  try {
    const result = await authService.signUp(parsed.data);
    if (!result.ok) return fromProblem(result.problem);
    token = result.value.token;
  } catch (error) {
    console.error("Sign-up failed", error);
    return unknownError();
  }

  await createSession(token);
  redirect(await takeReturnTo());
}

/** Finishes a Google sign-up once the new person has added their phone. */
export async function completeGoogleSignUpAction(
  input: GooglePhoneValues,
): Promise<ActionError<keyof GooglePhoneValues> | undefined> {
  const parsed = googlePhoneSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed.error);

  const cookieStore = await cookies();
  const signupToken = cookieStore.get(GOOGLE_SIGNUP_COOKIE)?.value;
  if (!signupToken) return { code: "link_invalid", message: messages.auth.googlePhone.expired };

  let token;
  try {
    const result = await authService.googleComplete(signupToken, parsed.data.phone);
    if (!result.ok) {
      if (result.problem.code === "auth.token_invalid_or_expired") {
        cookieStore.delete(GOOGLE_SIGNUP_COOKIE);
        return { code: "link_invalid", message: messages.auth.googlePhone.expired };
      }
      return fromProblem(result.problem);
    }
    token = result.value.token;
  } catch (error) {
    console.error("Google sign-up failed", error);
    return unknownError();
  }

  cookieStore.delete(GOOGLE_SIGNUP_COOKIE);
  await createSession(token);
  redirect(await takeReturnTo());
}

export async function verifyEmailAction(linkToken: string): Promise<ActionError | undefined> {
  if (typeof linkToken !== "string" || linkToken.length === 0 || linkToken.length > 128) {
    return { code: "link_invalid", message: messages.auth.errors.linkInvalid };
  }
  try {
    const result = await authService.verifyEmail(linkToken);
    return result.ok ? undefined : fromProblem(result.problem);
  } catch (error) {
    console.error("Email verification failed", error);
    return unknownError();
  }
}

/** Succeeds for any well-formed address: the answer never says whether an account exists. */
export async function forgotPasswordAction(
  input: ForgotPasswordValues,
): Promise<ActionError<keyof ForgotPasswordValues> | undefined> {
  const parsed = forgotPasswordSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed.error);
  try {
    const result = await authService.forgotPassword(parsed.data.email);
    return result.ok ? undefined : fromProblem(result.problem);
  } catch (error) {
    console.error("Password reset request failed", error);
    return unknownError();
  }
}

export async function resetPasswordAction(
  input: ResetPasswordValues,
): Promise<ActionError<keyof ResetPasswordValues> | undefined> {
  const parsed = resetPasswordSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed.error);
  try {
    const result = await authService.resetPassword(parsed.data.token, parsed.data.password);
    if (!result.ok) return fromProblem(result.problem);
  } catch (error) {
    console.error("Password reset failed", error);
    return unknownError();
  }
  // Every session ended at the backend, this one included.
  await deleteSession();
  return undefined;
}
