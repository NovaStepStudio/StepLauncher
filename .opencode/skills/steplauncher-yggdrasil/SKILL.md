---
name: StepLauncher Yggdrasil
description: Servidor Yggdrasil propio (Cloudflare Workers + Hono + Supabase) para online-mode de Minecraft con authlib-injector. Usar cuando se edita yggdrasil/, autenticación Yggdrasil, sesiones, perfiles o texturas.
---

# StepLauncher — Yggdrasil (`yggdrasil/`)

## Cuándo usar

Cualquier cambio dentro de `yggdrasil/` (servidor Yggdrasil, authlib-injector,
tokens, joins, texturas).

## Alcance (aislamiento)

- Un cambio aquí **solo** toca `yggdrasil/`. Prohibido modificar `api/`,
  `launcher/`, `website/` o la raíz "de paso". Leer fuera para contexto sí,
  modificar fuera no.
- **Sin código compartido**: `yggdrasil/` nunca importa de `api/` ni de
  `website/`/`launcher/`. Si hay que reutilizar una idea, se copia y se adapta.
- Gestor siempre **Bun**. Prohibido npm.
- Todo se ejecuta dentro de `yggdrasil/`.

## Qué es este servicio

Servidor Yggdrasil a medida para StepLauncher: permite jugar Minecraft Java con la
cuenta de StepLauncher en servidores `online-mode` mediante authlib-injector.
Runtime Cloudflare Workers + Hono, usuarios en Supabase (la misma base que la API),
pero servicio independiente.

## Definition of Done (checklist de cierre)

1. **Alcance**: archivos tocados solo en `yggdrasil/` (`git status --short`).
2. **Diff mínimo**: sin reformateos ni renombres de rutas/schemas existentes.
3. **Verificación**: `bun run typecheck` en verde + `bun run dev` probando los
   endpoints afectados (mínimo `GET /` y el flujo tocado).
4. **Compatibilidad protocolo**: respuesta/errores con formato Yggdrasil exacto;
   un cliente real (authlib-injector) debe poder seguir hablando igual.
5. **Seguridad**: rate limit y validación en rutas nuevas; `supabaseAdmin()` solo
   documentado; secretos solo vía `getEnv()`.
6. **Docs**: `docs/contrato.md` actualizado si cambió el contrato visible, + ADR
   en `docs/decisiones.md` si hubo decisión.
7. **Sin secretos**: sin claves privadas/tokens en el diff.

## Compatibilidad Yggdrasil (no negociable)

- El protocolo manda: formatos exactos de authlib-injector / Mojang Yggdrasil
  (ver `docs/base-yggdrasil.md`). Nada de `ok()`/`fail()` de la API.
- Errores con forma Yggdrasil: `{ "error": "...", "errorMessage": "...",
  "cause?": "..." }` y códigos HTTP del spec (403 token inválido, etc.).
- Rutas separadas por dominio Mojang, montadas en la raíz del Worker:
  `/authserver/*`, `/sessionserver/*`, `/api/profiles/*`, más `GET /` (metadatos).
- `GET /` devuelve `{ meta, skinDomains, signaturePublickey }` y cabecera
  `X-Authlib-Injector-API-Location` para descubrimiento (ALI).

## De dónde salen los usuarios (fuente única)

- Los usuarios **no** se crean aquí: viven en Supabase Auth + `profiles` (la
  misma base que usa `api/`). Ver `docs/integracion-api.md`.
- `authenticate`/`signout` verifican email+contraseña contra Supabase
  (`signInWithPassword` en servidor, jamás en cliente). Solo cuentas con email
  confirmado entran al juego.
- El perfil Minecraft sale de `profiles`: `username` = nombre de jugador,
  `mc_uuid` = UUID del perfil. Sin `profiles` no hay `selectedProfile`.
- Los tokens Yggdrasil (`accessToken`/`clientToken`) son propios de este servicio
  (tabla `ygg_tokens`), con expiración de 15 días y límite de 10 por usuario. No
  son JWT de Supabase y nunca se confunden con ellos.

## Seguridad mínima

1. `rateLimit(preset)` — `sensitive` en `authenticate`/`signout`, `account` en el
   resto, `join` con ventana corta (6/30s por cuenta).
2. `validateJson` / `validateQuery` con Zod (`.strict()` donde aplique).
3. Supabase solo con `supabaseAdmin()` en servidor para Auth y lectura de
   `profiles`; documentar el porqué en cada uso. Jamás devolver filas crudas.
4. Secretos solo vía `getEnv()` (`src/env.ts`): `SUPABASE_*`,
   `YGG_SIGN_PRIVATE_KEY` (PEM RSA para firmar `textures`). Prohibido `c.env`
   directo en rutas y hardcodear claves.
5. Texturas: solo URLs del dominio propio + `skinDomains`; `Content-Type`
   `image/png`; firma `SHA1withRSA` verificable con `signaturePublickey`.
6. Errores genéricos al cliente en login (no enumerar usuarios), con
   `Retry-After` en 429.

## Estructura (un dominio = un archivo)

```text
yggdrasil/
  src/
    index.ts              # Tubería global + GET / + montaje de routers
    env.ts                # getEnv(): única vía a variables
    lib/crypto.ts         # UUID sin guiones, tokens, firma RSA
    lib/ygg.ts            # Serialización user/profile/textures
    lib/textures.ts       # Skins/capas desde buckets de api/ + firma + hash
    lib/store.ts          # Acceso a Supabase (tokens, joins, perfiles)
    middleware/           # request-id, security-headers, cors, rate-limit, validate
    routes/               # authserver, sessionserver, profiles, textures, legacy, profilebyname, meta
    schemas/ygg.ts        # Zod estricto por endpoint (no se comparte con api/)
    types/app.ts          # Bindings, Variables, AppEnv (solo tipos)
  docs/                   # Memoria obligatoria (si no está aquí, no existe)
  db/                     # SQL propio: ygg_tokens, ygg_joins, ygg_textures + README
  scripts/                # generar-claves.js (par RSA para firmar texturas)
```

## Documentación en `docs/` (obligatoria)

- `base-yggdrasil.md` — qué es Yggdrasil al completo (endpoints, flujos, firmas).
- `integracion-api.md` — cómo usa la API real / Supabase como fuente de usuarios.
- `uso-launcher.md` — cómo el launcher debe consumir este servicio.
- `contrato.md` — rutas, cuerpos, respuestas y errores exactos implementados.
- Decisión (tabla, clave, límite, flujo) → ADR en `docs/decisiones.md`.

## Claves RSA

Generar par local para firmar texturas:

```powershell
cd yggdrasil
bun run gen:claves       # par RSA en .keys/ (gitignored)
```

## Verificación obligatoria

```powershell
cd yggdrasil
bun install        # solo si faltan deps
bun run typecheck  # tsc --noEmit, obligatorio antes de cada PR
bun run dev        # wrangler dev (probar GET / y POST /authserver/authenticate)
```

Revisión de secretos antes de cada `commit`/`pull`: `git diff --cached` +
buscar `PRIVATE KEY|service_role|secret|token\s*=\s*['"]` en `src` y
`wrangler.jsonc`. Si aparece un valor real: parar, mover a secreto y rotarlo.

## Trampas comunes

- Intentar compartir esquemas o código con `api/`.
- Usar `ok()`/`fail()` de la API en vez de formato Yggdrasil.
- Crear usuarios aquí (no: viven en Supabase vía la API).
- Usar `c.env` directamente.
- Confundir tokens Yggdrasil con JWT de Supabase.
- Hardcodear la clave privada.
- Usar npm en vez de Bun.