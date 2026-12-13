// Acceso a datos Yggdrasil sobre Supabase (la misma base que usa `api/`).
// - Usuarios: `auth.users` vía `signInWithPassword` (verifica contraseña real).
// - Perfiles: `public.profiles` (`username` + `mc_uuid`, únicos).
// - Tokens/sesiones: tablas propias `ygg_tokens` / `ygg_joins` (ver `db/`).
// Todo acceso usa la secret key en servidor y nunca expone filas crudas.

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { YggEnvSafe } from "../env";
import type { McProfile, YggToken } from "../types/app";
import { hyphenateUuid, joinExpiryIso, newAccessToken, sha256Hex, tokenExpiryIso } from "./crypto";

export interface LoginOk {
  userId: string;
  email: string | null;
}

/** Cliente administrativo (bypass RLS). Solo en servidor, jamás al cliente. */
export function adminClient(env: YggEnvSafe): SupabaseClient {
  return createClient(env.supabaseUrl, env.supabaseSecretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/**
 * Verifica email+contraseña contra Supabase Auth.
 * Devuelve `{ userId, email }` o `null` (credenciales inválidas o sin confirmar).
 * No revela el motivo: el llamador responde 403 genérico.
 */
export async function verifyCredentials(
  env: YggEnvSafe,
  email: string,
  password: string,
): Promise<LoginOk | null> {
  const anon = createClient(env.supabaseUrl, env.supabasePublishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await anon.auth.signInWithPassword({ email, password });
  if (error || !data.user || !data.session) return null;
  // Sin email confirmado no se juega (las cuentas de `api/` nacen confirmadas).
  if (!data.user.email_confirmed_at && !data.user.confirmed_at) return null;
  return { userId: data.user.id, email: data.user.email ?? null };
}

/**
 * Resuelve un identificador (email o nombre de jugador) a email.
 * Reutiliza la función `email_for_username` creada por `api/` (revocada salvo
 * la secret key, por eso solo funciona con el cliente admin).
 */
export async function resolveEmail(env: YggEnvSafe, identifier: string): Promise<string | null> {
  const id = identifier.trim();
  if (id.includes("@")) return id.toLowerCase();
  const admin = adminClient(env);
  const { data, error } = await admin.rpc("email_for_username", { p_username: id });
  if (error || !data) return null;
  return String(data).toLowerCase();
}

/** Lee el perfil StepLauncher (`username` + `mc_uuid`) de un usuario. */
export async function fetchMcProfile(env: YggEnvSafe, userId: string): Promise<McProfile | null> {
  const admin = adminClient(env);
  const { data, error } = await admin
    .from("profiles")
    .select("user_id, username, mc_uuid")
    .eq("user_id", userId)
    .maybeSingle();
  if (error || !data) return null;
  const row = data as { user_id?: unknown; username?: unknown; mc_uuid?: unknown };
  const username = row.username;
  const mcUuid = row.mc_uuid;
  const owner = row.user_id;
  if (
    typeof username !== "string" ||
    typeof mcUuid !== "string" ||
    typeof owner !== "string" ||
    !username ||
    !mcUuid
  ) {
    return null;
  }
  return { uuid: mcUuid, name: username, userId: owner };
}

/** Busca perfiles por nombre exacto (para login con nombre de perfil). */
export async function fetchProfileByName(env: YggEnvSafe, name: string): Promise<McProfile | null> {
  const admin = adminClient(env);
  const { data, error } = await admin
    .from("profiles")
    .select("user_id, username, mc_uuid")
    .ilike("username", name)
    .limit(2);
  if (error || !data || !Array.isArray(data) || data.length !== 1) return null;
  const row = data[0] as { user_id?: unknown; username?: unknown; mc_uuid?: unknown };
  if (typeof row.username !== "string" || typeof row.mc_uuid !== "string") return null;
  if (typeof row.user_id !== "string") return null;
  if (row.username.toLowerCase() !== name.toLowerCase()) return null;
  return { uuid: row.mc_uuid, name: row.username, userId: row.user_id };
}

/** Busca un perfil por UUID-MC (con o sin guiones). */
export async function fetchProfileByUuid(env: YggEnvSafe, uuid: string): Promise<McProfile | null> {
  const admin = adminClient(env);
  const { data, error } = await admin
    .from("profiles")
    .select("user_id, username, mc_uuid")
    .eq("mc_uuid", hyphenateUuid(uuid))
    .maybeSingle();
  if (error || !data) return null;
  const row = data as { user_id?: unknown; username?: unknown; mc_uuid?: unknown };
  if (typeof row.username !== "string" || typeof row.mc_uuid !== "string") return null;
  if (typeof row.user_id !== "string") return null;
  return { uuid: row.mc_uuid, name: row.username, userId: row.user_id };
}

/** Búsqueda por lotes para `POST /api/profiles/minecraft` (máx. 10). */
export async function fetchProfilesByNames(env: YggEnvSafe, names: string[]): Promise<McProfile[]> {
  const clean = [...new Set(names.map((n) => n.trim()).filter((n) => n.length > 0))].slice(0, 10);
  if (clean.length === 0) return [];
  const lowered = clean.map((n) => n.toLowerCase());
  const admin = adminClient(env);
  const byLower = new Map<string, McProfile>();
  const pushRow = (row: { user_id?: unknown; username?: unknown; mc_uuid?: unknown }) => {
    if (typeof row.username !== "string" || typeof row.mc_uuid !== "string") return;
    if (typeof row.user_id !== "string") return;
    if (!lowered.includes(row.username.toLowerCase())) return;
    if (!byLower.has(row.username.toLowerCase())) {
      byLower.set(row.username.toLowerCase(), {
        uuid: row.mc_uuid,
        name: row.username,
        userId: row.user_id,
      });
    }
  };
  // 1) Coincidencia exacta (rápida, caso común).
  const { data } = await admin
    .from("profiles")
    .select("user_id, username, mc_uuid")
    .in("username", clean);
  if (data && Array.isArray(data)) {
    for (const row of data as Array<{ user_id?: unknown; username?: unknown; mc_uuid?: unknown }>) {
      pushRow(row);
    }
  }
  // 2) Lo que falte, case-insensitive (clientes 1.16 y abajo normalizan la
  // caja distinto que el moderno). Una consulta por nombre ausente, en
  // paralelo y acotada: máx. 10 nombres por spec.
  const missing = clean.filter((n) => !byLower.has(n.toLowerCase()));
  if (missing.length > 0) {
    const results = await Promise.all(
      missing.map(async (n) => {
        // `ilike` exacto: `_`/`%` son comodines LIKE, pero se filtra exacto
        // después por `toLowerCase()`, así que no hay falsos positivos.
        const { data: rows } = await admin
          .from("profiles")
          .select("user_id, username, mc_uuid")
          .ilike("username", n)
          .limit(3);
        return rows;
      }),
    );
    for (const rows of results) {
      if (!rows || !Array.isArray(rows)) continue;
      for (const row of rows as Array<{ user_id?: unknown; username?: unknown; mc_uuid?: unknown }>) {
        pushRow(row);
      }
    }
  }
  return [...byLower.values()];
}

/** Cuenta tokens vivos de un usuario (para aplicar el límite de 10). */
export async function countLiveTokens(env: YggEnvSafe, userId: string): Promise<number> {
  const admin = adminClient(env);
  const { count } = await admin
    .from("ygg_tokens")
    .select("access_token", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("revoked", false)
    .gt("expires_at", new Date().toISOString());
  return count ?? 0;
}

/** Revoca los tokens más viejos si el usuario supera el límite. */
export async function enforceTokenLimit(env: YggEnvSafe, userId: string, max = 10): Promise<void> {
  const live = await countLiveTokens(env, userId);
  if (live < max) return;
  const admin = adminClient(env);
  const { data } = await admin
    .from("ygg_tokens")
    .select("access_token")
    .eq("user_id", userId)
    .eq("revoked", false)
    .gt("expires_at", new Date().toISOString())
    .order("issued_at", { ascending: true })
    .limit(live - max + 1);
  if (!data || !Array.isArray(data) || data.length === 0) return;
  const tokens = (data as Array<{ access_token?: unknown }>)
    .map((r) => r.access_token)
    .filter((t): t is string => typeof t === "string");
  if (tokens.length === 0) return;
  await admin.from("ygg_tokens").update({ revoked: true }).in("access_token", tokens);
}

/** Emite un token nuevo (revoca viejos si hace falta). */
export async function issueToken(
  env: YggEnvSafe,
  userId: string,
  clientToken: string,
  profile: McProfile | null,
): Promise<YggToken> {
  await enforceTokenLimit(env, userId);
  const admin = adminClient(env);
  const now = new Date().toISOString();
  const row = {
    access_token: newAccessToken(),
    client_token: clientToken,
    user_id: userId,
    profile_uuid: profile ? hyphenateUuid(profile.uuid) : null,
    profile_name: profile ? profile.name : null,
    issued_at: now,
    expires_at: tokenExpiryIso(),
    revoked: false,
  };
  const { error } = await admin.from("ygg_tokens").insert(row);
  if (error) throw new Error(`no se pudo emitir el token: ${error.message}`);
  return {
    accessToken: row.access_token,
    clientToken: row.client_token,
    userId,
    profileUuid: row.profile_uuid,
    profileName: row.profile_name,
    issuedAt: row.issued_at,
    expiresAt: row.expires_at,
    revoked: false,
  };
}

/** Lee un token vivo por `accessToken` (con o sin `clientToken`). */
export async function findLiveToken(
  env: YggEnvSafe,
  accessToken: string,
  clientToken?: string,
): Promise<YggToken | null> {
  // Los launchers pueden reenviar tokens con guiones: se comparan sin ellos.
  const cleanAccess = accessToken.replace(/-/g, "");
  const cleanClient = clientToken?.replace(/-/g, "");
  const admin = adminClient(env);
  let q = admin.from("ygg_tokens").select("*").eq("access_token", cleanAccess).limit(1);
  if (cleanClient) q = q.eq("client_token", cleanClient);
  const { data, error } = await q.maybeSingle();
  if (error || !data) return null;
  const r = data as Record<string, unknown>;
  if (r["revoked"] === true) return null;
  const expiresAt = r["expires_at"];
  if (typeof expiresAt !== "string" || Date.parse(expiresAt) <= Date.now()) return null;
  if (typeof r["access_token"] !== "string" || typeof r["client_token"] !== "string") return null;
  if (typeof r["user_id"] !== "string") return null;
  return {
    accessToken: r["access_token"] as string,
    clientToken: r["client_token"] as string,
    userId: r["user_id"] as string,
    profileUuid: typeof r["profile_uuid"] === "string" ? (r["profile_uuid"] as string) : null,
    profileName: typeof r["profile_name"] === "string" ? (r["profile_name"] as string) : null,
    issuedAt: typeof r["issued_at"] === "string" ? (r["issued_at"] as string) : "",
    expiresAt: expiresAt as string,
    revoked: false,
  };
}

/** Revoca un token concreto (siempre éxito de cara al protocolo). */
export async function revokeToken(env: YggEnvSafe, accessToken: string): Promise<void> {
  const admin = adminClient(env);
  await admin.from("ygg_tokens").update({ revoked: true }).eq("access_token", accessToken.replace(/-/g, ""));
}

/** Revoca todos los tokens vivos de un usuario (`signout`). */
export async function revokeAllForUser(env: YggEnvSafe, userId: string): Promise<void> {
  const admin = adminClient(env);
  await admin.from("ygg_tokens").update({ revoked: true }).eq("user_id", userId).eq("revoked", false);
}

/** Rota un token: revoca el viejo y emite uno nuevo con el mismo `clientToken`. */
export async function rotateToken(
  env: YggEnvSafe,
  old: YggToken,
  profile: McProfile | null,
): Promise<YggToken> {
  await revokeToken(env, old.accessToken);
  return issueToken(env, old.userId, old.clientToken, profile);
}

/** Registra un `join` del cliente (vive 30 s, clave = `serverId`). */
export async function recordJoin(
  env: YggEnvSafe,
  serverId: string,
  token: YggToken,
  clientIp: string,
): Promise<void> {
  const admin = adminClient(env);
  await admin.from("ygg_joins").upsert(
    {
      server_id: serverId,
      access_token: token.accessToken,
      profile_uuid: token.profileUuid,
      profile_name: token.profileName,
      client_ip: clientIp || "unknown",
      created_at: new Date().toISOString(),
      expires_at: joinExpiryIso(),
    },
    { onConflict: "server_id" },
  );
  // El spec manda: solo el ÚLTIMO join del jugador vale. Se borran los anteriores
  // (best-effort: si falla la limpieza, el hasJoined igual filtra por serverId).
  if (token.profileName) {
    await admin
      .from("ygg_joins")
      .delete()
      .eq("profile_name", token.profileName)
      .neq("server_id", serverId);
  }
}

/** Verifica un `hasJoined` del servidor: devuelve el perfil si la sesión vale. */
export async function checkJoin(
  env: YggEnvSafe,
  username: string,
  serverId: string,
  serverIp: string,
): Promise<McProfile | null> {
  const admin = adminClient(env);
  const { data, error } = await admin
    .from("ygg_joins")
    .select("access_token, profile_uuid, profile_name")
    .eq("server_id", serverId)
    .gt("expires_at", new Date().toISOString())
    .maybeSingle();
  if (error || !data) return null;
  const r = data as { profile_name?: unknown; profile_uuid?: unknown; access_token?: unknown };
  // El spec manda username case-insensitive (así lo compara Mojang).
  if (typeof r.profile_name !== "string" || r.profile_name.toLowerCase() !== username.toLowerCase()) {
    return null;
  }
  if (typeof r.profile_uuid !== "string" || typeof r.access_token !== "string") return null;
  // El token debe seguir vivo (si se revocó tras el join, no entra).
  const live = await findLiveToken(env, r.access_token);
  if (!live || !live.profileUuid || !live.profileName) return null;
  if (live.profileName.toLowerCase() !== username.toLowerCase()) return null;
  // Auditoría (best-effort): marca el join como verificado y desde qué servidor.
  // Si falla (ej: faltan las columnas por no re-pegar el SQL), se registra y
  // la verificación igual vale: el juego entra igual.
  const { error: auditError } = await admin
    .from("ygg_joins")
    .update({ verified_at: new Date().toISOString(), server_ip: serverIp || "unknown" })
    .eq("server_id", serverId);
  if (auditError) {
    console.error("checkJoin: no se pudo auditar la verificación:", auditError.message);
  }
  return { uuid: r.profile_uuid, name: r.profile_name, userId: live.userId };
}

/** Interruptores del juego de una cuenta (`profiles.mc_realms_enabled`, `mc_friends_enabled`). */
// Usa el cliente admin (documentado: la secret key en servidor) porque el
// juego llama sin sesión de Supabase; solo devuelve dos booleanos, nada sensible.
export interface StepFeatures {
  realms: boolean;
  friends: boolean;
  /** IP:PUERTO del servidor propio (null = sin entrada en Realms). */
  serverAddress: string | null;
}

export async function fetchFeatureFlags(env: YggEnvSafe, uuid: string): Promise<StepFeatures | null> {
  const admin = adminClient(env);
  const { data, error } = await admin
    .from("profiles")
    .select("mc_realms_enabled, mc_friends_enabled, mc_server_address")
    .eq("mc_uuid", hyphenateUuid(uuid))
    .maybeSingle();
  if (error || !data) return null;
  const row = data as { mc_realms_enabled?: unknown; mc_friends_enabled?: unknown; mc_server_address?: unknown };
  const addr = typeof row.mc_server_address === "string" && row.mc_server_address.trim() !== ""
    ? row.mc_server_address.trim()
    : null;
  return {
    realms: row.mc_realms_enabled !== false,
    friends: row.mc_friends_enabled !== false,
    serverAddress: addr,
  };
}

/** Amigo para el juego: UUID-MC + nombre (nada más). */
export interface StepFriend {
  id: string;
  name: string;
}

/** Grafo de amistad para el juego: amigos + pendientes en ambos sentidos. */
export interface StepFriendGraph {
  friends: StepFriend[];
  incoming: StepFriend[];
  outgoing: StepFriend[];
}

function toStepFriend(mcUuid: unknown, username: unknown): StepFriend | null {
  if (typeof mcUuid !== "string" || typeof username !== "string" || !mcUuid || !username) return null;
  return { id: mcUuid, name: username };
}

export async function fetchFriendGraph(env: YggEnvSafe, userId: string): Promise<StepFriendGraph> {
  const admin = adminClient(env);
  const empty: StepFriendGraph = { friends: [], incoming: [], outgoing: [] };
  // Amigos: función revocada salvo service_role (igual que la usa `api/`).
  const { data: fr, error: frError } = await admin.rpc("my_friends", { p_user_id: userId });
  if (frError) return empty;
  const friends: StepFriend[] = [];
  for (const r of (fr ?? []) as Array<{ mc_uuid?: unknown; username?: unknown }>) {
    const f = toStepFriend(r.mc_uuid, r.username);
    if (f) friends.push(f);
  }
  // Pendientes en ambos sentidos.
  const { data: pend, error: pendError } = await admin
    .from("friend_requests")
    .select("from_user_id, to_user_id")
    .eq("status", "pending")
    .or(`from_user_id.eq.${userId},to_user_id.eq.${userId}`);
  if (pendError) return { friends, incoming: [], outgoing: [] };
  const rows = (pend ?? []) as Array<{ from_user_id: string; to_user_id: string }>;
  const counterpart = [...new Set(rows.map((r) => (r.from_user_id === userId ? r.to_user_id : r.from_user_id)))];
  const names = new Map<string, StepFriend>();
  if (counterpart.length > 0) {
    const { data: profs } = await admin
      .from("profiles")
      .select("user_id, username, mc_uuid")
      .in("user_id", counterpart);
    for (const p of (profs ?? []) as Array<{ user_id: string; username: unknown; mc_uuid: unknown }>) {
      const f = toStepFriend(p.mc_uuid, p.username);
      if (f) names.set(p.user_id, f);
    }
  }
  const incoming: StepFriend[] = [];
  const outgoing: StepFriend[] = [];
  for (const r of rows) {
    const other = r.from_user_id === userId ? r.to_user_id : r.from_user_id;
    const who = names.get(other);
    if (!who) continue;
    (r.to_user_id === userId ? incoming : outgoing).push(who);
  }
  return { friends, incoming, outgoing };
}

/** Presencia de un amigo para el juego: en línea + última vez visto. */
export interface FriendPresence {
  /** UUID-MC con guiones (como vive en `profiles.mc_uuid`). */
  id: string;
  online: boolean;
  /** Última actividad vista en epoch ms (`0` = sin registro). */
  lastSeen: number;
}

/**
 * Ventana en la que un heartbeat cuenta como "en línea" (5 min).
 * El juego avisa cada ~60 s vía `POST /friends/heartbeat`; si el último
 * aviso es más viejo, el amigo se muestra desconectado aunque su token
 * siga vivo (el token vive 15 días y no mide actividad).
 */
export const HEARTBEAT_ONLINE_WINDOW_MS = 5 * 60 * 1000;

/**
 * Guarda el aviso "sigo online" del juego sobre el token usado (ver ADR-Y14).
 * Best-effort como la auditoría de `checkJoin`: si la escritura falla
 * (ej: columnas aún no aplicadas por no re-pegar el SQL), se registra y
 * el heartbeat igual responde éxito; la presencia degrada al cálculo previo.
 */
export async function touchTokenPresence(
  env: YggEnvSafe,
  accessToken: string,
  status: string,
  seenIso: string,
): Promise<void> {
  const admin = adminClient(env);
  const { error } = await admin
    .from("ygg_tokens")
    .update({ last_seen_at: seenIso, last_status: status })
    .eq("access_token", accessToken.replace(/-/g, ""));
  if (error) {
    console.error("touchTokenPresence: no se pudo guardar el heartbeat:", error.message);
  }
}

/**
 * Presencia de los amigos de un usuario (ver ADR-Y13 y ADR-Y14).
 * - `online`: en tiempo real si el amigo manda heartbeats (último aviso
 *   dentro de `HEARTBEAT_ONLINE_WINDOW_MS` o actividad en un servidor hace
 *   poco); sin heartbeats, como antes: `true` si le queda un token vivo.
 * - `lastSeen`: actividad más reciente entre el último heartbeat
 *   (`ygg_tokens.last_seen_at`), la emisión del token (`issued_at`) y los
 *   joins (`ygg_joins.created_at/verified_at`); `0` si no hay registro.
 * Solo lee con la secret key, igual que el resto de este archivo, y nunca
 * expone filas crudas.
 */
export async function fetchFriendsPresence(env: YggEnvSafe, userId: string): Promise<FriendPresence[]> {
  const graph = await fetchFriendGraph(env, userId);
  if (graph.friends.length === 0) return [];
  const admin = adminClient(env);
  const uuids = [...new Set(graph.friends.map((f) => hyphenateUuid(f.id)))];

  // Dueño (`user_id`) de cada amigo para buscar sus tokens vivos.
  const ownerByUuid = new Map<string, string>();
  const { data: profs } = await admin.from("profiles").select("user_id, mc_uuid").in("mc_uuid", uuids);
  for (const p of (profs ?? []) as Array<{ user_id?: unknown; mc_uuid?: unknown }>) {
    if (typeof p.user_id === "string" && typeof p.mc_uuid === "string") {
      ownerByUuid.set(p.mc_uuid.toLowerCase(), p.user_id);
    }
  }

  // Emisión más reciente por amigo entre sus tokens vivos.
  const issuedByUser = new Map<string, number>();
  const friendUserIds = [...new Set(ownerByUuid.values())];
  if (friendUserIds.length > 0) {
    const { data: toks } = await admin
      .from("ygg_tokens")
      .select("user_id, issued_at")
      .in("user_id", friendUserIds)
      .eq("revoked", false)
      .gt("expires_at", new Date().toISOString());
    for (const t of (toks ?? []) as Array<{ user_id?: unknown; issued_at?: unknown }>) {
      if (typeof t.user_id !== "string" || typeof t.issued_at !== "string") continue;
      const ms = Date.parse(t.issued_at);
      if (Number.isNaN(ms)) continue;
      if (ms > (issuedByUser.get(t.user_id) ?? 0)) issuedByUser.set(t.user_id, ms);
    }
  }

  // Último heartbeat por amigo entre sus tokens vivos (tiempo real).
  // Si las columnas aún no existen (SQL sin re-pegar), la consulta falla y
  // se degrada al cálculo previo sin romper la respuesta.
  const heartbeatByUser = new Map<string, number>();
  if (friendUserIds.length > 0) {
    const { data: beats, error: beatsError } = await admin
      .from("ygg_tokens")
      .select("user_id, last_seen_at")
      .in("user_id", friendUserIds)
      .eq("revoked", false)
      .gt("expires_at", new Date().toISOString());
    if (beatsError) {
      console.error(
        "fetchFriendsPresence: sin columnas de heartbeat, presencia sin tiempo real:",
        beatsError.message,
      );
    } else {
      for (const t of (beats ?? []) as Array<{ user_id?: unknown; last_seen_at?: unknown }>) {
        if (typeof t.user_id !== "string" || typeof t.last_seen_at !== "string") continue;
        const ms = Date.parse(t.last_seen_at);
        if (Number.isNaN(ms)) continue;
        if (ms > (heartbeatByUser.get(t.user_id) ?? 0)) heartbeatByUser.set(t.user_id, ms);
      }
    }
  }

  // Última vez visto en un servidor (joins anunciados y/o verificados).
  const seenByUuid = new Map<string, number>();
  const { data: joins } = await admin
    .from("ygg_joins")
    .select("profile_uuid, created_at, verified_at")
    .in("profile_uuid", uuids);
  for (const j of (joins ?? []) as Array<{
    profile_uuid?: unknown;
    created_at?: unknown;
    verified_at?: unknown;
  }>) {
    if (typeof j.profile_uuid !== "string") continue;
    let best = 0;
    for (const raw of [j.created_at, j.verified_at]) {
      if (typeof raw !== "string") continue;
      const ms = Date.parse(raw);
      if (!Number.isNaN(ms) && ms > best) best = ms;
    }
    if (best > 0) {
      const key = j.profile_uuid.toLowerCase();
      if (best > (seenByUuid.get(key) ?? 0)) seenByUuid.set(key, best);
    }
  }

  const now = Date.now();
  return graph.friends.map((f) => {
    const key = hyphenateUuid(f.id).toLowerCase();
    const owner = ownerByUuid.get(key);
    const tokenMs = owner ? (issuedByUser.get(owner) ?? 0) : 0;
    const beatMs = owner ? (heartbeatByUser.get(owner) ?? 0) : 0;
    const joinMs = seenByUuid.get(key) ?? 0;
    const lastSeen = Math.max(beatMs, tokenMs, joinMs);
    // En línea si la última actividad es reciente; sin heartbeats del amigo
    // se conserva la regla previa (token vivo) para no apagar a clientes
    // que aún no avisan. Con heartbeats viejos, el amigo se apaga aunque el
    // token siga vivo: eso es el tiempo real que faltaba (ADR-Y14).
    const fresh = lastSeen > 0 && now - lastSeen <= HEARTBEAT_ONLINE_WINDOW_MS;
    const legacy = beatMs === 0 && tokenMs > 0;
    return { id: f.id, online: fresh || legacy, lastSeen };
  });
}

/**
 * Respaldo directo de actividad del launcher sobre `profiles` (ADR-Y18):
 * se usa solo cuando el puente con la API no está configurado o falla, para
 * que último inicio y versiones del launcher se rellenen igual. Espeja lo
 * que hace `POST /v1/service/accounts/activity` de la API; best-effort: si
 * la escritura falla (p. ej. columnas aún no aplicadas), se registra y el
 * juego sigue. Usa la secret key en servidor, como el resto de este archivo.
 */
export async function reportLauncherActivity(
  env: YggEnvSafe,
  userId: string,
  datos: { launcherVersion?: string; mcVersion?: string },
): Promise<void> {
  try {
    const payload: Record<string, string> = { last_launcher_at: new Date().toISOString() };
    if (datos.launcherVersion) payload["last_launcher_version"] = datos.launcherVersion;
    if (datos.mcVersion) payload["last_mc_version"] = datos.mcVersion;
    const { error } = await adminClient(env).from("profiles").update(payload).eq("user_id", userId);
    if (error) console.error("reportLauncherActivity:", error.message);
  } catch (e) {
    console.error("reportLauncherActivity:", (e as Error)?.message ?? e);
  }
}

/**
 * Respaldo directo de presencia del launcher sobre `profiles` (ADR-Y18),
 * espejo de `POST /v1/service/accounts/presence` de la API: al venir guarda
 * el SHA-256 del `clientToken` normalizado (sin guiones, minúsculas); al ir,
 * solo apaga si es la sesión vigente. Best-effort como la actividad.
 */
export async function reportLauncherPresence(
  env: YggEnvSafe,
  userId: string,
  clientToken: string | undefined,
  online: boolean,
): Promise<void> {
  try {
    const admin = adminClient(env);
    if (online) {
      const payload: Record<string, unknown> = {
        launcher_online: true,
        last_launcher_at: new Date().toISOString(),
        launcher_revoked_at: null,
      };
      if (clientToken) {
        payload["launcher_client_token_hash"] = await sha256Hex(clientToken.replace(/-/g, "").toLowerCase());
      }
      const { error } = await admin.from("profiles").update(payload).eq("user_id", userId);
      if (error) console.error("reportLauncherPresence:", error.message);
      return;
    }
    if (clientToken) {
      const hash = await sha256Hex(clientToken.replace(/-/g, "").toLowerCase());
      const { data } = await admin
        .from("profiles")
        .select("launcher_client_token_hash")
        .eq("user_id", userId)
        .maybeSingle();
      const actual = (data as { launcher_client_token_hash?: unknown } | null)?.launcher_client_token_hash;
      if (actual !== hash) return;
    }
    const { error } = await admin
      .from("profiles")
      .update({ launcher_online: false, launcher_client_token_hash: null })
      .eq("user_id", userId);
    if (error) console.error("reportLauncherPresence:", error.message);
  } catch (e) {
    console.error("reportLauncherPresence:", (e as Error)?.message ?? e);
  }
}

/** Ajustes de la cuenta para el dashboard del launcher (sin datos sensibles). */
export interface AccountSettings {
  username: string;
  publicProfile: boolean;
  online: boolean;
  lastHealthAt: string | null;
}

export async function fetchAccountSettings(env: YggEnvSafe, userId: string): Promise<AccountSettings | null> {
  const admin = adminClient(env);
  const { data, error } = await admin
    .from("profiles")
    .select("username, launcher_online, last_launcher_at")
    .eq("user_id", userId)
    .maybeSingle();
  if (error || !data) return null;
  const row = data as { username?: unknown; launcher_online?: unknown; last_launcher_at?: unknown };
  return {
    username: typeof row.username === "string" ? row.username : "",
    publicProfile: true,
    online: row.launcher_online === true,
    lastHealthAt: typeof row.last_launcher_at === "string" ? row.last_launcher_at : null,
  };
}

export type UpdateUsernameResult = { ok: true } | { taken: true } | { error: string };

/**
 * Renombra al jugador (unicidad vía RPC como en `api/`). El UUID offline lo
 * sigue el trigger de la BD al cambiar el username, salvo premium enlazado.
 */
export async function updateAccountUsername(
  env: YggEnvSafe,
  userId: string,
  username: string,
): Promise<UpdateUsernameResult> {
  const admin = adminClient(env);
  const { data: taken, error: rpcError } = await admin.rpc("username_taken", { p_username: username });
  if (rpcError) return { error: rpcError.message };
  if (taken === true) return { taken: true };
  const { error } = await admin.from("profiles").update({ username }).eq("user_id", userId);
  if (error) {
    if (error.code === "23505") return { taken: true };
    return { error: error.message };
  }
  return { ok: true };
}

/**
 * Guarda una skin/capa PNG en el bucket público `avatars` de la API
 * (`<user_id>/skin.png|cape.png`, nombre canónico siempre) y enlaza el
 * perfil. Para skins guarda además `skin_model` (`classic` por defecto,
 * `slim` para brazos delgados tipo Alex). Devuelve la URL pública.
 */
export async function storeUploadedTexture(
  env: YggEnvSafe,
  userId: string,
  kind: "skin" | "cape",
  bytes: Uint8Array,
  skinModel: "classic" | "slim" = "classic",
): Promise<string | null> {
  const admin = adminClient(env);
  const path = `${userId}/${kind}.png`;
  const { error } = await admin.storage
    .from("avatars")
    .upload(path, new Blob([bytes.buffer as ArrayBuffer], { type: "image/png" }), { upsert: true, contentType: "image/png" });
  if (error) {
    console.error(`storeUploadedTexture (${kind}):`, error.message);
    return null;
  }
  const url = admin.storage.from("avatars").getPublicUrl(path).data.publicUrl;
  if (kind === "skin") {
    await admin.from("profiles").update({ skin_url: url, skin_model: skinModel }).eq("user_id", userId);
  } else {
    await admin.from("profiles").update({ cape_url: url }).eq("user_id", userId);
  }
  return url;
}

/**
 * Borra la cuenta Step completa (auth + perfil en cascada) y revoca los
 * tokens Yggdrasil. Devuelve el mensaje de error o null si salió bien.
 */
export async function deleteStepAccount(env: YggEnvSafe, userId: string): Promise<string | null> {
  const admin = adminClient(env);
  await revokeAllForUser(env, userId);
  const { error } = await admin.auth.admin.deleteUser(userId);
  if (error) {
    console.error("deleteStepAccount:", error.message);
    return error.message;
  }
  return null;
}
