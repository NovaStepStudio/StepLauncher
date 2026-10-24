// Perfil por nombre estilo Ely.by: `GET /profile/:name?unsigned=`.
// Análogo a `sessionserver/.../profile/:uuid` pero buscando por nombre
// (útil para launchers viejos, plugins de servidor y depuración rápida).
// Respeta `?unsigned=` igual que el endpoint por UUID: `true` (defecto) sin
// firma, `false` con firma. Sin texturas, perfil sin `properties`.

import { Hono } from "hono";
import type { YggEnv } from "../types/app";
import { canonicalOrigin, getEnv } from "../env";
import { serializeProfileFull, yggError } from "../lib/ygg";
import { signedTexturesFor } from "../lib/textures";
import { fetchProfileByName } from "../lib/store";
import { rateLimit, rateLimitPresets } from "../middleware/rate-limit";
import { validateParam, validateQuery } from "../middleware/validate";
import { profileNameParamSchema, profileQuerySchema } from "../schemas/ygg";

export const profileByNameApi = new Hono<YggEnv>();

profileByNameApi.get(
  "/:name",
  rateLimit(rateLimitPresets.account),
  validateParam(profileNameParamSchema),
  validateQuery(profileQuerySchema),
  async (c) => {
    const param = c.req.valid("param");
    const query = c.req.valid("query");
    let env;
    try {
      env = getEnv(c);
    } catch {
      return yggError(c, 500, "InternalError", "Servicio no disponible.");
    }
    const profile = await fetchProfileByName(env, param.name);
    if (!profile) return c.body(null, 204);
    const signed = await signedTexturesFor(env, {
      userId: profile.userId,
      profileUuid: profile.uuid,
      profileName: profile.name,
      origin: canonicalOrigin(env, c.req.url),
    });
    const withSignature = query.unsigned === "false";
    return c.json(
      serializeProfileFull(
        profile.uuid,
        profile.name,
        signed?.value,
        withSignature ? signed?.signature : undefined,
      ),
    );
  },
);
