// Cliente del servicio interno de la API principal (`/v1/service/*`).
// Solo servidor a servidor, con el token compartido `SERVICE_TOKEN_API`.
// - Login/registro: SOLO si hay token configurado (si no, el llamador usa el
//   flujo directo contra Supabase como antes).
// - Actividad/presencia: best-effort (nunca bloquean el juego), con timeout.
//   Si el puente no está o falla (token distinto, red), se escribe directo
//   sobre `profiles` vía `store.ts` (ADR-Y18): la actividad manda en el
//   juego, no al revés.
// La API nunca devuelve sus tokens de sesión aquí: Yggdrasil emite los suyos.
import type { YggEnvSafe } from "../env";
import { reportLauncherActivity, reportLauncherPresence } from "./store";

export interface StepAccountInfo {
  id: string;
  username: string;
  mcUuid: string | null;
  avatarUrl: string | null;
  skinUrl: string | null;
  capeUrl: string | null;
  bio: string | null;
}

export interface StepApiResult {
  info: StepAccountInfo | null;
  status: number;
  code: string;
}

const TIMEOUT_MS = 4000;

async function pedirServicio<T>(
  env: YggEnvSafe,
  ruta: string,
  metodo: string,
  cuerpo?: unknown,
  cabecerasExtra?: Record<string, string>,
): Promise<{ status: number; datos: T | null; code: string }> {
  const controlador = new AbortController();
  const temporizador = setTimeout(() => controlador.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${env.stepApiUrl}${ruta}`, {
      method: metodo,
      headers: {
        "Content-Type": "application/json",
        "X-Service-Token": env.stepApiToken,
        ...(cabecerasExtra ?? {}),
      },
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
      signal: controlador.signal,
    });
    let json: unknown = null;
    try {
      json = await res.json();
    } catch {
      // Sin cuerpo legible: se trata como fallo del servicio.
    }
    const sobre = (typeof json === "object" && json !== null ? json : {}) as Record<string, unknown>;
    if (res.ok && sobre["success"] === true) {
      return { status: res.status, datos: sobre["data"] as T, code: "" };
    }
    const err = (typeof sobre["error"] === "object" && sobre["error"] !== null
      ? (sobre["error"] as Record<string, unknown>)
      : {}) as Record<string, unknown>;
    const code = typeof err["code"] === "string" ? (err["code"] as string) : "";
    // Diagnóstico del operador: sin esto, un token distinto o una API vieja
    // desplegada se ven como "no pasa nada" (el juego igual entra).
    console.error(`[stepapi] ${metodo} ${ruta} -> ${res.status} ${code || "sin-code"}`);
    return { status: res.status, datos: null, code };
  } catch (e) {
    console.error(`[stepapi] ${metodo} ${ruta} -> red:`, (e as Error)?.message ?? e);
    return { status: 0, datos: null, code: "network_error" };
  } finally {
    clearTimeout(temporizador);
  }
}

/**
 * Valida credenciales contra la API y trae lo necesario para jugar.
 * Devuelve el resultado completo (estado/código) porque NO todo fallo es
 * "credenciales inválidas": un token de servicio distinto, un 5xx o un
 * corte de red son configuración caída, y el llamador debe caer al camino
 * directo contra Supabase en vez de mentirle al jugador (ADR-Y18).
 */
export async function loginCuentaStep(
  env: YggEnvSafe,
  identifier: string,
  password: string,
): Promise<StepApiResult> {
  if (!env.stepApiToken) return { info: null, status: 0, code: "sin_servicio" };
  const r = await pedirServicio<StepAccountInfo>(env, "/v1/service/auth/login", "POST", { identifier, password });
  return { info: r.datos, status: r.status, code: r.code };
}

/** Registra una cuenta Step vía la API (sin recibir tokens de Step). */
export async function registrarCuentaStep(
  env: YggEnvSafe,
  email: string,
  username: string,
  password: string,
): Promise<StepApiResult> {
  if (!env.stepApiToken) return { info: null, status: 0, code: "sin_servicio" };
  const r = await pedirServicio<StepAccountInfo>(env, "/v1/service/auth/register", "POST", {
    email,
    username,
    password,
  });
  return { info: r.datos, status: r.status, code: r.code };
}

/**
 * Reporta inicio/actividad del launcher (best-effort, nunca lanza).
 * Sin puente configurado —o si la llamada falla— escribe directo sobre
 * `profiles` (ADR-Y18) para que la web vea último inicio y versiones igual.
 */
export async function reportarActividad(
  env: YggEnvSafe,
  userId: string,
  datos: { launcherVersion?: string; mcVersion?: string },
): Promise<void> {
  if (env.stepApiToken) {
    const cuerpo: Record<string, unknown> = { userId };
    if (datos.launcherVersion) cuerpo["launcherVersion"] = datos.launcherVersion;
    if (datos.mcVersion) cuerpo["mcVersion"] = datos.mcVersion;
    const r = await pedirServicio<unknown>(env, "/v1/service/accounts/activity", "POST", cuerpo);
    if (r.datos !== null) return;
  }
  await reportLauncherActivity(env, userId, datos);
}

/**
 * Reporta presencia de la sesión del launcher (best-effort, nunca lanza).
 * Sin puente configurado —o si la llamada falla— escribe directo sobre
 * `profiles` (ADR-Y18), con el mismo hash de `clientToken` que usa la API.
 */
export async function reportarPresencia(
  env: YggEnvSafe,
  userId: string,
  clientToken: string | undefined,
  online: boolean,
): Promise<void> {
  if (env.stepApiToken) {
    const cuerpo: Record<string, unknown> = { userId, online };
    if (clientToken) cuerpo["clientToken"] = clientToken;
    const r = await pedirServicio<unknown>(env, "/v1/service/accounts/presence", "POST", cuerpo);
    if (r.datos !== null) return;
  }
  await reportLauncherPresence(env, userId, clientToken, online);
}

/** Estado de presencia de un clientToken según la API. */
export interface StepPresence {
  /** La sesión está viva (no cerrada desde la web). */
  online: boolean;
  /**
   * La API conoce este clientToken (hay hash guardado). Distingue "cerrada
   * desde la web" (`online=false`, `known=true` → cortar) de "nunca
   * reportada" (`known=false` → se sana reportando presencia al validar).
   */
  known: boolean;
}

/**
 * ¿Sigue viva la sesión del launcher de este clientToken según la API?
 * `null` = no se pudo verificar (sin token o la API no respondió): el
 * llamador decide seguir (fail-open) para no cortar el juego por red.
 */
export async function presenciaDe(env: YggEnvSafe, clientToken: string): Promise<StepPresence | null> {
  if (!env.stepApiToken || !clientToken) return null;
  const r = await pedirServicio<StepPresence>(env, "/v1/service/presence", "GET", undefined, {
    "X-Launcher-Client-Token": clientToken,
  });
  if (r.status === 0) return null;
  return { online: r.datos?.online === true, known: r.datos?.known === true };
}
