// Endpoints internos para el servicio Yggdrasil (solo servidor a servidor).
// Autenticación: cabecera `X-Service-Token` igual a SERVICE_TOKEN_API
// (secreto compartido entre Workers, jamás expuesto a clientes).
// Registra/valida cuentas y recibe actividad/presencia del launcher, y
// devuelve SOLO lo necesario para jugar (nunca tokens de sesión de Step).

import { Hono } from "hono";
import { createClient } from "@supabase/supabase-js";
import type { AppEnv } from "../../types/app";
import { getEnv, type SafeEnv } from "../../env";
import { ok, fail } from "../../lib/respond";
import { supabaseAdmin } from "../../lib/supabase";
import { rateLimit, rateLimitPresets } from "../../middleware/rate-limit";
import { validateJson, validateParam } from "../../middleware/validate";
import {
  activitySchema,
  idParamSchema,
  presenceSchema,
  serviceLoginSchema,
  serviceRegisterSchema,
} from "../../schemas/v1/service";

export const serviceRoutes = new Hono<AppEnv>();

/** Comparación en tiempo (aprox.) constante del token de servicio. */
function tokenValido(recibido: string, esperado: string): boolean {
  if (!recibido || !esperado || recibido.length !== esperado.length) return false;
  let dif = 0;
  for (let i = 0; i < esperado.length; i++) dif |= esperado.charCodeAt(i) ^ recibido.charCodeAt(i);
  return dif === 0;
}

// Guarda global del servicio: sin token compartido configurado no hay servicio.
serviceRoutes.use("*", async (c, next) => {
  let env: SafeEnv;
  try {
    env = getEnv(c);
  } catch {
    return fail(c, { code: "server_misconfigured", message: "Servicio no disponible.", status: 500 });
  }
  if (!env.serviceToken) {
    console.error(`[${c.get("requestId")}] [env] falta la variable: SERVICE_TOKEN_API`);
    return fail(c, { code: "server_misconfigured", message: "Servicio no disponible.", status: 500 });
  }
  const recibido = c.req.header("X-Service-Token")?.trim() ?? "";
  if (!tokenValido(recibido, env.serviceToken)) {
    return fail(c, { code: "unauthorized", message: "No autorizado.", status: 401 });
  }
  await next();
});

function anonClient(env: SafeEnv) {
  return createClient(env.supabaseUrl, env.supabasePublishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function sha256Hex(texto: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texto));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function normalizarClientToken(token: string): string {
  return token.replace(/-/g, "").toLowerCase();
}

interface NecessaryRow {
  username: string;
  avatar_url: string | null;
  skin_url: string | null;
  cape_url: string | null;
  skin_model: string | null;
  bio: string | null;
  mc_uuid: string | null;
}

/** Lo necesario para jugar Minecraft: nada de tokens de Step ni email. */
async function cargarNecesario(env: SafeEnv, userId: string, requestId?: string) {
  const { data, error } = await supabaseAdmin(env)
    .from("profiles")
    .select("username, avatar_url, skin_url, cape_url, skin_model, bio, mc_uuid")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) {
    // Sin esto, un 404 profile_not_found es indistinguible entre "no hay perfil"
    // y "la consulta reventó" (p. ej. falta re-pegar el install.sql nuevo).
    console.error(`[${requestId ?? "sin-id"}] cargarNecesario:`, error.message);
    return null;
  }
  if (!data) return null;
  const r = data as NecessaryRow;
  return {
    id: userId,
    username: r.username,
    mcUuid: r.mc_uuid,
    avatarUrl: r.avatar_url,
    skinUrl: r.skin_url,
    capeUrl: r.cape_url,
    skinModel: r.skin_model === "slim" ? "slim" : "classic",
    bio: r.bio,
  };
}

// POST /v1/service/auth/register — alta de cuenta Step (sin devolver sesión).
serviceRoutes.post(
  "/auth/register",
  rateLimit(rateLimitPresets.sensitive),
  validateJson(serviceRegisterSchema),
  async (c) => {
    const input = c.req.valid("json");
    let env;
    try {
      env = getEnv(c);
    } catch {
      return fail(c, { code: "server_misconfigured", message: "Servicio no disponible.", status: 500 });
    }
    const admin = supabaseAdmin(env);

    const { data: taken, error: takenError } = await admin.rpc("username_taken", {
      p_username: input.username,
    });
    if (takenError) {
      console.error(`[${c.get("requestId")}] service register: error rpc:`, takenError.message);
      return fail(c, { code: "internal_error", message: "Error interno.", status: 500 });
    }
    if (taken === true) {
      return fail(c, { code: "username_taken", message: "Ese usuario ya está en uso.", status: 409 });
    }

    const { data: created, error: createError } = await admin.auth.admin.createUser({
      email: input.email,
      password: input.password,
      email_confirm: true,
      user_metadata: { username: input.username },
    });
    if (createError || !created.user) {
      const msg = createError?.message ?? "";
      if (/username_taken/.test(msg)) {
        return fail(c, { code: "username_taken", message: "Ese usuario ya está en uso.", status: 409 });
      }
      if (/already|registered|exists/i.test(msg)) {
        return fail(c, { code: "email_taken", message: "Ese email ya está registrado.", status: 409 });
      }
      if (/password/i.test(msg)) {
        return fail(c, { code: "weak_password", message: "Esa contraseña no es válida.", status: 400 });
      }
      console.error(`[${c.get("requestId")}] service register: error createUser:`, msg);
      return fail(c, { code: "internal_error", message: "Error interno.", status: 500 });
    }

    const info = await cargarNecesario(env, created.user.id, c.get("requestId"));
    if (!info) {
      console.error(`[${c.get("requestId")}] service register: sin perfil tras el alta`);
      return fail(c, { code: "internal_error", message: "Error interno.", status: 500 });
    }
    return ok(c, info, 201);
  },
);

// POST /v1/service/auth/login — valida credenciales y devuelve lo necesario.
// Ojo: NO toca `last_seen_at` (esa es solo de la web; ver cuentas.md).
serviceRoutes.post(
  "/auth/login",
  rateLimit(rateLimitPresets.sensitive),
  validateJson(serviceLoginSchema),
  async (c) => {
    const input = c.req.valid("json");
    let env;
    try {
      env = getEnv(c);
    } catch {
      return fail(c, { code: "server_misconfigured", message: "Servicio no disponible.", status: 500 });
    }
    const admin = supabaseAdmin(env);
    const invalid = () =>
      fail(c, { code: "invalid_credentials", message: "Credenciales inválidas.", status: 401 });

    let email = input.identifier.trim();
    if (!email.includes("@")) {
      const { data: resolved, error: resolveError } = await admin.rpc("email_for_username", {
        p_username: email,
      });
      if (resolveError) {
        console.error(`[${c.get("requestId")}] service login: error rpc:`, resolveError.message);
        return fail(c, { code: "internal_error", message: "Error interno.", status: 500 });
      }
      if (!resolved) return invalid();
      email = resolved as string;
    }

    const { data: signed, error: signError } = await anonClient(env).auth.signInWithPassword({
      email: email.toLowerCase(),
      password: input.password,
    });
    if (signError || !signed.user) return invalid();

    const info = await cargarNecesario(env, signed.user.id, c.get("requestId"));
    if (!info) {
      return fail(c, { code: "profile_not_found", message: "Perfil no encontrado.", status: 404 });
    }
    return ok(c, info);
  },
);

// GET /v1/service/accounts/:id — cargar lo necesario de una cuenta por su UUID.
serviceRoutes.get(
  "/accounts/:id",
  rateLimit(rateLimitPresets.account),
  validateParam(idParamSchema),
  async (c) => {
    let env;
    try {
      env = getEnv(c);
    } catch {
      return fail(c, { code: "server_misconfigured", message: "Servicio no disponible.", status: 500 });
    }
    const info = await cargarNecesario(env, c.req.valid("param").id, c.get("requestId"));
    if (!info) {
      return fail(c, { code: "not_found", message: "Cuenta no encontrada.", status: 404 });
    }
    return ok(c, info);
  },
);

// POST /v1/service/accounts/activity — el launcher arrancó/jugó (solo Yggdrasil escribe esto).
serviceRoutes.post(
  "/accounts/activity",
  rateLimit(rateLimitPresets.account),
  validateJson(activitySchema),
  async (c) => {
    const input = c.req.valid("json");
    let env;
    try {
      env = getEnv(c);
    } catch {
      return fail(c, { code: "server_misconfigured", message: "Servicio no disponible.", status: 500 });
    }
    const payload: Record<string, string> = { last_launcher_at: new Date().toISOString() };
    if (input.launcherVersion) payload.last_launcher_version = input.launcherVersion;
    if (input.mcVersion) payload.last_mc_version = input.mcVersion;

    const { data, error } = await supabaseAdmin(env)
      .from("profiles")
      .update(payload)
      .eq("user_id", input.userId)
      .select("user_id");
    if (error) {
      console.error(`[${c.get("requestId")}] service activity:`, error.message);
      return fail(c, { code: "internal_error", message: "Error interno.", status: 500 });
    }
    if (!data || data.length === 0) {
      return fail(c, { code: "not_found", message: "Cuenta no encontrada.", status: 404 });
    }
    return ok(c, { updated: true });
  },
);

// POST /v1/service/accounts/presence — presencia de la sesión del launcher.
serviceRoutes.post(
  "/accounts/presence",
  rateLimit(rateLimitPresets.account),
  validateJson(presenceSchema),
  async (c) => {
    const input = c.req.valid("json");
    let env;
    try {
      env = getEnv(c);
    } catch {
      return fail(c, { code: "server_misconfigured", message: "Servicio no disponible.", status: 500 });
    }
    const admin = supabaseAdmin(env);

    if (input.online) {
      const hash = await sha256Hex(normalizarClientToken(input.clientToken as string));
      const { data, error } = await admin
        .from("profiles")
        .update({
          launcher_online: true,
          launcher_client_token_hash: hash,
          launcher_revoked_at: null,
          last_launcher_at: new Date().toISOString(),
        })
        .eq("user_id", input.userId)
        .select("user_id");
      if (error) {
        console.error(`[${c.get("requestId")}] service presence on:`, error.message);
        return fail(c, { code: "internal_error", message: "Error interno.", status: 500 });
      }
      if (!data || data.length === 0) {
        return fail(c, { code: "not_found", message: "Cuenta no encontrada.", status: 404 });
      }
      return ok(c, { online: true });
    }

    // Offline: con clientToken solo apaga si es la sesión vigente; sin token, apaga igual.
    const { data: current } = await admin
      .from("profiles")
      .select("launcher_online, launcher_client_token_hash")
      .eq("user_id", input.userId)
      .maybeSingle();
    if (!current) {
      return fail(c, { code: "not_found", message: "Cuenta no encontrada.", status: 404 });
    }
    const row = current as { launcher_online: boolean | null; launcher_client_token_hash: string | null };
    if (input.clientToken) {
      const hash = await sha256Hex(normalizarClientToken(input.clientToken));
      if (row.launcher_client_token_hash !== hash) {
        return ok(c, { online: row.launcher_online === true });
      }
    }
    const { error } = await admin
      .from("profiles")
      .update({ launcher_online: false, launcher_client_token_hash: null })
      .eq("user_id", input.userId);
    if (error) {
      console.error(`[${c.get("requestId")}] service presence off:`, error.message);
      return fail(c, { code: "internal_error", message: "Error interno.", status: 500 });
    }
    return ok(c, { online: false });
  },
);

// GET /v1/service/presence — ¿sigue viva la sesión del launcher de este clientToken?
// Token del launcher por cabecera `X-Launcher-Client-Token` (nunca en la URL).
// `known` distingue "cerrada desde la web" (hay hash, online=false) de
// "nunca reportada" (sin hash): Yggdrasil solo corta en el primer caso.
serviceRoutes.get(
  "/presence",
  rateLimit(rateLimitPresets.account),
  async (c) => {
    let env;
    try {
      env = getEnv(c);
    } catch {
      return fail(c, { code: "server_misconfigured", message: "Servicio no disponible.", status: 500 });
    }
    const token = c.req.header("X-Launcher-Client-Token")?.trim() ?? "";
    if (!token) return ok(c, { online: false, known: false });
    const hash = await sha256Hex(normalizarClientToken(token));
    const { data } = await supabaseAdmin(env)
      .from("profiles")
      .select("launcher_online")
      .eq("launcher_client_token_hash", hash)
      .maybeSingle();
    if (!data) return ok(c, { online: false, known: false });
    return ok(c, { online: (data as { launcher_online?: boolean }).launcher_online === true, known: true });
  },
);
