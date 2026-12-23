"use client";

import { unstable_rethrow } from "next/navigation";
import { useState, useTransition } from "react";
import type { FieldValues, Path, UseFormSetError } from "react-hook-form";

import { messages } from "@/shared/i18n";
import { markOnboarded } from "@/shared/lib/onboarding-state";

import { clearPageCache } from "../lib/clear-private-data";
import type { ActionError } from "../types";

type AuthAction<Values extends FieldValues> = (
  values: Values,
) => Promise<ActionError<Extract<keyof Values, string>> | undefined>;

/**
 * Runs a sign-in or sign-up Server Action from a React Hook Form submit and
 * puts whatever comes back where the person will see it: under the field
 * when a field is to blame, above the submit button otherwise.
 */
export function useAuthSubmit<Values extends FieldValues>(
  action: AuthAction<Values>,
  setError: UseFormSetError<Values>,
  /** For actions that answer instead of redirecting (forgot or reset password). */
  onSuccess?: () => void,
) {
  const [isPending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string>();

  function submit(values: Values) {
    setFormError(undefined);
    // Someone who signs in has no use for the introduction.
    markOnboarded();

    // In a transition so the action's redirect reaches the router.
    startTransition(async () => {
      try {
        await clearPageCache();
        const error = await action(values);
        if (!error) {
          onSuccess?.();
          return;
        }

        const fieldErrors = Object.entries(error.fieldErrors ?? {}) as [Path<Values>, string][];
        fieldErrors.forEach(([field, message], index) => {
          setError(field, { type: "server", message }, { shouldFocus: index === 0 });
        });
        if (fieldErrors.length === 0) setFormError(error.message);
      } catch (error) {
        // A successful action "throws" its redirect; let the router have it.
        unstable_rethrow(error);
        setFormError(messages.auth.errors.unknown);
      }
    });
  }

  return { submit, isPending, formError };
}
