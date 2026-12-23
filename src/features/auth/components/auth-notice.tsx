"use client";

import { useSearchParams } from "next/navigation";

import { authQuery } from "@/shared/config/routes";
import { messages } from "@/shared/i18n";
import { FormError } from "@/shared/ui/form-error";

import { authErrors } from "../lib/google";

const copy = messages.auth;

const errorMessages: Record<string, string> = {
  [authErrors.google]: copy.google.failed,
  [authErrors.googleUnavailable]: copy.google.unavailable,
  [authErrors.phoneTaken]: copy.errors.phoneTaken,
  [authErrors.phoneInvalid]: copy.errors.phoneInvalid,
};

/**
 * Explains why someone landed on an auth page: a members-only page sent them
 * (`?gate=1`) or a Google sign-in came back with a problem (`?error=`).
 * Reads the URL, so render it inside <Suspense fallback={null}>.
 */
export function AuthNotice() {
  const params = useSearchParams();
  const error = params.get(authQuery.error);
  const message = error ? errorMessages[error] : undefined;

  if (message) return <FormError message={message} />;
  if (params.has(authQuery.gate)) {
    return (
      <p role="status" className="rounded-xl bg-raised px-4 py-3 text-sm text-pretty text-foreground">
        {copy.gate}
      </p>
    );
  }
  return null;
}
