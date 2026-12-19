import { z } from "zod";

import { messages } from "@/i18n";

const errors = messages.auth.errors;

/**
 * Shared by the forms (instant feedback) and the Server Actions (the check
 * that counts). Keep them free of output-changing transforms so the form's
 * input and output types stay identical.
 */
const email = z.string().trim().min(1, errors.emailRequired).pipe(z.email(errors.emailInvalid));

export const signInSchema = z.object({
  email,
  // No minimum length here: rules may have changed since the account was made.
  password: z.string().min(1, errors.passwordRequired).max(128, errors.passwordTooLong),
});

export const signUpSchema = z.object({
  fullName: z.string().trim().min(1, errors.fullNameRequired).max(80, errors.fullNameTooLong),
  email,
  password: z
    .string()
    .min(1, errors.passwordRequired)
    .min(8, errors.passwordTooShort)
    .max(128, errors.passwordTooLong),
});

export type SignInValues = z.infer<typeof signInSchema>;
export type SignUpValues = z.infer<typeof signUpSchema>;
