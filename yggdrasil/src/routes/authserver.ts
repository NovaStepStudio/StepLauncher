// Dominio authserver: login, refresco, validación y revocación de tokens.
// Formatos exactos del spec Yggdrasil (nada de sobre de `api/`).
// Los usuarios se verifican en Supabase (misma base que `api/`).

import { Hono } from "hono";
import type { McProfile, YggEnv } from "../types/app";
import { getEnv } from "../env";
import { newClientToken, stripUuid } from "../lib/crypto";
import {
  invalidCredentials,
  invalidToken,
  serializeProfile,
  serializeUser,
  yggError,
} from "../lib/ygg";
import {
  fetchMcProfile,
  fetchProfileByName,
  findLiveToken,
  issueToken,
  resolveEmail,
  revokeAllForUser,
  revokeToken,
  rotateToken,
  verifyCredentials,
} from "../lib/store";
import {
  loginCuentaStep,
  presenciaDe,
  reportarActividad,
  reportarPresencia,
} from "../lib/stepapi";
import { rateLimit, rateLimitPresets } from "../middleware/rate-limit";
import { validateJson } from "../middleware/validate";
import {
  authenticateSchema,
  refreshSchema,
  signoutSchema,
  tokenPairSchema,
  validateSchema,
} from "../schemas/ygg";

export const authserver = new Hono<YggEnv>();

// POST /authserver/authenticate — email o usuario + contraseña → tokens + perfil.
authserver.post(
  "/authenticate",
  rateLimit(rateLimitPresets.sensitive),
  validateJson(authenticateSchema),
  async (c) => {
    const input = c.req.valid("json");
    let env;
    try {
      env = getEnv(c);
    } catch (e) {
      throw e;
    }

    // Fuente de la cuenta: con puente a la API configurado, valida ahí y trae
    // lo necesario para jugar; sin puente —o si el puente falla por
    // configuración/red (ADR-Y18)— directo contra Supabase (como antes).
    // Solo un `invalid_credentials` explícito de la API es "contraseña mala":
    // enmascarar un token de servicio distinto como credenciales inválidas
    // dejaba fuera a cuentas correctas sin pista en el cliente.
    let login: { userId: string } | null = null;
    let profile: McProfile | null = null;
    if (env.stepApiToken) {
      const r = await loginCuentaStep(env, input.username, input.password);
      if (r.info) {
        if (!r.info.mcUuid) {
          return yggError(c, 403, "ForbiddenOperationException", "La cuenta no tiene perfil de juego.");
        }
        login = { userId: r.info.id };
        profile = { uuid: r.info.mcUuid, name: r.info.username, userId: r.info.id };
      } else if (r.code === "invalid_credentials") {
        return invalidCredentials(c);
      } else {
        console.error(
          `[auth] puente API no disponible (estado ${r.status}, código ${r.code || "sin-code"}): validando directo contra Supabase`,
        );
      }
    }
    if (!profile) {
      // El identificador puede ser email o nombre de jugador (non_email_login).
      const email = await resolveEmail(env, input.username);
      if (!email) return invalidCredentials(c);

      const verificado = await verifyCredentials(env, email, input.password);
      if (!verificado) return invalidCredentials(c);
      login = verificado;

      // Perfil Minecraft del usuario (username + mc_uuid de `profiles`).
      profile = await fetchMcProfile(env, login.userId);
      // Si entró con nombre de perfil distinto al username actual, revalidar.
      if (!profile && !email.includes("@")) {
        profile = await fetchProfileByName(env, input.username);
      }
      if (!profile) {
        return yggError(c, 403, "ForbiddenOperationException", "La cuenta no tiene perfil de juego.");
      }
    }
    if (!login) return invalidCredentials(c);

    const clientToken =
      typeof input.clientToken === "string" && input.clientToken.length > 0
        ? input.clientToken
        : newClientToken();
    const token = await issueToken(env, login.userId, clientToken, profile);

    // Actividad + presencia del launcher ante la API (best-effort, nunca bloquea).
    await reportarActividad(env, login.userId, {
      launcherVersion: input.launcherVersion,
      mcVersion: input.mcVersion,
    });
    await reportarPresencia(env, login.userId, token.clientToken, true);

    return c.json({
      accessToken: token.accessToken,
      clientToken: token.clientToken,
      availableProfiles: [serializeProfile(profile.uuid, profile.name)],
      selectedProfile: serializeProfile(profile.uuid, profile.name),
      ...(input.requestUser ? { user: serializeUser(login.userId) } : {}),
    });
  },
);

// POST /authserver/refresh — revoca el viejo y emite uno nuevo.
authserver.post(
  "/refresh",
  rateLimit(rateLimitPresets.account),
  validateJson(refreshSchema),
  async (c) => {
    const input = c.req.valid("json");
    let env;
    try {
      env = getEnv(c);
    } catch (e) {
      throw e;
    }

    const old = await findLiveToken(env, input.accessToken, input.clientToken);
    if (!old) {
      return yggError(c, 403, "ForbiddenOperationException", "Invalid token.", "Token does not exist");
    }

    // Selección de perfil: el launcher StepLauncher SIEMPRE manda `selectedProfile`
    // en el refresh, así que si el token ya tiene perfil atado y piden el MISMO,
    // se acepta como refresco normal. Solo es error si intentan atar uno DISTINTO.
    if (input.selectedProfile && old.profileUuid) {
      if (stripUuid(old.profileUuid) !== input.selectedProfile.id) {
        return yggError(c, 400, "IllegalArgumentException", "Access token already has a profile assigned.");
      }
    } else if (input.selectedProfile) {
      const current = await fetchMcProfile(env, old.userId);
      if (
        !current ||
        stripUuid(current.uuid) !== input.selectedProfile.id ||
        current.name !== input.selectedProfile.name
      ) {
        return yggError(c, 403, "ForbiddenOperationException", "Invalid token.");
      }
      const rotated = await rotateToken(env, old, current);
      await reportarPresencia(env, old.userId, rotated.clientToken, true);
      await reportarActividad(env, old.userId, {
        launcherVersion: input.launcherVersion,
        mcVersion: input.mcVersion,
      });
      return c.json({
        accessToken: rotated.accessToken,
        clientToken: rotated.clientToken,
        selectedProfile: serializeProfile(current.uuid, current.name),
        ...(input.requestUser ? { user: serializeUser(old.userId) } : {}),
      });
    }

    // Refresco normal: conserva el perfil atado (puede ser null si la cuenta no tenía).
    // El nombre se refresca desde la base por si cambió en la web/`api/`.
    const fresh = await fetchMcProfile(env, old.userId);
    const keep =
      old.profileUuid && old.profileName
        ? { uuid: old.profileUuid, name: fresh?.name ?? old.profileName, userId: old.userId }
        : fresh;
    const rotated = await rotateToken(env, old, keep);
    await reportarPresencia(env, old.userId, rotated.clientToken, true);
      await reportarActividad(env, old.userId, {
        launcherVersion: input.launcherVersion,
        mcVersion: input.mcVersion,
      });
    const body: Record<string, unknown> = {
      accessToken: rotated.accessToken,
      clientToken: rotated.clientToken,
    };
    if (keep) body["selectedProfile"] = serializeProfile(keep.uuid, keep.name);
    if (input.requestUser) body["user"] = serializeUser(old.userId);
    return c.json(body);
  },
);

// POST /authserver/validate — 204 si vale, 403 si no.
// Además de validar, reporta actividad/presencia: es la llamada que el
// launcher hace al lanzar con el token aún vigente (sin authenticate ni
// refresh), así que sin esto el panel nunca ve esos lanzamientos.
authserver.post(
  "/validate",
  rateLimit(rateLimitPresets.account),
  validateJson(validateSchema),
  async (c) => {
    const input = c.req.valid("json");
    let env;
    try {
      env = getEnv(c);
    } catch (e) {
      throw e;
    }
    const live = await findLiveToken(env, input.accessToken, input.clientToken);
    if (!live) return invalidToken(c);
    // Si la cuenta cerró la sesión del launcher desde la web, el token ya no
    // vale. Ojo: "nunca reportada" (sin hash en la API) no es un cierre: se
    // sana reportando la presencia abajo en vez de cortar el juego.
    const estado = await presenciaDe(env, input.clientToken ?? live.clientToken);
    if (estado && estado.known && !estado.online) return invalidToken(c);
    await reportarPresencia(env, live.userId, live.clientToken, true);
    await reportarActividad(env, live.userId, {
      launcherVersion: input.launcherVersion,
      mcVersion: input.mcVersion,
    });
    return c.body(null, 204);
  },
);

// POST /authserver/invalidate — revoca el token (204 siempre).
authserver.post(
  "/invalidate",
  rateLimit(rateLimitPresets.account),
  validateJson(tokenPairSchema),
  async (c) => {
    const input = c.req.valid("json");
    let env;
    try {
      env = getEnv(c);
    } catch (e) {
      throw e;
    }
    const live = await findLiveToken(env, input.accessToken, input.clientToken);
    await revokeToken(env, input.accessToken);
    if (live) await reportarPresencia(env, live.userId, live.clientToken, false);
    return c.body(null, 204);
  },
);

// POST /authserver/signout — revoca TODOS los tokens del usuario (204).
authserver.post(
  "/signout",
  rateLimit(rateLimitPresets.sensitive),
  validateJson(signoutSchema),
  async (c) => {
    const input = c.req.valid("json");
    let env;
    try {
      env = getEnv(c);
    } catch (e) {
      throw e;
    }
    const email = await resolveEmail(env, input.username);
    if (!email) return invalidCredentials(c);
    const login = await verifyCredentials(env, email, input.password);
    if (!login) return invalidCredentials(c);
    await revokeAllForUser(env, login.userId);
    await reportarPresencia(env, login.userId, undefined, false);
    return c.body(null, 204);
  },
);
