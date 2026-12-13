// Contratos de entrada Yggdrasil (Zod estricto, propios de este servicio).
// Nada se reutiliza desde `api/`: el protocolo manda sus nombres de campos.

import { z } from "zod";

/**
 * El launcher StepLauncher guarda y reenvía tokens y UUID con guiones
 * (`normalizeAccessToken`): se aceptan con o sin guiones y se comparan
 * sin ellos (ley de Postel, sin romper el spec que usa sin guiones).
 */
function sinGuiones(v: unknown): unknown {
  return typeof v === "string" ? v.replace(/-/g, "") : v;
}

const uuidBare = z.preprocess(
  sinGuiones,
  z
    .string()
    .trim()
    .regex(/^[0-9a-f]{32}$/i, "UUID inválido.")
    .transform((s) => s.toLowerCase()),
);

/** `accessToken` opaco: con o sin guiones, 8–128 caracteres tras normalizar. */
const tokenYgg = z.preprocess(sinGuiones, z.string().trim().min(8).max(128));

const usernameLoose = z.string().trim().min(1, "Requerido.").max(254);

const passwordLoose = z.string().min(1, "Requerida.").max(512);

const clientTokenLoose = z.preprocess(sinGuiones, z.string().trim().min(1).max(128)).optional();

/** POST /authserver/authenticate */
export const authenticateSchema = z
  .object({
    username: usernameLoose,
    password: passwordLoose,
    clientToken: clientTokenLoose,
    // Preparado para el launcher: actividad que Yggdrasil reporta a la API.
    launcherVersion: z.string().trim().min(1).max(64).optional(),
    mcVersion: z.string().trim().min(1).max(64).optional(),
    requestUser: z.boolean().optional().default(false),
    agent: z
      .object({ name: z.string().trim().min(1).max(32), version: z.number().int().min(1).max(99) })
      .passthrough()
      .optional(),
  })
  .strict();

/** POST /authserver/refresh */
export const refreshSchema = z
  .object({
    accessToken: tokenYgg,
    clientToken: clientTokenLoose,
    requestUser: z.boolean().optional().default(false),
    selectedProfile: z
      .object({ id: uuidBare, name: z.string().trim().min(3).max(16) })
      .strict()
      .optional(),
    launcherVersion: z.string().trim().min(1).max(64).optional(),
    mcVersion: z.string().trim().min(1).max(64).optional(),
  })
  .strict();

/** POST /authserver/validate y /authserver/invalidate */
export const tokenPairSchema = z
  .object({
    accessToken: tokenYgg,
    clientToken: clientTokenLoose,
  })
  .strict();

/**
 * POST /authserver/validate — par de tokens + actividad opcional del launcher.
 * Las versiones son vocabulario propio (fuera del spec Mojang): el launcher
 * StepLauncher las manda y Yggdrasil las reporta a la API, igual que en
 * authenticate/refresh. Sin ellas, validate solo refresca la presencia.
 */
export const validateSchema = z
  .object({
    accessToken: tokenYgg,
    clientToken: clientTokenLoose,
    launcherVersion: z.string().trim().min(1).max(64).optional(),
    mcVersion: z.string().trim().min(1).max(64).optional(),
  })
  .strict();

/** POST /authserver/signout */
export const signoutSchema = z
  .object({ username: usernameLoose, password: passwordLoose })
  .strict();

/** POST /sessionserver/session/minecraft/join */
export const joinSchema = z
  .object({
    accessToken: tokenYgg,
    selectedProfile: uuidBare,
    serverId: z.string().trim().min(1).max(128),
  })
  .strict();

/** GET /sessionserver/session/minecraft/hasJoined */
export const hasJoinedSchema = z
  .object({
    username: z.string().trim().min(3).max(16),
    serverId: z.string().trim().min(1).max(128),
    ip: z.string().trim().max(64).optional(),
  })
  .strict();

/** GET /sessionserver/session/minecraft/profile/:uuid */
export const profileParamSchema = z.object({ uuid: uuidBare }).strict();

export const profileQuerySchema = z
  .object({ unsigned: z.enum(["true", "false"]).optional().default("true") })
  .strict();

/** POST /api/profiles/minecraft (lote de nombres, 1–10). */
export const profilesBatchSchema = z.array(z.string().trim().min(3).max(16)).min(1).max(10);

/** GET /textures/:hash — SHA-256 del PNG en hex. */
export const textureHashSchema = z
  .object({ hash: z.string().trim().toLowerCase().regex(/^[0-9a-f]{64}$/, "Hash inválido.") })
  .strict();

/** GET /skins/MinecraftSkins/:file — `<usuario>.png` de la API legacy. */
export const legacySkinParamSchema = z
  .object({ file: z.string().trim().min(5).max(21) })
  .strict();

/** GET /MinecraftCloaks/:file y /cloaks/MinecraftCloaks/:file — capa legacy. */
export const legacyCloakParamSchema = z
  .object({ file: z.string().trim().min(5).max(21) })
  .strict();

/** GET /skins?name=... y /cloaks?name=... (estilo 1.5.2, Ely.by). */
export const legacyNameQuerySchema = z
  .object({ name: z.string().trim().min(1).max(21).optional() })
  .strict()
  .passthrough();

/** GET /textures/:id — hash SHA-256 (PNG) o nombre (JSON, estilo Ely.by). */
export const textureIdParamSchema = z
  .object({ id: z.string().trim().min(3).max(64) })
  .strict();

/** GET /profile/:name — perfil por nombre (estilo Ely.by, con `?unsigned=`). */
export const profileNameParamSchema = z
  .object({ name: z.string().trim().min(3).max(16) })
  .strict();

/** POST /step/register — alta de cuenta Step vía la API (preparado para el launcher). */
export const stepRegisterSchema = z
  .object({
    email: z.string().trim().toLowerCase().email("Email inválido.").max(254),
    username: z
      .string()
      .trim()
      .min(3, "Mínimo 3 caracteres.")
      .max(20, "Máximo 20 caracteres.")
      .regex(/^[A-Za-z0-9._-]+$/, "Solo letras, números y . _ -"),
    password: z.string().min(8, "Mínimo 8 caracteres.").max(72, "Máximo 72 caracteres."),
  })
  .strict();

/** PATCH /profile/settings — ajustes de la cuenta en el launcher (dashboard). */
export const settingsPatchSchema = z
  .object({ publicProfile: z.boolean().optional() })
  .strict();

/** PATCH /edit/username — renombrar al jugador. */
export const editUsernameSchema = z
  .object({
    username: z
      .string()
      .trim()
      .min(3, "Mínimo 3 caracteres.")
      .max(20, "Máximo 20 caracteres.")
      .regex(/^[A-Za-z0-9._-]+$/, "Solo letras, números y . _ -"),
  })
  .strict();

/** DELETE /delete — borrar la cuenta (confirmación explícita). */
export const deleteAccountSchema = z.object({ confirm: z.literal(true) }).strict();

/** GET /step/features — UUID del perfil (con o sin guiones). */
export const stepFeaturesQuerySchema = z.object({ uuid: uuidBare }).strict();

/** GET /step/friends — UUID del dueño + su token Yggdrasil vivo. */
export const stepFriendsQuerySchema = z.object({ uuid: uuidBare, token: tokenYgg }).strict();

/**
 * POST /friends/heartbeat — aviso "sigo online" del juego.
 * `status` es vocabulario abierto (`online`, `menu`, `playing`, …): se
 * acepta cualquier texto corto y se guarda normalizado; lo que manda para
 * la presencia es la fecha del aviso, no el valor. `ts` es epoch ms del
 * reloj del juego (opcional: sin él vale la hora del servidor).
 */
export const heartbeatSchema = z
  .object({
    status: z.string().trim().min(1).max(32),
    ts: z.number().int().nonnegative().max(4102444800000).optional(),
  })
  .strict();

/** GET /skins/:name y /cloaks/:name — nombre con o sin `.png` (estilo Ely.by). */
export const skinNameSchema = z
  .object({ name: z.string().trim().min(3).max(21) })
  .strict();

export const cloakNameSchema = z
  .object({ name: z.string().trim().min(3).max(21) })
  .strict();

export type AuthenticateInput = z.infer<typeof authenticateSchema>;
export type StepRegisterInput = z.infer<typeof stepRegisterSchema>;
export type SettingsPatchInput = z.infer<typeof settingsPatchSchema>;
export type EditUsernameInput = z.infer<typeof editUsernameSchema>;
export type DeleteAccountInput = z.infer<typeof deleteAccountSchema>;
export type RefreshInput = z.infer<typeof refreshSchema>;
