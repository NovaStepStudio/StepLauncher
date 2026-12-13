// Contratos de entrada v1 para el servicio interno (solo Yggdrasil).
// Autenticación por cabecera `X-Service-Token` (ver routes/v1/service.ts).

import { z } from "zod";
import { usernameSchema } from "./account";
import { passwordSchema } from "./auth";

/** Alta de cuenta Step pedida por Yggdrasil (sin sesión de Step a cambio). */
export const serviceRegisterSchema = z
  .object({
    email: z.string().trim().toLowerCase().email("Email inválido.").max(254),
    username: usernameSchema,
    password: passwordSchema(),
  })
  .strict();

/** Validación de credenciales pedida por Yggdrasil (devuelve lo necesario para jugar). */
export const serviceLoginSchema = z
  .object({
    identifier: z.string().trim().min(3, "Mínimo 3 caracteres.").max(254),
    password: z.string().min(1, "Contraseña requerida.").max(72),
  })
  .strict();

/** Parámetro de ruta: UUID de cuenta. */
export const idParamSchema = z.object({ id: z.string().uuid("UUID inválido.") }).strict();

/** Actividad del launcher reportada por Yggdrasil (versiones opcionales). */
export const activitySchema = z
  .object({
    userId: z.string().uuid("UUID inválido."),
    launcherVersion: z.string().trim().min(1).max(64).optional(),
    mcVersion: z.string().trim().min(1).max(64).optional(),
  })
  .strict();

/** Presencia de la sesión del launcher (online exige clientToken). */
export const presenceSchema = z
  .object({
    userId: z.string().uuid("UUID inválido."),
    clientToken: z.string().trim().min(1).max(128).optional(),
    online: z.boolean(),
  })
  .strict()
  .superRefine((v, ctx) => {
    if (v.online && !v.clientToken) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["clientToken"],
        message: "clientToken requerido para online=true.",
      });
    }
  });

export type ServiceRegisterInput = z.infer<typeof serviceRegisterSchema>;
export type ServiceLoginInput = z.infer<typeof serviceLoginSchema>;
export type ActivityInput = z.infer<typeof activitySchema>;
export type PresenceInput = z.infer<typeof presenceSchema>;
