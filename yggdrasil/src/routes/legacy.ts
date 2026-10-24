// Skins y capas por nombre, estilo Ely.by + API legacy de Mojang.
// - `GET /skins/MinecraftSkins/<usuario>.png`: forma legacy que redirige el
//   injector (`skins.minecraft.net/...`) para juegos viejos (pre-1.8).
// - `GET /MinecraftCloaks/<usuario>.png`: capa legacy pre-1.8
//   (`skins.minecraft.net/MinecraftCloaks/...`, faltaba y las capas en
//   1.16 y abajo no tenían fallback).
// - `GET /skins/:nombre` y `GET /cloaks/:nombre` (con o sin `.png`): acceso
//   directo por nombre para launchers, plugins y depuración.
// - `GET /skins?name=<usuario>.png` y `GET /cloaks?name=...`: estilo query
//   para 1.5.2 y abajo (ver docs Ely.by "Additional URLs").
// Todo devuelve el PNG tal cual o 404, como hacía Mojang. La subida sigue
// viviendo en la web/`api/` (aquí solo lectura).

import { Hono, type Context } from "hono";
import type { YggEnv } from "../types/app";
import { getEnv, type YggEnvSafe } from "../env";
import { downloadPng, latestUploads } from "../lib/textures";
import { fetchProfileByName } from "../lib/store";
import { rateLimit, rateLimitPresets } from "../middleware/rate-limit";
import { validateParam, validateQuery } from "../middleware/validate";
import {
  cloakNameSchema,
  legacyCloakParamSchema,
  legacyNameQuerySchema,
  legacySkinParamSchema,
  skinNameSchema,
} from "../schemas/ygg";

type TextureKind = "skin" | "cape";

/** PNG actual de un jugador por nombre (case-insensitive) o null. */
async function texturePngByName(
  env: YggEnvSafe,
  rawName: string,
  kind: TextureKind,
): Promise<Uint8Array | null> {
  const name = rawName.replace(/\.png$/i, "");
  if (!/^[A-Za-z0-9_]{3,16}$/.test(name)) return null;
  const profile = await fetchProfileByName(env, name);
  if (!profile) return null;
  const uploads = await latestUploads(env, profile.userId);
  const file = kind === "skin" ? uploads.skin : uploads.cape;
  if (!file) return null;
  return downloadPng(env, file.bucket, file.path);
}

function pngOr404(c: Context<YggEnv>, bytes: Uint8Array | null) {
  if (!bytes) {
    return c.json({ error: "Not Found", errorMessage: "Textura no encontrada." }, 404);
  }
  c.header("Content-Type", "image/png");
  c.header("Cache-Control", "public, max-age=3600");
  return c.body(new Uint8Array(bytes), 200);
}

export const legacyApi = new Hono<YggEnv>();

// Estilo query para 1.5.2 y abajo: `GET /skins?name=Steve.png` (Ely.by).
// Debe ir ANTES que `/:name` para que no lo capture el param.
// Sin `?name=` es 404 (ruta de listado inexistente), no 400.
legacyApi.get(
  "/",
  rateLimit(rateLimitPresets.public),
  validateQuery(legacyNameQuerySchema),
  async (c) => {
    const q = c.req.valid("query");
    if (!q.name) {
      return c.json({ error: "Not Found", errorMessage: "Textura no encontrada." }, 404);
    }
    let env;
    try {
      env = getEnv(c);
    } catch {
      return c.json({ error: "InternalError", errorMessage: "Servicio no disponible." }, 500);
    }
    return pngOr404(c, await texturePngByName(env, q.name, "skin"));
  },
);

// Forma legacy Mojang (la redirige el injector para juegos pre-1.8).
legacyApi.get(
  "/MinecraftSkins/:file",
  rateLimit(rateLimitPresets.public),
  validateParam(legacySkinParamSchema),
  async (c) => {
    const param = c.req.valid("param");
    const m = /^([A-Za-z0-9_]{3,16})\.png$/.exec(param.file);
    if (!m || !m[1]) {
      return c.json({ error: "Not Found", errorMessage: "Skin no encontrada." }, 404);
    }
    let env;
    try {
      env = getEnv(c);
    } catch {
      return c.json({ error: "InternalError", errorMessage: "Servicio no disponible." }, 500);
    }
    return pngOr404(c, await texturePngByName(env, m[1], "skin"));
  },
);

// Capa legacy pre-1.8: `GET /skins/MinecraftCloaks/<usuario>.png`.
// Faltaba: sin esto las capas en versiones viejas no tenían fallback.
legacyApi.get(
  "/MinecraftCloaks/:file",
  rateLimit(rateLimitPresets.public),
  validateParam(legacyCloakParamSchema),
  async (c) => {
    const param = c.req.valid("param");
    const m = /^([A-Za-z0-9_]{3,16})\.png$/.exec(param.file);
    if (!m || !m[1]) {
      return c.json({ error: "Not Found", errorMessage: "Capa no encontrada." }, 404);
    }
    let env;
    try {
      env = getEnv(c);
    } catch {
      return c.json({ error: "InternalError", errorMessage: "Servicio no disponible." }, 500);
    }
    return pngOr404(c, await texturePngByName(env, m[1], "cape"));
  },
);

// Acceso directo por nombre, estilo Ely.by (con o sin `.png`).
legacyApi.get(
  "/:name",
  rateLimit(rateLimitPresets.public),
  validateParam(skinNameSchema),
  async (c) => {
    const param = c.req.valid("param");
    let env;
    try {
      env = getEnv(c);
    } catch {
      return c.json({ error: "InternalError", errorMessage: "Servicio no disponible." }, 500);
    }
    return pngOr404(c, await texturePngByName(env, param.name, "skin"));
  },
);

export const cloaksApi = new Hono<YggEnv>();

// Estilo query para 1.5.2 y abajo: `GET /cloaks?name=Steve.png`.
// Sin `?name=` es 404 (ruta de listado inexistente), no 400.
cloaksApi.get(
  "/",
  rateLimit(rateLimitPresets.public),
  validateQuery(legacyNameQuerySchema),
  async (c) => {
    const q = c.req.valid("query");
    if (!q.name) {
      return c.json({ error: "Not Found", errorMessage: "Textura no encontrada." }, 404);
    }
    let env;
    try {
      env = getEnv(c);
    } catch {
      return c.json({ error: "InternalError", errorMessage: "Servicio no disponible." }, 500);
    }
    return pngOr404(c, await texturePngByName(env, q.name, "cape"));
  },
);

// Capa legacy también bajo `/cloaks/MinecraftCloaks/*.png` por simetría.
cloaksApi.get(
  "/MinecraftCloaks/:file",
  rateLimit(rateLimitPresets.public),
  validateParam(legacyCloakParamSchema),
  async (c) => {
    const param = c.req.valid("param");
    const m = /^([A-Za-z0-9_]{3,16})\.png$/.exec(param.file);
    if (!m || !m[1]) {
      return c.json({ error: "Not Found", errorMessage: "Capa no encontrada." }, 404);
    }
    let env;
    try {
      env = getEnv(c);
    } catch {
      return c.json({ error: "InternalError", errorMessage: "Servicio no disponible." }, 500);
    }
    return pngOr404(c, await texturePngByName(env, m[1], "cape"));
  },
);

// Capa por nombre, estilo Ely.by (con o sin `.png`).
cloaksApi.get(
  "/:name",
  rateLimit(rateLimitPresets.public),
  validateParam(cloakNameSchema),
  async (c) => {
    const param = c.req.valid("param");
    let env;
    try {
      env = getEnv(c);
    } catch {
      return c.json({ error: "InternalError", errorMessage: "Servicio no disponible." }, 500);
    }
    return pngOr404(c, await texturePngByName(env, param.name, "cape"));
  },
);

/**
 * Rutas legacy en la RAÍZ (`/MinecraftSkins/*`, `/MinecraftCloaks/*`).
 * Algunos clientes/parches viejos y el polyfill del injector piden estas
 * URLs sin el prefijo `/skins` (mapeo directo de
 * `skins.minecraft.net/MinecraftSkins|MinecraftCloaks`). Sin el flag
 * `feature.legacy_skin_api=true` (ver `meta.ts`) el injector las resuelve en
 * local, pero con el flag en `true` las pide al servidor: deben existir en
 * ambos niveles (raíz y `/skins/...`). Solo las dos formas legacy, sin el
 * catch-all `/:name` para no sombrear al resto de routers.
 */
export const rootLegacyApi = new Hono<YggEnv>();

rootLegacyApi.get(
  "/MinecraftSkins/:file",
  rateLimit(rateLimitPresets.public),
  validateParam(legacySkinParamSchema),
  async (c) => {
    const param = c.req.valid("param");
    const m = /^([A-Za-z0-9_]{3,16})\.png$/.exec(param.file);
    if (!m || !m[1]) {
      return c.json({ error: "Not Found", errorMessage: "Skin no encontrada." }, 404);
    }
    let env;
    try {
      env = getEnv(c);
    } catch {
      return c.json({ error: "InternalError", errorMessage: "Servicio no disponible." }, 500);
    }
    return pngOr404(c, await texturePngByName(env, m[1], "skin"));
  },
);

rootLegacyApi.get(
  "/MinecraftCloaks/:file",
  rateLimit(rateLimitPresets.public),
  validateParam(legacyCloakParamSchema),
  async (c) => {
    const param = c.req.valid("param");
    const m = /^([A-Za-z0-9_]{3,16})\.png$/.exec(param.file);
    if (!m || !m[1]) {
      return c.json({ error: "Not Found", errorMessage: "Capa no encontrada." }, 404);
    }
    let env;
    try {
      env = getEnv(c);
    } catch {
      return c.json({ error: "InternalError", errorMessage: "Servicio no disponible." }, 500);
    }
    return pngOr404(c, await texturePngByName(env, m[1], "cape"));
  },
);
