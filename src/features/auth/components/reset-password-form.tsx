"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CircleCheck } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { useAuthSubmit } from "@/entities/session/hooks/use-auth-submit";
import { useLinkToken } from "@/entities/session/hooks/use-link-token";
import { resetPasswordSchema, type ResetPasswordValues } from "@/entities/session/schemas";
import { routes } from "@/shared/config/routes";
import { messages } from "@/shared/i18n";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { Field, fieldDescriptionId } from "@/shared/ui/field";
import { FormError } from "@/shared/ui/form-error";
import { PasswordField } from "@/shared/ui/password-field";

import { resetPasswordAction } from "../actions";

const copy = messages.auth;

/** Sets a new password from the emailed link. Reads the URL: render inside <Suspense>. */
export function ResetPasswordForm({ className }: { className?: string }) {
  const token = useLinkToken();
  const [done, setDone] = useState(false);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<ResetPasswordValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { token: token ?? "", password: "" },
  });
  const { submit, isPending, formError } = useAuthSubmit(resetPasswordAction, setError, () =>
    setDone(true),
  );

  if (!token) {
    return (
      <div className={cn("grid gap-4", className)}>
        <FormError message={copy.resetPassword.missingLink} />
        <Button asChild variant="secondary">
          <Link href={routes.forgotPassword}>{copy.resetPassword.requestNew}</Link>
        </Button>
      </div>
    );
  }

  if (done) {
    return (
      <div role="status" className={cn("grid gap-4", className)}>
        <CircleCheck aria-hidden="true" className="size-10 text-primary" />
        <h2 className="font-semibold text-foreground">{copy.resetPassword.doneTitle}</h2>
        <p className="text-pretty text-muted-foreground">{copy.resetPassword.doneBody}</p>
        <Button asChild>
          <Link href={routes.signIn}>{copy.resetPassword.signIn}</Link>
        </Button>
      </div>
    );
  }

  const linkProblem = formError === copy.errors.linkInvalid;

  return (
    <form noValidate onSubmit={handleSubmit(submit)} className={cn("grid gap-4", className)}>
      <input type="hidden" {...register("token")} />
      <Field
        id="reset-password"
        label={copy.fields.newPassword}
        hint={copy.fields.passwordHint}
        error={errors.password?.message}
      >
        <PasswordField
          id="reset-password"
          autoComplete="new-password"
          aria-invalid={errors.password ? true : undefined}
          aria-describedby={fieldDescriptionId("reset-password")}
          {...register("password")}
        />
      </Field>

      <FormError message={formError} />
      {linkProblem ? (
        <Button asChild variant="secondary">
          <Link href={routes.forgotPassword}>{copy.resetPassword.requestNew}</Link>
        </Button>
      ) : null}

      <Button type="submit" disabled={isPending}>
        {isPending ? copy.resetPassword.submitting : copy.resetPassword.submit}
      </Button>
    </form>
  );
}
