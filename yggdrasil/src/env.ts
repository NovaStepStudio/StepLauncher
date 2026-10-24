// Lectura y validación de variables de entorno del Worker Yggdrasil.
// Toda variable sale de `c.env` (wrangler / .dev.vars / secrets).
// Prohibido hardcodear URLs o claves en código.

import type { Context } from "hono";
import type { YggBindings, YggEnv } from "./types/app";

export interface YggEnvSafe {
  supabaseUrl: string;
  supabaseAnonKey: string;
  supabaseServiceRoleKey: string;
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
  const supabaseAnonKey = raw.SUPABASE_ANON_KEY?.trim();
  const supabaseServiceRoleKey = raw.SUPABASE_SERVICE_ROLE_KEY?.trim();
  const signPrivateKeyPem = raw.YGG_SIGN_PRIVATE_KEY?.trim();

  // Sin estos cuatro no hay login ni firmas: servicio no disponible.
  if (!supabaseUrl || !supabaseAnonKey || !supabaseServiceRoleKey || !signPrivateKeyPem) {
    throw new Error("server_misconfigured");
  }

  return {
    supabaseUrl,
    supabaseAnonKey,
    supabaseServiceRoleKey,
    signPrivateKeyPem,
    apiEnv: (raw.API_ENV ?? "production").trim() || "production",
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
