"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { MailCheck } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { useAuthSubmit } from "@/entities/session/hooks/use-auth-submit";
import { forgotPasswordSchema, type ForgotPasswordValues } from "@/entities/session/schemas";
import { messages } from "@/shared/i18n";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { Field, fieldDescriptionId } from "@/shared/ui/field";
import { FormError } from "@/shared/ui/form-error";
import { Input } from "@/shared/ui/input";

import { forgotPasswordAction } from "../actions";

const copy = messages.auth;

/** Asks for a reset link. The answer is the same whether or not the account exists. */
export function ForgotPasswordForm({ className }: { className?: string }) {
  const [sent, setSent] = useState(false);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<ForgotPasswordValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });
  const { submit, isPending, formError } = useAuthSubmit(forgotPasswordAction, setError, () =>
    setSent(true),
  );

  if (sent) {
    return (
      <div role="status" className={cn("grid gap-4", className)}>
        <MailCheck aria-hidden="true" className="size-10 text-primary" />
        <h2 className="font-semibold text-foreground">{copy.forgotPassword.sentTitle}</h2>
        <p className="text-pretty text-muted-foreground">{copy.forgotPassword.sentBody}</p>
      </div>
    );
  }

  return (
    <form noValidate onSubmit={handleSubmit(submit)} className={cn("grid gap-4", className)}>
      <Field id="forgot-email" label={copy.fields.email} error={errors.email?.message}>
        <Input
          id="forgot-email"
          type="email"
          inputMode="email"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          aria-invalid={errors.email ? true : undefined}
          aria-describedby={fieldDescriptionId("forgot-email")}
          {...register("email")}
        />
      </Field>

      <FormError message={formError} />

      <Button type="submit" disabled={isPending}>
        {isPending ? copy.forgotPassword.submitting : copy.forgotPassword.submit}
      </Button>
    </form>
  );
}
