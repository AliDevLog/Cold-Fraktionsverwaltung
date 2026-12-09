import { z } from "zod";

export const usernameSchema = z
  .string()
  .trim()
  .min(3, "Benutzername muss mindestens 3 Zeichen lang sein")
  .max(32, "Benutzername darf maximal 32 Zeichen lang sein")
  .regex(
    /^[a-zA-Z0-9_.-]+$/,
    "Benutzername darf nur Buchstaben, Zahlen, _, . und - enthalten"
  );

export const displayNameSchema = z
  .string()
  .trim()
  .min(2, "Anzeigename muss mindestens 2 Zeichen lang sein")
  .max(64, "Anzeigename darf maximal 64 Zeichen lang sein");

export const passwordSchema = z
  .string()
  .min(10, "Passwort muss mindestens 10 Zeichen lang sein")
  .max(128, "Passwort darf maximal 128 Zeichen lang sein");

export const roleLevelSchema = z.number().int().min(1).max(3);

export const uuidSchema = z.string().uuid("Ungültige UUID");

export const loginSchema = z.object({
  username: z.string().trim().min(1, "Benutzername erforderlich").max(64),
  password: z.string().min(1, "Passwort erforderlich").max(128),
});

export const updateProfileSchema = z.object({
  display_name: displayNameSchema,
});

export const changePasswordSchema = z.object({
  current_password: z.string().min(1, "Aktuelles Passwort erforderlich").max(128),
  new_password: passwordSchema,
});

export const createUserSchema = z.object({
  username: usernameSchema,
  display_name: displayNameSchema,
  password: passwordSchema,
  role_level: roleLevelSchema,
});

export const updateRoleSchema = z.object({
  role_level: roleLevelSchema,
});

export const resetPasswordSchema = z.object({
  new_password: passwordSchema,
});

export const updateStatusSchema = z.object({
  is_active: z.boolean(),
});
