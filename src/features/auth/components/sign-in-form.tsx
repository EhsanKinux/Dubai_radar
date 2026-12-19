"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";

import { Button } from "@/components/ui/button";
import { Field, fieldDescriptionId } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { messages } from "@/i18n";
import { cn } from "@/lib/utils";

import { signInAction } from "../actions";
import { useAuthSubmit } from "../hooks/use-auth-submit";
import { signInSchema, type SignInValues } from "../schemas";
import { AuthDivider } from "./auth-divider";
import { FormError } from "./form-error";
import { GoogleButton } from "./google-button";
import { PasswordField } from "./password-field";

const copy = messages.auth;

export function SignInForm({ className }: { className?: string }) {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<SignInValues>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: "", password: "" },
  });
  const { submit, isPending, formError } = useAuthSubmit(signInAction, setError);

  return (
    <div className={cn("grid gap-6", className)}>
      {/* Our messages replace the browser's validation bubbles. */}
      <form noValidate onSubmit={handleSubmit(submit)} className="grid gap-4">
        <Field id="sign-in-email" label={copy.fields.email} error={errors.email?.message}>
          <Input
            id="sign-in-email"
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            aria-invalid={errors.email ? true : undefined}
            aria-describedby={fieldDescriptionId("sign-in-email")}
            {...register("email")}
          />
        </Field>

        <Field id="sign-in-password" label={copy.fields.password} error={errors.password?.message}>
          <PasswordField
            id="sign-in-password"
            autoComplete="current-password"
            aria-invalid={errors.password ? true : undefined}
            aria-describedby={fieldDescriptionId("sign-in-password")}
            {...register("password")}
          />
        </Field>

        <FormError message={formError} />

        <Button type="submit" disabled={isPending}>
          {isPending ? copy.signIn.submitting : copy.signIn.submit}
        </Button>
      </form>

      <AuthDivider />
      <GoogleButton />
    </div>
  );
}
