"use client";

import { CircleCheck } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";

import { useLinkToken } from "@/entities/session/hooks/use-link-token";
import { routes } from "@/shared/config/routes";
import { messages } from "@/shared/i18n";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { FormError } from "@/shared/ui/form-error";

import { confirmEmailChangeAction } from "../actions";

const copy = messages.confirmEmailChange;

/**
 * Switches the account to the new address when the person taps the button
 * (never on load, so mail scanners cannot use the link up). Reads the URL:
 * render inside <Suspense>.
 */
export function ConfirmEmailCard({ className }: { className?: string }) {
  const token = useLinkToken();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string>();
  const [done, setDone] = useState(false);

  if (!token) return <FormError message={copy.missingLink} />;

  if (done) {
    return (
      <div role="status" className={cn("grid gap-4", className)}>
        <CircleCheck aria-hidden="true" className="size-10 text-primary" />
        <h2 className="font-semibold text-foreground">{copy.doneTitle}</h2>
        <p className="text-pretty text-muted-foreground">{copy.doneBody}</p>
        <Button asChild>
          <Link href={routes.profile}>{copy.continue}</Link>
        </Button>
      </div>
    );
  }

  function confirm() {
    setError(undefined);
    startTransition(async () => {
      try {
        const failure = await confirmEmailChangeAction(token ?? "");
        if (failure) setError(failure.message);
        else setDone(true);
      } catch {
        setError(messages.auth.errors.unknown);
      }
    });
  }

  return (
    <div className={cn("grid gap-4", className)}>
      <FormError message={error} />
      <Button type="button" disabled={isPending} onClick={confirm}>
        {isPending ? copy.submitting : copy.submit}
      </Button>
    </div>
  );
}
