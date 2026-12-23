"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";

import { useAuthSubmit } from "@/entities/session/hooks/use-auth-submit";
import { googlePhoneSchema, type GooglePhoneValues } from "@/entities/session/schemas";
import { messages } from "@/shared/i18n";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { Field, fieldDescriptionId } from "@/shared/ui/field";
import { FormError } from "@/shared/ui/form-error";
import { Input } from "@/shared/ui/input";

import { completeGoogleSignUpAction } from "../actions";

const copy = messages.auth;

/** The last step of a Google sign-up: every account has a UAE mobile number. */
export function GooglePhoneForm({ className }: { className?: string }) {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<GooglePhoneValues>({
    resolver: zodResolver(googlePhoneSchema),
    defaultValues: { phone: "" },
  });
  const { submit, isPending, formError } = useAuthSubmit(completeGoogleSignUpAction, setError);

  return (
    <form noValidate onSubmit={handleSubmit(submit)} className={cn("grid gap-4", className)}>
      <Field
        id="google-phone"
        label={copy.fields.phone}
        hint={copy.fields.phoneHint}
        error={errors.phone?.message}
      >
        <Input
          id="google-phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          dir="ltr"
          autoFocus
          aria-invalid={errors.phone ? true : undefined}
          aria-describedby={fieldDescriptionId("google-phone")}
          {...register("phone")}
        />
      </Field>

      <FormError message={formError} />

      <Button type="submit" disabled={isPending}>
        {isPending ? copy.googlePhone.submitting : copy.googlePhone.submit}
      </Button>
    </form>
  );
}
