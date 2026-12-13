// Lectura y validación de variables de entorno del Worker Yggdrasil.
// Toda variable sale de `c.env` (wrangler / .dev.vars / secrets).
// Prohibido hardcodear URLs o claves en código.

import type { Context } from "hono";
import type { YggBindings, YggEnv } from "./types/app";

export interface YggEnvSafe {
  supabaseUrl: string;
  supabasePublishableKey: string;
  supabaseSecretKey: string;
  /** Base de la API principal (`/v1/service/*`); sin token, el puente queda apagado. */
  stepApiUrl: string;
  stepApiToken: string;
  signPrivateKeyPem: string;
  apiEnv: string;
  serverName: string;
  skinDomains: string[];
  texturesBaseUrl: string;
  homepageUrl: string;
  registerUrl: string;
}

/** Falla con mensaje genérico (sin filtrar qué variable falta). */
export function getEnv(c: Context<YggEnv>): YggEnvSafe {
  const raw = c.env as YggBindings;

  const supabaseUrl = raw.SUPABASE_URL?.trim();
  const supabasePublishableKey = raw.SUPABASE_PUBLISHABLE_KEY?.trim();
  const supabaseSecretKey = raw.SUPABASE_SECRET_KEY?.trim();
  const signPrivateKeyPem = raw.YGG_SIGN_PRIVATE_KEY?.trim();

  // Sin estos cuatro no hay login ni firmas: servicio no disponible.
  // El detalle (solo NOMBRES de variables, jamás valores) va a los logs del
  // operador y, en local, al mensaje visible: sin esto, depurar es adivinar.
  const apiEnv = (raw.API_ENV ?? "production").trim() || "production";
  const faltan: string[] = [];
  if (!supabaseUrl) faltan.push("SUPABASE_URL");
  if (!supabasePublishableKey) faltan.push("SUPABASE_PUBLISHABLE_KEY");
  if (!supabaseSecretKey) faltan.push("SUPABASE_SECRET_KEY");
  // La RSA solo es obligatoria fuera de local: en desarrollo se puede correr
  // sin ella (las texturas van sin firmar y el log lo avisa), pero en
  // producción su ausencia es un error de configuración ruidoso.
  if (!signPrivateKeyPem && apiEnv !== "local") faltan.push("YGG_SIGN_PRIVATE_KEY");
  if (!signPrivateKeyPem && apiEnv === "local") {
    console.error("[env] aviso: YGG_SIGN_PRIVATE_KEY ausente en local: las texturas irán sin firmar");
  }
  if (faltan.length > 0) {
    console.error(`[env] faltan variables: ${faltan.join(", ")}`);
    throw new Error(`server_misconfigured: ${faltan.join(", ")}`);
  }

  const stepApiToken = (raw.SERVICE_TOKEN_API ?? "").trim();
  // Sin token el puente con la API queda apagado EN SILENCIO: el login sigue
  // contra Supabase directo, pero la actividad/presencia del launcher jamás
  // llega a la API y el panel web muestra todo vacío. Que se note en logs.
  if (!stepApiToken && apiEnv !== "local") {
    console.error(
      "[env] aviso: SERVICE_TOKEN_API ausente fuera de local: el puente con la API está apagado (sin actividad ni presencia del launcher)",
    );
  }

  return {
    supabaseUrl,
    supabasePublishableKey,
    supabaseSecretKey,
    stepApiUrl: (raw.STEP_API_URL ?? "http://localhost:8787").trim().replace(/\/+$/, ""),
    stepApiToken,
    signPrivateKeyPem,
    apiEnv,
    serverName: (raw.SERVER_NAME ?? "StepLauncher Yggdrasil").trim() || "StepLauncher Yggdrasil",
    skinDomains: parseList(raw.SKIN_DOMAINS),
    texturesBaseUrl: (raw.TEXTURES_BASE_URL ?? "").trim().replace(/\/+$/, ""),
    homepageUrl: (raw.HOMEPAGE_URL ?? "https://steplauncher.pages.dev").trim(),
    registerUrl: (raw.REGISTER_URL ?? "https://steplauncher.pages.dev").trim(),
  };
}

/**
 * Convierte "a, b, c" en lista limpia de dominios sin duplicados.
 * Acepta entradas con esquema/ruta por tolerancia (ley de Postel) y las
 * normaliza a solo-host en minúsculas, como exige el spec de `skinDomains`:
 * sin `https://`, sin rutas, sin puertos de la config. Ej:
 * `https://ejemplo.com/` → `ejemplo.com`. Ver ADR-Y10.
 */
export function parseList(value: string | undefined): string[] {
  if (!value) return [];
  const out: string[] = [];
  for (const raw of value.split(",")) {
    const host = normalizeDomain(raw);
    if (host && !out.includes(host)) out.push(host);
  }
  return out;
}

/** Normaliza una regla de `skinDomains` a solo-host en minúsculas. */
export function normalizeDomain(raw: string): string {
  let s = raw.trim().toLowerCase();
  if (!s) return "";
  // Regla comodín global: se conserva tal cual (desactiva la whitelist).
  if (s === "*") return "*";
  // Quita esquema (`https://`, `http://`).
  s = s.replace(/^[a-z][a-z0-9+.-]*:\/\//, "");
  // Quita ruta/query/fragmento (`host/ruta` → `host`).
  const slash = s.indexOf("/");
  if (slash >= 0) s = s.slice(0, slash);
  // Quita puerto (`host:8080` → `host`, salvo comodines con `*`).
  if (!s.includes("*")) {
    const colon = s.lastIndexOf(":");
    if (colon >= 0) s = s.slice(0, colon);
  }
  s = s.trim().replace(/\.+$/, "");
  if (!s || s.includes(" ") || s.includes("@")) return "";
  return s;
}

/**
 * Origen canónico para construir URLs de texturas.
 * Si hay `TEXTURES_BASE_URL` configurado se usa ese (estable entre cliente
 * y servidor aunque entren por hosts distintos); si no, el origen de la
 * petición actual. Ver ADR-Y10.
 */
export function canonicalOrigin(env: YggEnvSafe, requestUrl: string): string {
  if (env.texturesBaseUrl) return env.texturesBaseUrl;
  return new URL(requestUrl).origin;
}
