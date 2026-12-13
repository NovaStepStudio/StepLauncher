// Cuenta propia v1: solo la cuenta (perfil mínimo + avatar). Sin email ni
// contraseña cambiables por API (solo por ticket, ADR-018), sin presencia,
// sin banner, sin cosméticos, sin privacidad: cuenta y punto.
// TODOS los endpoints exigen sesión: el dueño sale del Bearer, nunca del cliente.

import { Hono, type Context } from "hono";
import type { AppEnv } from "../../types/app";
import { getEnv, type SafeEnv } from "../../env";
import { ok, fail } from "../../lib/respond";
import { supabaseAdmin, supabaseForUser } from "../../lib/supabase";
import { requireAuth, getBearerToken } from "../../middleware/auth";
import { rateLimit, rateLimitPresets } from "../../middleware/rate-limit";
import { validateJson } from "../../middleware/validate";
import { updateProfileSchema } from "../../schemas/v1/account";
import { imageInfo } from "../../lib/images";

export const accountRoutes = new Hono<AppEnv>();

interface ProfileRow {
  username: string;
  avatar_url: string | null;
  skin_url: string | null;
  cape_url: string | null;
  skin_model: string | null;
  bio: string | null;
  mc_uuid: string | null;
  created_at: string | null;
  last_seen_at: string | null;
  last_launcher_at: string | null;
  last_launcher_version: string | null;
  last_mc_version: string | null;
  launcher_online: boolean;
}

/** Fechas de Auth (fuente autoritativa): creación de la cuenta y última sesión. */
interface AuthDates {
  createdAt: string | null;
  lastSessionAt: string | null;
}

/**
 * La más reciente de las fechas dadas (ignora nulas). `lastSignInAt` de Auth
 * y `last_seen_at` (login web) se actualizan en momentos distintos: con
 * precedencia fija uno tapaba al otro y el panel mostraba "—" o un dato viejo.
 */
function ultimaFecha(...fechas: Array<string | null | undefined>): string | null {
  let mejor: string | null = null;
  let mejorMs = -Infinity;
  for (const f of fechas) {
    if (!f) continue;
    const ms = Date.parse(f);
    if (Number.isNaN(ms)) continue;
    if (ms > mejorMs) {
      mejorMs = ms;
      mejor = f;
    }
  }
  return mejor;
}

function profileShape(
  userId: string,
  email: string | null,
  profile: ProfileRow | null,
  dates?: AuthDates,
) {
  return {
    id: userId,
    email,
    username: profile?.username ?? null,
    // Sin avatar propio: null (la web muestra por defecto el avatar de la skin).
    avatarUrl: profile?.avatar_url ?? null,
    skinUrl: profile?.skin_url ?? null,
    capeUrl: profile?.cape_url ?? null,
    // Modelo de brazos: 'slim' (Alex) solo si la columna lo dice; el resto clásico.
    skinModel: profile?.skin_model === "slim" ? "slim" : "classic",
    bio: profile?.bio ?? null,
    // UUID de Minecraft: se deriva del username (offline) y cambia con él.
    mcUuid: profile?.mc_uuid ?? null,
    createdAt: dates?.createdAt ?? profile?.created_at ?? null,
    // Máximo entre el último sign-in de Auth (web, launcher vía servicio o
    // directo) y el último login web guardado en el perfil.
    lastSessionAt: ultimaFecha(dates?.lastSessionAt, profile?.last_seen_at),
    // Actividad del launcher: solo la escribe Yggdrasil vía /v1/service/* (ADR-020).
    lastLauncherAt: profile?.last_launcher_at ?? null,
    lastLauncherVersion: profile?.last_launcher_version ?? null,
    lastMcVersion: profile?.last_mc_version ?? null,
    launcherOnline: profile?.launcher_online === true,
  };
}

/** Lee el perfil propio con RLS (null si aún no existe la fila). */
async function ownProfile(env: SafeEnv, token: string, userId: string) {
  const { data, error } = await supabaseForUser(env, token)
    .from("profiles")
    .select("username, avatar_url, skin_url, cape_url, skin_model, bio, mc_uuid, created_at, last_seen_at, last_launcher_at, last_launcher_version, last_mc_version, launcher_online")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new Error(`profile_read: ${error.message}`);
  return (data as ProfileRow | null) ?? null;
}

/** Contexto autenticado común: user + token + env, o respuesta de error. */
function authed(c: Context<AppEnv>) {
  const user = c.get("user");
  const token = getBearerToken(c);
  if (!user || !token) return null;
  try {
    return { user, token, env: getEnv(c) };
  } catch {
    return null;
  }
}

// GET /v1/accounts/me — perfil propio completo.
accountRoutes.get("/me", rateLimit(rateLimitPresets.account), requireAuth(), async (c) => {
  const a = authed(c);
  if (!a) {
    return fail(c, { code: "unauthorized", message: "Autenticación requerida.", status: 401 });
  }
  try {
    const profile = await ownProfile(a.env, a.token, a.user.id);
    // createdAt sale de profiles.created_at (ver profileShape); lastSessionAt se
    // intenta desde Auth y, si el admin no responde, cae a last_seen_at (login).
    const { data: authUser, error: authError } = await supabaseAdmin(a.env).auth.admin.getUserById(a.user.id);
    if (authError) {
      console.error(`[${c.get("requestId")}] me: fechas de Auth no disponibles:`, authError.message);
    }
    return ok(
      c,
      profileShape(a.user.id, a.user.email ?? null, profile, {
        createdAt: authUser?.user?.created_at ?? null,
        lastSessionAt: authUser?.user?.last_sign_in_at ?? null,
      }),
    );
  } catch (e) {
    console.error(`[${c.get("requestId")}] me:`, (e as Error).message);
    return fail(c, { code: "internal_error", message: "Error interno.", status: 500 });
  }
});

// PATCH /v1/accounts/me — cambiar username y/o bio (al menos un campo).
// Cambiar el username cambia también el UUID de Minecraft (se deriva del
// nombre): la web debe avisar antes de guardar.
accountRoutes.patch(
  "/me",
  rateLimit(rateLimitPresets.account),
  requireAuth(),
  validateJson(updateProfileSchema),
  async (c) => {
    const a = authed(c);
    if (!a) {
      return fail(c, { code: "unauthorized", message: "Autenticación requerida.", status: 401 });
    }
    const input = c.req.valid("json");
    const admin = supabaseAdmin(a.env);
    const userClient = supabaseForUser(a.env, a.token);

    try {
      const current = await ownProfile(a.env, a.token, a.user.id);

      if (input.username && (!current || current.username.toLowerCase() !== input.username.toLowerCase())) {
        const { data: taken, error: takenError } = await admin.rpc("username_taken", {
          p_username: input.username,
        });
        if (takenError) throw new Error(`username_check: ${takenError.message}`);
        if (taken === true) {
          return fail(c, { code: "username_taken", message: "Ese usuario ya está en uso.", status: 409 });
        }
      }

      const payload: { username?: string; bio?: string | null } = {};
      if (input.username) payload.username = input.username;
      // Vacío = sin descripción (se guarda null).
      if (input.bio !== undefined) payload.bio = input.bio.trim() === "" ? null : input.bio;

      let row: ProfileRow | null;
      if (current) {
        const { data, error } = await userClient
          .from("profiles")
          .update(payload)
          .eq("user_id", a.user.id)
          .select("username, avatar_url, skin_url, cape_url, skin_model, bio, mc_uuid, created_at, last_seen_at, last_launcher_at, last_launcher_version, last_mc_version, launcher_online")
          .single();
        if (error) {
          if (error.code === "23505") {
            return fail(c, { code: "username_taken", message: "Ese usuario ya está en uso.", status: 409 });
          }
          throw new Error(`profile_update: ${error.message}`);
        }
        row = data as ProfileRow;
      } else {
        // Sin fila (cuenta anterior al trigger): se crea con lo recibido.
        const username = payload.username ?? `jugador-${a.user.id.slice(0, 8)}`;
        const { data, error } = await userClient
          .from("profiles")
          .insert({
            user_id: a.user.id,
            username,
            bio: payload.bio ?? null,
          })
          .select("username, avatar_url, skin_url, cape_url, skin_model, bio, mc_uuid, created_at, last_seen_at, last_launcher_at, last_launcher_version, last_mc_version, launcher_online")
          .single();
        if (error) {
          if (error.code === "23505") {
            return fail(c, { code: "username_taken", message: "Ese usuario ya está en uso.", status: 409 });
          }
          throw new Error(`profile_create: ${error.message}`);
        }
        row = data as ProfileRow;
      }

      return ok(c, profileShape(a.user.id, a.user.email ?? null, row));
    } catch (e) {
      console.error(`[${c.get("requestId")}] patch me:`, (e as Error).message);
      return fail(c, { code: "internal_error", message: "Error interno.", status: 500 });
    }
  },
);

/** Avatar: PNG/JPEG/WebP cuadrado de 128×128 a 512×512, ≤5 MB (bucket público). */
const AVATAR_MAX_BYTES = 5 * 1024 * 1024;
const AVATAR_MIN_PX = 128;
const AVATAR_MAX_PX = 512;
const AVATAR_MIME = { png: "image/png", jpg: "image/jpeg", webp: "image/webp" } as const;

// POST /v1/accounts/me/avatar — subir avatar personalizado (cuadrado, bucket público).
// Sin avatar propio, `avatar_url` queda null y la web muestra el de la skin.
accountRoutes.post("/me/avatar", rateLimit(rateLimitPresets.account), requireAuth(), async (c) => {
  const a = authed(c);
  if (!a) {
    return fail(c, { code: "unauthorized", message: "Autenticación requerida.", status: 401 });
  }
  const body = await c.req.parseBody();
  const raw = body["avatar"];
  const file = Array.isArray(raw) ? raw[0] : raw;
  if (!(file instanceof File) || file.size === 0) {
    return fail(c, { code: "validation_error", message: "Falta la imagen (campo `avatar`).", status: 400 });
  }
  if (file.size > AVATAR_MAX_BYTES) {
    return fail(c, { code: "file_too_large", message: "Máximo 5 MB.", status: 400 });
  }
  const info = await imageInfo(file);
  if (!info || info.format === "gif") {
    return fail(c, { code: "invalid_file_type", message: "Solo PNG, JPEG o WebP.", status: 400 });
  }
  if (info.width !== info.height) {
    return fail(c, { code: "invalid_dimensions", message: "El avatar debe ser cuadrado (relación 1:1).", status: 400 });
  }
  if (info.width < AVATAR_MIN_PX || info.width > AVATAR_MAX_PX) {
    return fail(c, {
      code: "invalid_dimensions",
      message: `El avatar debe medir entre ${AVATAR_MIN_PX}×${AVATAR_MIN_PX} y ${AVATAR_MAX_PX}×${AVATAR_MAX_PX} píxeles.`,
      status: 400,
    });
  }

  const path = `${a.user.id}/avatar.${info.format}`;
  const mime = AVATAR_MIME[info.format];
  const userClient = supabaseForUser(a.env, a.token);

  const { error: upError } = await userClient.storage
    .from("avatars")
    .upload(path, file, { contentType: mime, upsert: true });
  if (upError) {
    console.error(`[${c.get("requestId")}] avatar: error storage:`, upError.message);
    return fail(c, { code: "upload_failed", message: "No se pudo guardar el avatar.", status: 500 });
  }

  const publicUrl = userClient.storage.from("avatars").getPublicUrl(path).data.publicUrl;

  await userClient.from("profiles").update({ avatar_url: publicUrl }).eq("user_id", a.user.id);

  return ok(c, { avatarUrl: publicUrl });
});

// POST /v1/accounts/me/launcher-session/revoke — cerrar la sesión del launcher
// desde la cuenta: Yggdrasil deja de validar ese clientToken (presencia offline).
accountRoutes.post("/me/launcher-session/revoke", rateLimit(rateLimitPresets.account), requireAuth(), async (c) => {
  const a = authed(c);
  if (!a) {
    return fail(c, { code: "unauthorized", message: "Autenticación requerida.", status: 401 });
  }
  await supabaseForUser(a.env, a.token)
    .from("profiles")
    .update({ launcher_online: false, launcher_revoked_at: new Date().toISOString() })
    .eq("user_id", a.user.id);
  return ok(c, { online: false });
});

/** Textura de Minecraft (skin/capa): PNG real ≤1 MB en el bucket público `avatars/<user_id>/`. */
const TEXTURA_MAX_BYTES = 1024 * 1024;

async function subirTextura(c: Context<AppEnv>, kind: "skin" | "cape") {
  const a = authed(c);
  if (!a) {
    return fail(c, { code: "unauthorized", message: "Autenticación requerida.", status: 401 });
  }
  const body = await c.req.parseBody();
  const raw = body[kind];
  const file = Array.isArray(raw) ? raw[0] : raw;
  if (!(file instanceof File) || file.size === 0) {
    return fail(c, { code: "validation_error", message: `Falta la imagen (campo \`${kind}\`).`, status: 400 });
  }
  if (file.size > TEXTURA_MAX_BYTES) {
    return fail(c, { code: "file_too_large", message: "Máximo 1 MB.", status: 400 });
  }
  const info = await imageInfo(file);
  if (!info || info.format !== "png") {
    return fail(c, { code: "invalid_file_type", message: "Solo PNG.", status: 400 });
  }

  // Modelo de brazos (solo skin): 'slim' (Alex) o 'classic'/'normal' (Steve).
  // Ausente = clásico. El nombre original del archivo nunca manda: en el
  // bucket siempre se guarda como skin.png/cape.png (canónico).
  let skinModel: "classic" | "slim" = "classic";
  if (kind === "skin") {
    const crudo = body["model"];
    const valor = (Array.isArray(crudo) ? crudo[0] : crudo);
    if (typeof valor === "string" && valor.trim() !== "") {
      const normalizado = valor.trim().toLowerCase();
      if (normalizado === "slim") skinModel = "slim";
      else if (normalizado === "classic" || normalizado === "normal" || normalizado === "default") skinModel = "classic";
      else {
        return fail(c, { code: "validation_error", message: "El modelo de skin no es válido (normal o slim).", status: 400 });
      }
    }
  }

  const path = `${a.user.id}/${kind}.png`;
  const userClient = supabaseForUser(a.env, a.token);

  const { error: upError } = await userClient.storage
    .from("avatars")
    .upload(path, file, { contentType: "image/png", upsert: true });
  if (upError) {
    console.error(`[${c.get("requestId")}] ${kind}: error storage:`, upError.message);
    return fail(c, {
      code: "upload_failed",
      message: kind === "skin" ? "No se pudo guardar la skin." : "No se pudo guardar la capa.",
      status: 500,
    });
  }

  const publicUrl = userClient.storage.from("avatars").getPublicUrl(path).data.publicUrl;
  if (kind === "skin") {
    await userClient.from("profiles").update({ skin_url: publicUrl, skin_model: skinModel }).eq("user_id", a.user.id);
    return ok(c, { skinUrl: publicUrl, skinModel });
  }
  await userClient.from("profiles").update({ cape_url: publicUrl }).eq("user_id", a.user.id);
  return ok(c, { capeUrl: publicUrl });
}

// POST /v1/accounts/me/skin — subir skin de Minecraft (PNG ≤1 MB).
accountRoutes.post("/me/skin", rateLimit(rateLimitPresets.account), requireAuth(), (c) => subirTextura(c, "skin"));

// POST /v1/accounts/me/cape — subir capa de Minecraft (PNG ≤1 MB).
accountRoutes.post("/me/cape", rateLimit(rateLimitPresets.account), requireAuth(), (c) => subirTextura(c, "cape"));
