// Dominio `step/`: funciones propias del juego (fuera del protocolo Mojang).
// - GET /step/features?uuid= — interruptores Realms/Amigos de la cuenta.
// - GET /step/friends?uuid=&token= — amigos + solicitudes (valida el token Yggdrasil).
// Lo consume el agent dentro del juego; errores con forma Yggdrasil.

import { Hono } from "hono";
import type { YggEnv } from "../types/app";
import { getEnv } from "../env";
import { stripUuid } from "../lib/crypto";
import { fetchFeatureFlags, fetchFriendGraph, findLiveToken } from "../lib/store";
import { rateLimit, rateLimitPresets } from "../middleware/rate-limit";
import { validateQuery } from "../middleware/validate";
import { stepFeaturesQuerySchema, stepFriendsQuerySchema } from "../schemas/ygg";
import { invalidToken, yggError } from "../lib/ygg";

export const stepApi = new Hono<YggEnv>();

// GET /step/features?uuid=<mc-uuid> — {realms, friends} (defecto: ambos true).
stepApi.get(
  "/features",
  rateLimit(rateLimitPresets.account),
  validateQuery(stepFeaturesQuerySchema),
  async (c) => {
    const q = c.req.valid("query");
    let env;
    try {
      env = getEnv(c);
    } catch {
      return yggError(c, 500, "InternalError", "Servicio no disponible.");
    }
    const flags = await fetchFeatureFlags(env, q.uuid);
    if (!flags) return c.body(null, 204);
    return c.json({ realms: flags.realms, friends: flags.friends, serverAddress: flags.serverAddress });
  },
);

// GET /step/friends?uuid=<mc-uuid>&token=<accessToken> — grafo de amistad.
// El token debe estar vivo y pertenecer al mismo perfil (si no: 403 genérico).
stepApi.get(
  "/friends",
  rateLimit(rateLimitPresets.account),
  validateQuery(stepFriendsQuerySchema),
  async (c) => {
    const q = c.req.valid("query");
    let env;
    try {
      env = getEnv(c);
    } catch {
      return yggError(c, 500, "InternalError", "Servicio no disponible.");
    }
    const token = await findLiveToken(env, q.token);
    if (!token || !token.profileUuid) return invalidToken(c);
    if (stripUuid(token.profileUuid) !== q.uuid) return invalidToken(c);
    const graph = await fetchFriendGraph(env, token.userId);
    return c.json(graph);
  },
);
