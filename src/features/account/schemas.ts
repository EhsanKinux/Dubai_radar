import { z } from "zod";

import { phoneSchema } from "@/entities/session/schemas";
import { messages } from "@/shared/i18n";

const errors = messages.auth.errors;

const name = z.string().trim().min(1, errors.fullNameRequired).max(80, errors.fullNameTooLong);
const email = z.string().trim().min(1, errors.emailRequired).pipe(z.email(errors.emailInvalid));
const newPassword = z
  .string()
  .min(1, errors.passwordRequired)
  .min(8, errors.passwordTooShort)
  .max(128, errors.passwordTooLong);
/** Empty when the account has no password (Google only); the backend decides. */
const currentPassword = z.string().max(128, errors.passwordTooLong);

export const profileSchema = z.object({ fullName: name, phone: phoneSchema, currentPassword });

export const changePasswordSchema = z.object({ currentPassword, newPassword });

export const changeEmailSchema = z.object({ newEmail: email, currentPassword });

export const deleteAccountSchema = z.object({
  currentPassword,
  confirm: z
    .string()
    .refine(
      (value) => value.trim() === messages.profile.deleteAccount.confirmWord,
      messages.profile.deleteAccount.confirmMismatch,
    ),
});

export type ProfileValues = z.infer<typeof profileSchema>;
export type ChangePasswordValues = z.infer<typeof changePasswordSchema>;
export type ChangeEmailValues = z.infer<typeof changeEmailSchema>;
export type DeleteAccountValues = z.infer<typeof deleteAccountSchema>;
