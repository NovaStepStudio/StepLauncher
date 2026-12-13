# Guía para IAs — `api/` (StepLauncher API)

> API a medida para **StepLauncher** (proyecto maestro): todo gira alrededor de la
> cuenta del jugador. Runtime **Cloudflare Workers** + **Hono**, datos y Auth en
> **Supabase**. Toda comunicación y comentarios de código en **español**.

## 0. Alcance (aislamiento del monorepo)

- Un cambio aquí **solo** toca `api/`. Prohibido modificar `launcher/`, `website/`
  o la raíz "de paso". Leer fuera para contexto sí, modificar fuera no.
- Gestor **siempre Bun** (`bun install`, `bun run dev`). **Prohibido npm**.
- Todo se ejecuta dentro de `api/` (aquí no hay `go build`; eso es de `launcher/`).

## 1. Código mantenible que no rompa otros endpoints

- Un dominio = un archivo en `src/routes/vN/` + esquemas en `src/schemas/vN/`
  + una línea `route()` en `src/routes/vN/index.ts`. Sin lógica en `index.ts`.
- Respuestas solo con `ok()` / `fail()` de `src/lib/respond.ts` (sobre único).
- Variables solo vía `getEnv()` (`src/env.ts`); prohibido `c.env` directo en rutas.
- Prohibido compartir esquemas entre versiones: v2 **copia** de v1, nunca reutiliza.
- Antes de cada PR: `bun run typecheck`. Si rompe el contrato de otro endpoint,
  el cambio va a versión nueva (ver §3), no se "ajusta" la vieja.

## 2. Seguridad mínima en endpoints de cuenta (obligatoria, no negociable)

Todo endpoint que lea o modifique datos del usuario debe cumplir, por orden:

1. `rateLimit(preset)` — `account` por defecto, `sensitive` en login/registro/recuperación.
2. `requireAuth()` — el dueño sale de `c.get("user").id` (Bearer validado en Supabase).
   **Prohibido** aceptar `userId`/`email` del cliente como identidad.
3. `validateJson` / `validateQuery` con Zod (`.strict()` donde aplique).
4. Acceso a datos con `supabaseForUser()` (RLS activo). `supabaseAdmin()` solo si es
   imprescindible, documentando el porqué, y jamás devolviendo su resultado crudo con
   campos sensibles.
5. Errores genéricos (`unauthorized`, `not_found`, `rate_limited`) sin stack/SQL/secretos,
   con `requestId`. 401 sin distinguir expirado de inválido.
6. Tablas de usuario con RLS `auth.uid() = user_id` (USING + WITH CHECK) y prueba
   cruzada A-vs-B antes de mergear.

Si un punto falla, no se mergea.

## 3. Versionado v1, v2, v3… (nunca romper)

- Toda ruta pública cuelga de `/vN`. Solo `/` (índice) vive fuera de versión.
- Compatible (campo opcional nuevo, endpoint nuevo) → puede entrar en la misma versión.
- Incompatible (quitar/renombrar, cambiar semántica, exigir auth nueva) → **versión nueva**
  copiando la carpeta anterior (`src/routes/`, `src/schemas/`).
- Deprecar = marcar `Deprecated` + aviso; mantener hasta que el launcher viejo
  deje de usarlo.

## 4. Código abierto: disciplina de secretos antes de commit/pull

- **Nada incrustado en código**: ni tokens, ni `service_role`, ni URLs con credenciales.
  Config no secreta → `vars` en `wrangler.jsonc`. Secreto → `wrangler secret put`
  (producción) / `.dev.vars` local (gitignored). Plantilla sin valores → `.dev.vars.example`.
- Revisión obligatoria antes de cada `commit`/`pull`:
  `git diff --cached` + buscar `service_role|secret|token\s*=\s*['"]` en `src` y
  `wrangler.jsonc`. Si aparece un valor real: parar, mover a secreto y **rotarlo**
  (borrar del código no basta, queda en historial).
- Decisión seria = typecheck verde. Sin eso, no hay merge.

## 5. Verificación obligatoria

```bash
# Dentro de api/
bun install        # solo si faltan deps
bun run typecheck  # tsc --noEmit, obligatorio antes de cada PR
bun run dev        # wrangler dev (probar / y /v1/health)
```

## 6. Configuración pública del launcher

Endpoint público (sin auth) pensado para el launcher al arrancar:

- `GET /config` → `{ schemaVersion, provider, version, yggdrasilEndpoint, stepLauncherApiVersion }`.
- `YGGDRASIL_URL` va en `vars` de `wrangler.jsonc` (producción) / `.dev.vars` (local).
- **Regla**: si se añade o promueve una versión de la API, actualizar `version`,
  `stepLauncherApiVersion` y (si aplica) `schemaVersion` de este endpoint, además de
  montar la nueva versión en `src/index.ts` y el documento OpenAPI.

## 7. Añadir un endpoint (chuleta)

1. Esquema Zod en `src/schemas/v1/<dominio>.ts` (si hay entrada).
2. Ruta en `src/routes/v1/<dominio>.ts`: `rateLimit` → `requireAuth` (si es cuenta)
   → `validate*` → handler con `ok`/`fail`.
3. Montar en `src/routes/v1/index.ts` si es dominio nuevo.
4. `bun run typecheck` + revisión de secretos (§4).
