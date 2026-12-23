"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { useAuthSubmit } from "@/entities/session/hooks/use-auth-submit";
import { clearPrivateData } from "@/entities/session/lib/clear-private-data";
import { noticeQuery, notices, routes } from "@/shared/config/routes";
import { messages } from "@/shared/i18n";
import { Button } from "@/shared/ui/button";
import { DialogSheet } from "@/shared/ui/dialog-sheet";
import { Field, fieldDescriptionId } from "@/shared/ui/field";
import { FormError } from "@/shared/ui/form-error";
import { Input } from "@/shared/ui/input";
import { PasswordField } from "@/shared/ui/password-field";

import { deleteAccountAction } from "../actions";
import { deleteAccountSchema, type DeleteAccountValues } from "../schemas";

const copy = messages.profile.deleteAccount;

export function DeleteAccountButton({ hasPassword }: { hasPassword: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        type="button"
        variant="secondary"
        className="w-full text-destructive"
        onClick={() => setOpen(true)}
      >
        <Trash2 />
        {messages.profile.security.delete}
      </Button>
      <DialogSheet open={open} onClose={() => setOpen(false)} title={copy.title}>
        {open ? <DeleteAccountForm hasPassword={hasPassword} /> : null}
      </DialogSheet>
    </>
  );
}

function DeleteAccountForm({ hasPassword }: { hasPassword: boolean }) {
  const queryClient = useQueryClient();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<DeleteAccountValues>({
    resolver: zodResolver(deleteAccountSchema),
    defaultValues: { currentPassword: "", confirm: "" },
  });
  // Once the account is gone, nothing of it stays on the device; then a full
  // load of Home, so no screen can show the old account from memory.
  const { submit, isPending, formError } = useAuthSubmit(deleteAccountAction, setError, () => {
    void clearPrivateData().finally(() => {
      queryClient.clear();
      window.location.replace(`${routes.home}?${noticeQuery}=${notices.accountDeleted}`);
    });
  });

  return (
    <form noValidate onSubmit={handleSubmit(submit)} className="grid gap-4">
      <p className="text-pretty text-foreground">{copy.body}</p>
      {hasPassword ? (
        <Field id="delete-password" label={messages.profile.currentPassword} error={errors.currentPassword?.message}>
          <PasswordField
            id="delete-password"
            autoComplete="current-password"
            aria-invalid={errors.currentPassword ? true : undefined}
            aria-describedby={fieldDescriptionId("delete-password")}
            {...register("currentPassword")}
          />
        </Field>
      ) : null}
      <Field id="delete-confirm" label={copy.confirmLabel(copy.confirmWord)} error={errors.confirm?.message}>
        <Input
          id="delete-confirm"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          aria-invalid={errors.confirm ? true : undefined}
          aria-describedby={fieldDescriptionId("delete-confirm")}
          {...register("confirm")}
        />
      </Field>
      <FormError message={formError} />
      <Button type="submit" variant="secondary" className="text-destructive" disabled={isPending}>
        {isPending ? copy.submitting : copy.submit}
      </Button>
    </form>
  );
}
