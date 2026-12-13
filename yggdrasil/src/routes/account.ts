// Cuenta en el launcher (fuera del protocolo Mojang): ajustes, salud,
// renombrar, subir skin/capa y borrar la cuenta, con el token Yggdrasil del
// jugador. Lo consume el dashboard in-app del launcher (contrato heredado
// del servicio anterior); errores con forma Yggdrasil.
import { Hono, type Context } from "hono";
import type { YggEnv, YggToken } from "../types/app";
import { getEnv } from "../env";
import { invalidToken, yggError } from "../lib/ygg";
import {
  deleteStepAccount,
  fetchAccountSettings,
  findLiveToken,
  storeUploadedTexture,
  touchTokenPresence,
  updateAccountUsername,
} from "../lib/store";
import { reportarPresencia } from "../lib/stepapi";
import { rateLimit, rateLimitPresets } from "../middleware/rate-limit";
import { validateJson } from "../middleware/validate";
import { deleteAccountSchema, editUsernameSchema, settingsPatchSchema } from "../schemas/ygg";

export const accountApi = new Hono<YggEnv>();

interface SesionCuenta {
  env: ReturnType<typeof getEnv>;
  token: YggToken;
}

/** Sesión del dashboard: token Yggdrasil vivo del propio jugador. */
async function sesionCuenta(c: Context<YggEnv>): Promise<SesionCuenta | Response> {
  let env;
  try {
    env = getEnv(c);
  } catch (e) {
    throw e;
  }
  const header = c.req.header("Authorization")?.trim() ?? "";
  const accessToken = header.toLowerCase().startsWith("bearer ") ? header.slice(7).trim() : "";
  if (!accessToken) {
    return yggError(c, 401, "UnauthorizedOperationException", "Falta Authorization: Bearer.");
  }
  const token = await findLiveToken(env, accessToken);
  if (!token) return invalidToken(c);
  return { env, token };
}

function esPng(bytes: Uint8Array): boolean {
  const firma = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (bytes.length < firma.length) return false;
  for (let i = 0; i < firma.length; i++) {
    if (bytes[i] !== firma[i]) return false;
  }
  return true;
}

// GET /profile/settings — ajustes de la cuenta (usuario, visibilidad, presencia).
accountApi.get("/profile/settings", rateLimit(rateLimitPresets.account), async (c) => {
  const s = await sesionCuenta(c);
  if (s instanceof Response) return s;
  const settings = await fetchAccountSettings(s.env, s.token.userId);
  if (!settings) return yggError(c, 404, "Not Found", "Recurso no encontrado.");
  return c.json(settings);
});

// PATCH /profile/settings — hoy sin persistencia (ya no hay privacidad que
// guardar, ADR-018 de api/): se acepta y se devuelve el estado actual.
accountApi.patch(
  "/profile/settings",
  rateLimit(rateLimitPresets.account),
  validateJson(settingsPatchSchema),
  async (c) => {
    const s = await sesionCuenta(c);
    if (s instanceof Response) return s;
    const settings = await fetchAccountSettings(s.env, s.token.userId);
    if (!settings) return yggError(c, 404, "Not Found", "Recurso no encontrado.");
    return c.json(settings);
  },
);

// POST /health[/] — el launcher avisa actividad: presencia online ante la API.
async function salud(c: Context<YggEnv>) {
  const s = await sesionCuenta(c);
  if (s instanceof Response) return s;
  await touchTokenPresence(s.env, s.token.accessToken, "online", new Date().toISOString());
  await reportarPresencia(s.env, s.token.userId, s.token.clientToken, true);
  return c.body(null, 204);
}
accountApi.post("/health", rateLimit(rateLimitPresets.account), salud);
accountApi.post("/health/", rateLimit(rateLimitPresets.account), salud);

// PATCH /edit/username — renombrar al jugador (el UUID offline lo sigue la BD).
accountApi.patch(
  "/edit/username",
  rateLimit(rateLimitPresets.account),
  validateJson(editUsernameSchema),
  async (c) => {
    const s = await sesionCuenta(c);
    if (s instanceof Response) return s;
    const input = c.req.valid("json");
    const r = await updateAccountUsername(s.env, s.token.userId, input.username);
    if ("taken" in r && r.taken) {
      return yggError(c, 409, "Conflict", "Ese nombre de usuario ya está en uso.");
    }
    if ("error" in r) {
      return yggError(c, 500, "InternalError", "Servicio no disponible.");
    }
    const settings = await fetchAccountSettings(s.env, s.token.userId);
    return c.json(settings ?? { username: input.username });
  },
);

// POST /upload/skin|cape — subir textura PNG (multipart, campo `file`).
async function subirTextura(c: Context<YggEnv>, kind: "skin" | "cape") {
  const s = await sesionCuenta(c);
  if (s instanceof Response) return s;
  const body = await c.req.parseBody();
  const raw = body["file"];
  const file = Array.isArray(raw) ? raw[0] : raw;
  if (!(file instanceof File) || file.size === 0) {
    return yggError(c, 400, "IllegalArgumentException", "Falta el archivo (campo `file`).");
  }
  if (file.size > 1024 * 1024) {
    return yggError(c, 400, "IllegalArgumentException", "La textura puede pesar como máximo 1 MB.");
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!esPng(bytes)) {
    return yggError(c, 400, "IllegalArgumentException", "Solo PNG.");
  }
  // Modelo de brazos (solo skin): 'slim' (Alex) o 'classic'/'normal' (Steve).
  // El nombre original del archivo se ignora siempre: se guarda canónico.
  let skinModel: "classic" | "slim" = "classic";
  if (kind === "skin") {
    const crudo = body["model"];
    const valor = Array.isArray(crudo) ? crudo[0] : crudo;
    if (typeof valor === "string" && valor.trim() !== "") {
      const normalizado = valor.trim().toLowerCase();
      if (normalizado === "slim") skinModel = "slim";
      else if (normalizado === "classic" || normalizado === "normal" || normalizado === "default") skinModel = "classic";
      else {
        return yggError(c, 400, "IllegalArgumentException", "El modelo de skin no es válido (normal o slim).");
      }
    }
  }
  const url = await storeUploadedTexture(s.env, s.token.userId, kind, bytes, skinModel);
  if (!url) return yggError(c, 500, "InternalError", "Servicio no disponible.");
  return c.json({ ok: true, url });
}
accountApi.post("/upload/skin", rateLimit(rateLimitPresets.account), (c) => subirTextura(c, "skin"));
accountApi.post("/upload/cape", rateLimit(rateLimitPresets.account), (c) => subirTextura(c, "cape"));

// DELETE /delete — borrar la cuenta Step (confirmación explícita).
accountApi.delete(
  "/delete",
  rateLimit(rateLimitPresets.sensitive),
  validateJson(deleteAccountSchema),
  async (c) => {
    const s = await sesionCuenta(c);
    if (s instanceof Response) return s;
    await reportarPresencia(s.env, s.token.userId, s.token.clientToken, false);
    const err = await deleteStepAccount(s.env, s.token.userId);
    if (err) return yggError(c, 500, "InternalError", "Servicio no disponible.");
    return c.body(null, 204);
  },
);
