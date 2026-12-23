"use client";

import { useState, useTransition } from "react";

import { messages } from "@/shared/i18n";
import { Button } from "@/shared/ui/button";

import { resendVerificationAction } from "../actions";

const copy = messages.profile;

export function ResendVerificationButton() {
  const [isPending, startTransition] = useTransition();
  const [status, setStatus] = useState<string>();

  function resend() {
    startTransition(async () => {
      try {
        const failure = await resendVerificationAction();
        setStatus(failure ? failure.message : copy.linkSent);
      } catch {
        setStatus(messages.auth.errors.unknown);
      }
    });
  }

  return (
    <div className="grid justify-items-start gap-2">
      <Button type="button" variant="secondary" size="sm" disabled={isPending} onClick={resend}>
        {isPending ? copy.resending : copy.resendLink}
      </Button>
      <p role="status" className="text-sm text-muted-foreground empty:hidden">
        {status ?? null}
      </p>
    </div>
  );
}
