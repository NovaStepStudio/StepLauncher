// Tipos compartidos de la API. Sin secretos ni lógica, solo contratos.

/** Variables de entorno (Bindings) que expone el Worker. */
export interface AppBindings {
  /** URL pública del proyecto Supabase. Ej: https://xyzcompany.supabase.co */
  SUPABASE_URL: string;
  /** Clave publicable de Supabase (`sb_publishable_…`, pública y limitada por RLS). */
  SUPABASE_PUBLISHABLE_KEY: string;
  /**
   * Clave secreta de Supabase (`sb_secret_…`, ULTRA SECRETA, bypass RLS).
   * Solo se usa en servidor y nunca se envía al cliente ni se registra en logs.
   * (Reemplaza a las legacy anon/service_role, retiradas por Supabase en 2027.)
   */
  SUPABASE_SECRET_KEY: string;
  /** Token compartido con el Worker Yggdrasil para `/v1/service/*` (ultra secreto). */
  SERVICE_TOKEN_API?: string;
  /** Entorno lógico: local | preview | production. */
  API_ENV?: string;
  /** Orígenes CORS permitidos, separados por coma. Vacío = denegar todo. */
  ALLOWED_ORIGINS?: string;

}

/** Usuario autenticado mínimo que guardamos en el contexto. */
export interface AuthUser {
  /** UUID de auth.users en Supabase. Único dueño del recurso. */
  id: string;
  email?: string;
}

/** Variables por petición que viajan en el contexto de Hono. */
export interface AppVariables {
  /** Identificador único por petición para trazabilidad en logs y errores. */
  requestId: string;
  /** Presente solo cuando `auth()` ha validado el Bearer. */
  user?: AuthUser;
}

/** Entorno Hono de toda la API. */
export interface AppEnv {
  Bindings: AppBindings;
  Variables: AppVariables;
}
