// Lectura y validación de variables de entorno.
// Toda variable sale de `c.env` (wrangler / .dev.vars / secrets).
// Prohibido hardcodear URLs o claves en código.

import type { Context } from "hono";
import type { AppBindings, AppEnv } from "./types/app";

export interface SafeEnv {
  supabaseUrl: string;
  supabasePublishableKey: string;
  supabaseSecretKey: string;
  /** Token compartido con Yggdrasil para `/v1/service/*` (vacío si no configurado). */
  serviceToken: string;
  apiEnv: string;
  allowedOrigins: string[];
}

/** Falla con mensaje genérico (sin filtrar qué variable falta). */
export function getEnv(c: Context<AppEnv>): SafeEnv {
  const raw = c.env as AppBindings;

  const supabaseUrl = raw.SUPABASE_URL?.trim();
  const supabasePublishableKey = raw.SUPABASE_PUBLISHABLE_KEY?.trim();
  const supabaseSecretKey = raw.SUPABASE_SECRET_KEY?.trim();

  // No detallar en la respuesta de PRODUCCIÓN qué falta (enumeración), pero
  // los nombres van a los logs del operador (y al mensaje solo en local):
  // sin esto, depurar un 500 es adivinar. Jamás se loguean valores.
  const faltan: string[] = [];
  if (!supabaseUrl) faltan.push("SUPABASE_URL");
  if (!supabasePublishableKey) faltan.push("SUPABASE_PUBLISHABLE_KEY");
  if (!supabaseSecretKey) faltan.push("SUPABASE_SECRET_KEY");
  if (faltan.length > 0) {
    console.error(`[env] faltan variables: ${faltan.join(", ")}`);
    throw new Error(`server_misconfigured: ${faltan.join(", ")}`);
  }

  return {
    supabaseUrl,
    supabasePublishableKey,
    supabaseSecretKey,
    serviceToken: (raw.SERVICE_TOKEN_API ?? "").trim(),
    apiEnv: (raw.API_ENV ?? "production").trim() || "production",
    allowedOrigins: parseAllowedOrigins(raw.ALLOWED_ORIGINS),
  };
}

/** Convierte "https://a, https://b" en lista limpia y sin duplicados. */
export function parseAllowedOrigins(value: string | undefined): string[] {
  if (!value) return [];
  const list = value
    .split(",")
    .map((o) => o.trim().replace(/\/+$/, ""))
    .filter((o) => o.length > 0 && (o.startsWith("https://") || o.startsWith("http://")));
  return [...new Set(list)];
}

