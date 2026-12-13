// Contratos de entrada v1 para cuentas. Solo username + bio (ADR-018):
// sin nombre visible aparte, sin cambio de email/contraseña por API.

import { z } from "zod";

/** Nombre de usuario único: 3–20 caracteres, letras, números y . _ - */
export const usernameSchema = z
  .string()
  .trim()
  .min(3, "Mínimo 3 caracteres.")
  .max(20, "Máximo 20 caracteres.")
  .regex(/^[A-Za-z0-9._-]+$/, "Solo letras, números y . _ -");

/** Descripción del jugador: texto libre hasta 250 caracteres (vacío = sin bio). */
export const bioSchema = z.string().max(250, "Máximo 250 caracteres.");

/** Actualización parcial del perfil propio: usuario y/o bio. Al menos un campo. */
export const updateProfileSchema = z
  .object({
    username: usernameSchema.optional(),
    bio: bioSchema.optional(),
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0, { message: "Nada que actualizar." });

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
