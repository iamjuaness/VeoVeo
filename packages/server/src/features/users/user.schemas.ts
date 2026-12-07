import { object, string, TypeOf } from "zod";

export const registerSchema = object({
  body: object({
    name: string().trim().nonempty("Name is required").max(50, "Max 50 chars"),
    email: string().trim().toLowerCase().nonempty("Email is required").email("Invalid email"),
    password: string()
      .nonempty("Password is required")
      .min(8, "Min 8 chars")
      .max(64, "Max 64 chars"),
    passwordConfirm: string().nonempty("Please confirm your password"),
    selectedAvatar: string().nonempty("Please select an avatar").max(200),
  }).refine((data) => data.password === data.passwordConfirm, {
    path: ["passwordConfirm"],
    message: "Passwords don't match",
  }),
});

export const loginSchema = object({
  body: object({
    email: string().trim().toLowerCase().nonempty("Email is required").email(),
    password: string().nonempty("Password is required"),
  }),
});

export const changePasswordSchema = object({
  body: object({
    currentPassword: string().nonempty("Current password is required"),
    newPassword: string()
      .nonempty("New password is required")
      .min(8, "Min 8 chars")
      .max(64, "Max 64 chars"),
  }).refine((data) => data.currentPassword !== data.newPassword, {
    path: ["newPassword"],
    message: "New password must be different",
  }),
});

export type RegisterInput = TypeOf<typeof registerSchema>["body"];
export type LoginInput = TypeOf<typeof loginSchema>["body"];
