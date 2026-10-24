// Dominio `friends/`: lista de amigos, presencia y heartbeat para el agent en el juego.
// - GET /friends/list — `{ friends: [{ id (UUID sin guiones), name }] }`
// - GET /friends/presence — `{ presence: [{ id, online, lastSeen (epoch ms) }] }`
// - POST /friends/heartbeat — `{ status, ts? }` → `{ ok: true }` (aviso "sigo online")
// Auth estilo servicios Yggdrasil: `Authorization: Bearer <accessToken>`.
// Amistades: las de la base compartida (`my_friends` vía `service_role`, ver
// `lib/store.ts`); aquí NO se crean tablas nuevas. Presencia en tiempo real
// vía heartbeats sobre `ygg_tokens` (ver ADR-Y14). Errores con forma Yggdrasil.

import { Hono } from "hono";
import type { YggEnv } from "../types/app";
import { getEnv } from "../env";
import { stripUuid } from "../lib/crypto";
import { bearerToken, invalidToken, unauthorized, yggError } from "../lib/ygg";
import { fetchFriendGraph, fetchFriendsPresence, findLiveToken, touchTokenPresence } from "../lib/store";
import { rateLimit, rateLimitPresets } from "../middleware/rate-limit";
import { validateJson } from "../middleware/validate";
import { heartbeatSchema } from "../schemas/ygg";

export const friendsApi = new Hono<YggEnv>();

// GET /friends/list — amigos de la cuenta (vacío si no hay datos).
friendsApi.get(
  "/list",
  rateLimit(rateLimitPresets.account),
  async (c) => {
    const raw = bearerToken(c);
    if (!raw) return unauthorized(c);
    let env;
    try {
      env = getEnv(c);
    } catch {
      return yggError(c, 500, "InternalError", "Servicio no disponible.");
    }
    const token = await findLiveToken(env, raw);
    if (!token) return invalidToken(c);
    const graph = await fetchFriendGraph(env, token.userId);
    return c.json({
      friends: graph.friends.map((f) => ({ id: stripUuid(f.id), name: f.name })),
    });
  },
);

// GET /friends/presence — presencia best-effort de cada amigo.
friendsApi.get(
  "/presence",
  rateLimit(rateLimitPresets.account),
  async (c) => {
    const raw = bearerToken(c);
    if (!raw) return unauthorized(c);
    let env;
    try {
      env = getEnv(c);
    } catch {
      return yggError(c, 500, "InternalError", "Servicio no disponible.");
    }
    const token = await findLiveToken(env, raw);
    if (!token) return invalidToken(c);
    const presence = await fetchFriendsPresence(env, token.userId);
    return c.json({
      presence: presence.map((p) => ({ id: stripUuid(p.id), online: p.online, lastSeen: p.lastSeen })),
    });
  },
);

// POST /friends/heartbeat — el juego avisa "sigo online" (tiempo real).
friendsApi.post(
  "/heartbeat",
  rateLimit(rateLimitPresets.account),
  validateJson(heartbeatSchema),
  async (c) => {
    const raw = bearerToken(c);
    if (!raw) return unauthorized(c);
    let env;
    try {
      env = getEnv(c);
    } catch {
      return yggError(c, 500, "InternalError", "Servicio no disponible.");
    }
    const token = await findLiveToken(env, raw);
    if (!token) return invalidToken(c);
    const input = c.req.valid("json");
    // `ts` es el reloj del juego: si viene a futuro (desfase), se recorta a
    // la hora del servidor para no dejar `lastSeen` en el futuro.
    const seenMs = input.ts && input.ts > 0 ? Math.min(input.ts, Date.now()) : Date.now();
    // Vocabulario abierto (`online`, `menu`, `playing`, …): se acepta tal
    // cual y se guarda normalizado; lo que manda para `online` es la fecha.
    const status = input.status.trim().toLowerCase();
    await touchTokenPresence(env, token.accessToken, status, new Date(seenMs).toISOString());
    return c.json({ ok: true });
  },
);
