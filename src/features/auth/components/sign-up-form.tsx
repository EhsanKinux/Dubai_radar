"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";

import { Button } from "@/components/ui/button";
import { Field, fieldDescriptionId } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { messages } from "@/i18n";
import { cn } from "@/lib/utils";

import { signUpAction } from "../actions";
import { useAuthSubmit } from "../hooks/use-auth-submit";
import { signUpSchema, type SignUpValues } from "../schemas";
import { AuthDivider } from "./auth-divider";
import { FormError } from "./form-error";
import { GoogleButton } from "./google-button";
import { PasswordField } from "./password-field";

const copy = messages.auth;

export function SignUpForm({ className }: { className?: string }) {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<SignUpValues>({
    resolver: zodResolver(signUpSchema),
    defaultValues: { fullName: "", email: "", password: "" },
  });
  const { submit, isPending, formError } = useAuthSubmit(signUpAction, setError);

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
      <GoogleButton />
    </div>
  );
}
