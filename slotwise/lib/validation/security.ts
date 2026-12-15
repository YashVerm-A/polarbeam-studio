import { z } from "zod";

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password.").max(200),
    newPassword: z
      .string()
      .min(10, "Use at least 10 characters.")
      .max(72, "Use 72 characters or fewer.")
      .refine((value) => value.trim().length >= 10, "Use at least 10 non-space characters."),
    confirmPassword: z.string().min(1, "Re-enter the new password.").max(200),
  })
  .refine((input) => input.newPassword === input.confirmPassword, {
    path: ["confirmPassword"],
    message: "The new passwords do not match.",
  })
  .refine((input) => input.newPassword !== input.currentPassword, {
    path: ["newPassword"],
    message: "Choose a password you are not already using.",
  });

export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
