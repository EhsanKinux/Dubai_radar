"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";

import { fromProblem, invalidInput, unknownError } from "@/entities/session/lib/action-errors";
import { normalizeUaeMobile } from "@/entities/session/lib/uae-phone";
import { deleteSession, getCurrentUser, getSessionToken } from "@/entities/session/server/session";
import { authService } from "@/entities/session/services";
import type { ActionError } from "@/entities/session/types";
import { routes } from "@/shared/config/routes";
import { messages } from "@/shared/i18n";

import {
  changeEmailSchema,
  changePasswordSchema,
  deleteAccountSchema,
  profileSchema,
  type ChangeEmailValues,
  type ChangePasswordValues,
  type DeleteAccountValues,
  type ProfileValues,
} from "./schemas";
import { accountService } from "./services";

const errors = messages.auth.errors;

/** The session's token, or an answer saying the session is gone. */
async function tokenOrRedirect(): Promise<string> {
  const token = await getSessionToken();
  if (!token) redirect(`${routes.api.sessionEnded}?next=${encodeURIComponent(routes.profile)}`);
  return token;
}

/** Name changes freely; a new mobile needs the password (backend checks). */
export async function updateProfileAction(
  input: ProfileValues,
): Promise<ActionError<keyof ProfileValues> | undefined> {
  const parsed = profileSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed.error);
  const token = await tokenOrRedirect();
  const user = await getCurrentUser();
  const phoneChanged = normalizeUaeMobile(parsed.data.phone) !== user?.phone;
  try {
    const result = await accountService.updateProfile(token, {
      fullName: parsed.data.fullName,
      phone: phoneChanged ? parsed.data.phone : undefined,
      currentPassword: phoneChanged ? parsed.data.currentPassword : undefined,
    });
    if (!result.ok) return fromProblem(result.problem);
  } catch (error) {
    console.error("Updating the profile failed", error);
    return unknownError();
  }
  // Re-render the page with the new details.
  refresh();
  return undefined;
}

export async function changePasswordAction(
  input: ChangePasswordValues,
): Promise<ActionError<keyof ChangePasswordValues> | undefined> {
  const parsed = changePasswordSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed.error);
  const token = await tokenOrRedirect();
  try {
    const result = await accountService.changePassword(token, parsed.data);
    if (!result.ok) return fromProblem(result.problem);
  } catch (error) {
    console.error("Changing the password failed", error);
    return unknownError();
  }
  refresh();
  return undefined;
}

export async function changeEmailAction(
  input: ChangeEmailValues,
): Promise<ActionError<keyof ChangeEmailValues> | undefined> {
  const parsed = changeEmailSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed.error);
  const token = await tokenOrRedirect();
  const user = await getCurrentUser();
  if (user && user.email.toLowerCase() === parsed.data.newEmail.toLowerCase()) {
    return { code: "invalid_input", message: errors.invalidInput, fieldErrors: { newEmail: errors.sameEmail } };
  }
  try {
    const result = await accountService.requestEmailChange(token, parsed.data);
    if (!result.ok) return fromProblem(result.problem);
  } catch (error) {
    console.error("Requesting an email change failed", error);
    return unknownError();
  }
  refresh();
  return undefined;
}

/** From the link sent to the new address; needs no session. */
export async function confirmEmailChangeAction(linkToken: string): Promise<ActionError | undefined> {
  if (typeof linkToken !== "string" || !linkToken) return { code: "link_invalid", message: errors.linkInvalid };
  try {
    const result = await accountService.confirmEmailChange(linkToken);
    if (!result.ok) return fromProblem(result.problem);
  } catch (error) {
    console.error("Confirming an email change failed", error);
    return unknownError();
  }
  return undefined;
}

export async function revokeSessionAction(sessionId: string): Promise<ActionError | undefined> {
  if (typeof sessionId !== "string" || !/^[0-9a-f-]{36}$/i.test(sessionId)) return unknownError();
  const token = await tokenOrRedirect();
  try {
    const result = await accountService.revokeSession(token, sessionId);
    if (!result.ok) return fromProblem(result.problem);
  } catch (error) {
    console.error("Signing out a device failed", error);
    return unknownError();
  }
  refresh();
  return undefined;
}

/**
 * Deletes the account and forgets the session. The caller then wipes the
 * device and loads Home with a notice (only after success, so a wrong
 * password never costs the person their saved homes).
 */
export async function deleteAccountAction(
  input: DeleteAccountValues,
): Promise<ActionError<keyof DeleteAccountValues> | undefined> {
  const parsed = deleteAccountSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed.error);
  const token = await tokenOrRedirect();
  try {
    const result = await accountService.deleteAccount(token, { currentPassword: parsed.data.currentPassword });
    if (!result.ok) return fromProblem(result.problem);
  } catch (error) {
    console.error("Deleting the account failed", error);
    return unknownError();
  }
  await deleteSession();
  return undefined;
}

/**
 * Ends the session at the backend and forgets the cookie. The button then
 * wipes the device and loads Home (see `SignOutButton`).
 */
export async function signOutAction(): Promise<void> {
  const token = await getSessionToken();
  if (token) {
    try {
      await authService.signOut(token);
    } catch (error) {
      // The cookie goes either way; the session then expires on its own.
      console.error("Sign-out at the backend failed", error);
    }
  }
  await deleteSession();
}

export async function signOutEverywhereAction(): Promise<void> {
  const token = await getSessionToken();
  if (token) {
    try {
      await authService.signOutEverywhere(token);
    } catch (error) {
      console.error("Sign-out everywhere failed", error);
    }
  }
  await deleteSession();
}

export async function resendVerificationAction(): Promise<ActionError | undefined> {
  const token = await getSessionToken();
  if (!token) return unknownError();
  try {
    const result = await authService.sendVerification(token);
    return result.ok ? undefined : fromProblem(result.problem);
  } catch (error) {
    console.error("Resending the verification link failed", error);
    return unknownError();
  }
}
