// Texturas públicas del juego: `GET /textures/:id`.
// - Si `:id` es un SHA-256 en hex (64): PNG de la textura (`image/png`,
//   caché inmutable). El hash es impredecible y solo se revela por endpoints
//   autenticados (`hasJoined`, `profile`), igual que en Mojang.
// - Si `:id` es un nombre de jugador (3–16): JSON de texturas estilo Ely.by
//   (`/textures/{nickname}`), para launchers/plugins viejos y depuración.
//   Devuelve `{ SKIN?: { url, metadata? }, CAPE?: { url } }` o `204` si no hay.

import { Hono } from "hono";
import type { YggEnv } from "../types/app";
import { canonicalOrigin, getEnv } from "../env";
import { downloadPng, lookupTexture, signedTexturesFor } from "../lib/textures";
import { fetchProfileByName } from "../lib/store";
import { rateLimit, rateLimitPresets } from "../middleware/rate-limit";
import { validateParam } from "../middleware/validate";
import { textureIdParamSchema } from "../schemas/ygg";

export const texturesApi = new Hono<YggEnv>();

texturesApi.get(
  "/:id",
  rateLimit(rateLimitPresets.public),
  validateParam(textureIdParamSchema),
  async (c) => {
    const param = c.req.valid("param");
    const id = param.id.trim();
    let env;
    try {
      env = getEnv(c);
    } catch {
      return c.json({ error: "InternalError", errorMessage: "Servicio no disponible." }, 500);
    }
    // Caso hash: PNG por SHA-256 (ruta moderna del juego).
    if (/^[0-9a-f]{64}$/i.test(id)) {
      let found;
      try {
        found = await lookupTexture(env, id);
      } catch (err) {
        // Configuración incompleta (falta el SQL): visible en `wrangler tail`.
        console.error("GET /textures:", (err as Error)?.message ?? err);
        return c.json({ error: "InternalError", errorMessage: "Texturas no configuradas." }, 500);
      }
      if (!found) return c.json({ error: "Not Found", errorMessage: "Textura no encontrada." }, 404);
      const bytes = await downloadPng(env, found.bucket, found.path);
      if (!bytes) return c.json({ error: "Not Found", errorMessage: "Textura no encontrada." }, 404);
      // `image/png` obligatorio por spec (anti MIME-sniffing) + caché inmutable:
      // el hash cambia con el contenido, así que la URL es eterna.
      c.header("Content-Type", "image/png");
      c.header("Cache-Control", "public, max-age=31536000, immutable");
      return c.body(new Uint8Array(bytes), 200);
    }
    // Caso nombre: JSON de texturas estilo Ely.by (para versiones viejas).
    if (!/^[A-Za-z0-9_]{3,16}$/.test(id.replace(/\.png$/i, ""))) {
      return c.json({ error: "Not Found", errorMessage: "Textura no encontrada." }, 404);
    }
    const name = id.replace(/\.png$/i, "");
    const profile = await fetchProfileByName(env, name);
    if (!profile) return c.body(null, 204);
    const signed = await signedTexturesFor(env, {
      userId: profile.userId,
      profileUuid: profile.uuid,
      profileName: profile.name,
      origin: canonicalOrigin(env, c.req.url),
    });
    if (!signed) return c.body(null, 204);
    // Decodifica el base64 de `textures` para devolver el JSON interior,
    // como hace Ely.by (`/textures/{nickname}`).
    try {
      const json = JSON.parse(atob(signed.value));
      return c.json((json as { textures?: unknown }).textures ?? {});
    } catch {
      return c.body(null, 204);
    }
  },
);
