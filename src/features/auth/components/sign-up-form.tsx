"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";

import { useAuthSubmit } from "@/entities/session/hooks/use-auth-submit";
import { signUpSchema, type SignUpValues } from "@/entities/session/schemas";
import { messages } from "@/shared/i18n";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { Field, fieldDescriptionId } from "@/shared/ui/field";
import { FormError } from "@/shared/ui/form-error";
import { Input } from "@/shared/ui/input";
import { PasswordField } from "@/shared/ui/password-field";

import { signUpAction } from "../actions";
import { AuthDivider } from "./auth-divider";
import { GoogleButton } from "./google-button";

const copy = messages.auth;

export function SignUpForm({ className }: { className?: string }) {
  const {
    register,
    handleSubmit,
    setError,
    trigger,
    getValues,
    setFocus,
    formState: { errors },
  } = useForm<SignUpValues>({
    resolver: zodResolver(signUpSchema),
    defaultValues: { fullName: "", email: "", phone: "", password: "" },
  });
  const { submit, isPending, formError } = useAuthSubmit(signUpAction, setError);

  /** Google needs the phone first: every account has one (ADR-017). */
  async function phoneForGoogle(): Promise<string | null> {
    if (await trigger("phone")) return getValues("phone");
    setFocus("phone");
    return null;
  }

  return (
    <div className={cn("grid gap-6", className)}>
      {/* Our messages replace the browser's validation bubbles. */}
      <form noValidate onSubmit={handleSubmit(submit)} className="grid gap-4">
        <Field id="sign-up-name" label={copy.fields.fullName} error={errors.fullName?.message}>
          <Input
            id="sign-up-name"
            type="text"
            autoComplete="name"
            autoCapitalize="words"
            aria-invalid={errors.fullName ? true : undefined}
            aria-describedby={fieldDescriptionId("sign-up-name")}
            {...register("fullName")}
          />
        </Field>

        <Field id="sign-up-email" label={copy.fields.email} error={errors.email?.message}>
          <Input
            id="sign-up-email"
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            aria-invalid={errors.email ? true : undefined}
            aria-describedby={fieldDescriptionId("sign-up-email")}
            {...register("email")}
          />
        </Field>

        <Field
          id="sign-up-phone"
          label={copy.fields.phone}
          hint={copy.fields.phoneHint}
          error={errors.phone?.message}
        >
          <Input
            id="sign-up-phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            dir="ltr"
            aria-invalid={errors.phone ? true : undefined}
            aria-describedby={fieldDescriptionId("sign-up-phone")}
            {...register("phone")}
          />
        </Field>

        <Field
          id="sign-up-password"
          label={copy.fields.password}
          hint={copy.fields.passwordHint}
          error={errors.password?.message}
        >
          <PasswordField
            id="sign-up-password"
            autoComplete="new-password"
            aria-invalid={errors.password ? true : undefined}
            aria-describedby={fieldDescriptionId("sign-up-password")}
            {...register("password")}
          />
        </Field>

        <FormError message={formError} />

        <Button type="submit" disabled={isPending}>
          {isPending ? copy.signUp.submitting : copy.signUp.submit}
        </Button>
      </form>

      <AuthDivider />
      <GoogleButton from="sign-up" requirePhone={phoneForGoogle} />
    </div>
  );
}
