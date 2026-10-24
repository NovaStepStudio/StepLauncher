// GET / — metadatos authlib-injector + indicación de ubicación (ALI).
// Respuesta: `{ meta, skinDomains, signaturePublickey }`.
// Además expone `X-Authlib-Injector-API-Location` para descubrimiento.
// Flags según spec oficial (yushijinhun.github.io/authlib-injector):
// `non_email_login=true` (vale usuario además de email),
// `legacy_skin_api=true` (este Worker SÍ sirve `/skins/MinecraftSkins/*.png`
// y `/MinecraftCloaks/*.png` para juegos pre-1.8), resto en `false`
// explícito para no depender de defaults del injector. Ver ADR-Y10.

import type { Context } from "hono";
import type { YggEnv } from "../types/app";
import { getEnv } from "../env";
import { derivePublicPem } from "../lib/crypto";

export async function metaHandler(c: Context<YggEnv>) {
  let env;
  try {
    env = getEnv(c);
  } catch {
    return c.json({ error: "InternalError", errorMessage: "Servicio no disponible." }, 500);
  }

  const signaturePublickey = await derivePublicPem(env.signPrivateKeyPem);
  // ALI: apunta a la raíz del propio servicio (descubrimiento por launchers).
  const here = new URL(c.req.url);
  const apiRoot = `${here.protocol}//${here.host}/`;
  c.header("X-Authlib-Injector-API-Location", apiRoot);

  // Las texturas se sirven desde este mismo Worker: su host siempre vale en
  // la whitelist (más lo configurado en SKIN_DOMAINS ya normalizado a
  // solo-host en `getEnv()`), si no el juego las rechaza con
  // "non-whitelisted domain" (típico en 1.16 y abajo, más estrictos).
  // Se incluye también el host canónico de `TEXTURES_BASE_URL` para que las
  // URLs firmadas en `hasJoined` (vista del servidor) pasen la whitelist del
  // cliente aunque entraran por hosts distintos (custom domain vs workers.dev).
  const configured = env.skinDomains;
  const extra: string[] = [here.hostname.toLowerCase()];
  if (env.texturesBaseUrl) {
    try {
      extra.push(new URL(env.texturesBaseUrl).hostname.toLowerCase());
    } catch {
      // Base canónica inválida: se ignora (las texturas caerán al origin).
    }
  }
  const skinDomains = [...new Set([...configured, ...extra])];

  return c.json({
    meta: {
      serverName: env.serverName,
      implementationName: "steplauncher-yggdrasil",
      implementationVersion: "0.2.0",
      links: { homepage: env.homepageUrl, register: env.registerUrl },
      "feature.non_email_login": true,
      "feature.legacy_skin_api": true,
      "feature.no_mojang_namespace": false,
      "feature.enable_mojang_anti_features": false,
      "feature.enable_profile_key": false,
      "feature.username_check": false,
    },
    skinDomains,
    signaturePublickey,
  });
}
