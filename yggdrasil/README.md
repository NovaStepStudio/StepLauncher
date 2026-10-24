<div align="center">

<a href="https://steplauncher.pages.dev">
  <img src="../branding/banner-002.png" alt="StepLauncher — Banner oficial | Powered by NovaCore Engine" width="100%">
</a>

<img src="../branding/appicon-neon.png" alt="StepLauncher" width="110">

# StepLauncher Yggdrasil

**Servidor Yggdrasil a medida de StepLauncher — jugar `online-mode` con la cuenta del launcher, creado por NovaStepStudio**

Cloudflare Workers + **Hono** + **Supabase** &nbsp;·&nbsp; protocolo Yggdrasil + extensiones authlib-injector

> 🎮 **Quién lo usa:** el cliente de escritorio ([`launcher/`](../launcher/)) con authlib-injector para autenticar la cuenta, y cualquier servidor Minecraft Java `online-mode` montado según [`docs/servidores.md`](docs/servidores.md).

[![Versión](https://img.shields.io/badge/Versión-0.2.0-f9f1e1?style=for-the-badge&logo=bun&logoColor=black)](package.json)
[![Yggdrasil](https://img.shields.io/badge/Yggdrasil-authlib--injector-D39D3D?style=for-the-badge&logo=minecraft&logoColor=white)](docs/base-yggdrasil.md)
[![Hono](https://img.shields.io/badge/Hono-4.6-E36002?style=for-the-badge&logo=hono&logoColor=white)](https://hono.dev)
[![Supabase](https://img.shields.io/badge/Supabase-Postgres+Auth-3FCF8E?style=for-the-badge&logo=supabase&logoColor=white)](https://supabase.com)
[![Zod](https://img.shields.io/badge/Zod-3.23-3068B7?style=for-the-badge&logo=zod&logoColor=white)](https://zod.dev)
[![Workers](https://img.shields.io/badge/Workers-Edge-F68230?style=for-the-badge&logo=cloudflareworkers&logoColor=white)](https://workers.cloudflare.com)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.6-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![bun](https://img.shields.io/badge/bun-f9f1e1?style=for-the-badge&logo=bun&logoColor=black)](https://bun.sh)
[![Licencia](https://img.shields.io/badge/Licencia-GPL--3.0-a42e2e?style=for-the-badge&label=Licencia)](https://github.com/NovaStepStudio/StepLauncher/blob/main/LICENSE.md)

</div>

---

## 📖 Sobre

**Yggdrasil es el "Mojang propio" del launcher**: implementa el protocolo de sesión de Minecraft Java (más extensiones **authlib-injector**) para que la cuenta de StepLauncher sirva para entrar a servidores en `online-mode`, sin depender de los servicios de Mojang.

- **Subproyecto separado del monorepo**: no vive en `api/` y esta queda intacta. Solo **lee** su misma base de usuarios (Supabase Auth + `profiles`) — aquí **no** se registran cuentas (ver [`docs/integracion-api.md`](docs/integracion-api.md)).
- **El protocolo manda**: formatos exactos de Mojang Yggdrasil / authlib-injector, montados en la raíz del Worker (`/authserver/*`, `/sessionserver/*`, `/api/profiles/*`…). Nada del sobre `ok()`/`fail()` de `api/`: los errores son `{ "error", "errorMessage", "cause?" }` con los códigos del spec.
- **Tokens propios**: `accessToken`/`clientToken` en `ygg_tokens` (15 días, máx. 10 por usuario); sesiones de entrada (`join`) de 30 s en `ygg_joins`. No son JWT de Supabase.

Reglas IA del subproyecto: [`AGENTS.md`](AGENTS.md). Memoria obligatoria: [`docs/`](docs/) (si no está en `docs/`, no existe).

## ✨ Qué implementa (MVP)

| Método | Ruta | Qué hace |
|---|---|---|
| `GET` | `/` | Metadatos authlib-injector (`meta`, `skinDomains`, `signaturePublickey`) + ALI |
| `POST` | `/authserver/authenticate` | Login con email/usuario + contraseña → tokens + perfil |
| `POST` | `/authserver/refresh` | Rota `accessToken` (y selecciona perfil si procede) |
| `POST` | `/authserver/validate` | `204` si el token vale, `403` si no |
| `POST` | `/authserver/invalidate` | Revoca un token (`204` siempre) |
| `POST` | `/authserver/signout` | Revoca todos los tokens del usuario (`204`) |
| `POST` | `/sessionserver/session/minecraft/join` | El cliente anuncia `serverId` antes de entrar |
| `GET` | `/sessionserver/session/minecraft/hasJoined` | El servidor verifica la sesión (`200` perfil o `204`) |
| `GET` | `/sessionserver/session/minecraft/profile/:uuid` | Perfil completo + `textures` firmadas (respeta `?unsigned=`) |
| `GET` | `/profile/:nombre` | Perfil por nombre (estilo Ely.by, con `?unsigned=`) |
| `GET` | `/textures/:hash` | PNG de skin/capa (SHA-256, `image/png`, caché inmutable) |
| `GET` | `/textures/:nombre` | JSON de texturas por nombre (estilo Ely.by) |
| `GET` | `/skins/MinecraftSkins/:usuario.png` · `/MinecraftSkins/:usuario.png` | Respaldo legacy para juegos viejos (pre-1.8) |
| `GET` | `/skins/MinecraftCloaks/:usuario.png` · `/MinecraftCloaks/:usuario.png` | Capa legacy pre-1.8 |
| `GET` | `/skins?name=...` · `/cloaks?name=...` | Skin/capa por query (estilo 1.5.2) |
| `GET` | `/skins/:nombre` · `/cloaks/:nombre` | Skin/capa por nombre (estilo Ely.by) |
| `GET` | `/signature-verification-key.pem` | Clave pública para verificar firmas |
| `GET` | `/sessionserver/blockedservers` | `[]` (lo pide el juego al abrir multijugador) |
| `POST` | `/api/profiles/minecraft` | Búsqueda por nombres (máx. 10 por llamada) |
| `GET` | `/friends/list` | Amigos (`Bearer`, `[{ id, name }]`, vacío si no hay) |
| `GET` | `/friends/presence` | Presencia (`Bearer`, `[{ id, online, lastSeen }]`) |
| `POST` | `/friends/heartbeat` | Aviso "sigo online" (`Bearer`, `{ status, ts? }` → `{ ok: true }`) |
| `*` | `/realms/*` | Reservado: `501` (sin backend hoy) |

Contrato HTTP exacto: [`docs/contrato.md`](docs/contrato.md).

## 🔐 Seguridad (no negociable)

1. `rateLimit(preset)` — `sensitive` en `authenticate`/`signout`, `account` en el resto, `join` con ventana corta (6/30 s por cuenta).
2. `validateJson` / `validateQuery` con Zod (`.strict()` donde aplique).
3. Supabase solo con `supabaseAdmin()` de servidor para Auth y lectura de `profiles`, documentando el porqué; jamás devolver filas crudas.
4. Secretos solo vía `getEnv()` (`src/env.ts`): `SUPABASE_*` + `YGG_SIGN_PRIVATE_KEY`. Prohibido `c.env` directo en rutas y cualquier clave hardcodeada.
5. Texturas: solo URLs del dominio propio + `skinDomains`, `Content-Type` `image/png`, firma `SHA1withRSA` verificable con `signaturePublickey`.
6. Errores genéricos en login (no enumerar usuarios) y `Retry-After` en el 429.

## 🧱 Stack tecnológico

| Capa | Tecnología |
|---|---|
| Runtime | Cloudflare Workers (edge) + Hono 4.6, `nodejs_compat` |
| Datos y Auth | Supabase (`supabase-js` 2.45): la misma base que `api/` (Auth + `profiles`); tokens y joins en tablas propias |
| Contratos | Zod 3.23 estricto, propio (no se comparte con `api/`) |
| Tubería global | `request-id` → `security-headers` → CORS → `rate-limit` → rutas → errores (forma Yggdrasil) |
| Firma | RSA PKCS8 (`SHA1withRSA`); la pública se deriva sola y se expone en `GET /` como `signaturePublickey` |
| Gestión | bun + `tsc --noEmit` (**prohibido npm**) |

## 📁 Estructura

```
yggdrasil/
├── src/
│   ├── index.ts            # Tubería global + GET / (metadatos) + montaje de routers
│   ├── env.ts              # getEnv(): única vía a variables
│   ├── lib/                # crypto (tokens/RSA), ygg (user/profile/textures), textures (buckets api/), store (Supabase)
│   ├── middleware/         # request-id, security-headers, cors, rate-limit, validate
│   ├── routes/             # authserver, sessionserver, profiles, textures, legacy, profilebyname, meta
│   ├── schemas/ygg.ts      # Zod estricto (propio, no reutiliza api/)
│   └── types/app.ts        # Bindings, Variables, AppEnv (solo tipos)
├── docs/                   # memoria obligatoria (mapa en docs/README.md)
├── db/                     # 01_ygg.sql + README (ygg_tokens, ygg_joins, ygg_textures)
├── scripts/                # generar-claves.js (par RSA local, .keys/ gitignored)
├── wrangler.jsonc          # solo config NO secreta (vars: API_ENV, SERVER_NAME, SKIN_DOMAINS…)
├── .dev.vars.example       # plantilla local (.dev.vars real gitignored)
├── AGENTS.md               # reglas IA de yggdrasil
└── README.md               # estás aquí
```

## 🗄️ Base de datos (solo lo que `api/` no tiene)

Los usuarios y perfiles viven en `auth.users` + `public.profiles` (fuente de `api/`): aquí **no** se crean ni se migran.

1. Supabase → SQL Editor → pegar `db/01_ygg.sql` **completo** → Run (transaccional, idempotente).
2. Comprobar con `select * from public.schema_version where version = 'ygg-v1';` y las consultas `verify` comentadas al final.
3. Cambio incompatible del protocolo → `db/02_*.sql` nuevo, nunca reescribir `01_ygg.sql` con otra semántica.

| Objeto | Para qué |
|---|---|
| `ygg_tokens` | `accessToken`/`clientToken` + usuario + perfil + vigencia 15 días |
| `ygg_joins` | `serverId` → sesión anunciada por el cliente (30 s) + auditoría (`verified_at`, `server_ip`) |
| `ygg_textures` | `hash` SHA-256 → PNG en storage (caché para `GET /textures/:hash`) |

Sin RLS de cliente: estas tablas solo las toca el Worker con `service_role` (el juego nunca habla SQL directo). Detalle: [`db/README.md`](db/README.md).

## 🔑 Claves de firma (RSA)

- `bun run gen:claves` genera el par en `.keys/` (gitignored): `ygg-private.pem`, `ygg-public.pem` y dos archivos de **una sola línea** (el `.pem` multilínea se corta al pegarlo en prompts): `YGG_SIGN_PRIVATE_KEY.devvars.txt` (para `.dev.vars`) y `YGG_SIGN_PRIVATE_KEY.secret.txt` (solo el valor, para producción).
- Opcional: `bun run gen:claves -- --write-dev-vars` escribe la privada en `.dev.vars`. Si ya tenés el `.pem` pero te faltan los `.txt`: `bun run gen:claves -- --reempaquetar`.
- A producción: `Get-Content '.keys\YGG_SIGN_PRIVATE_KEY.secret.txt' -Raw | wrangler secret put YGG_SIGN_PRIVATE_KEY`.
- La pública **no** se configura: el Worker la deriva de la privada y la expone en `GET /`. Si se rota, los clientes re-descargan metadatos.

## 🔐 Variables y secretos

| Qué | Dónde | Ejemplo |
|---|---|---|
| Config no secreta | `vars` en `wrangler.jsonc` | `SERVER_NAME`, `SKIN_DOMAINS`, `HOMEPAGE_URL` |
| Secreto en producción | `wrangler secret put` | `SUPABASE_SERVICE_ROLE_KEY`, `YGG_SIGN_PRIVATE_KEY` |
| Secreto en local | `.dev.vars` (gitignored, copiar de `.dev.vars.example`) | Los mismos de arriba |

Revisión obligatoria antes de cada `commit`/`pull`: `git diff --cached` + buscar `PRIVATE KEY|service_role|secret|token\s*=\s*['"]` en `src` y `wrangler.jsonc`. Si aparece un valor real: parar, mover a secreto y **rotarlo**.

> Nota git: `yggdrasil/wrangler.jsonc` está depositado porque el `.gitignore` raíz lo excluye con una regla explícita (como hace con `api/` y `website/`). No mover esa excepción: sin ella, un futuro `*.jsonc` global en la raíz dejaría el config del Worker fuera del repo. Los secretos nunca van ahí: `vars` solo con config no secreta; lo demás, `wrangler secret put` / `.dev.vars`.

## 📚 Documentación (obligatoria)

| Archivo | Qué contiene |
|---|---|
| [`docs/base-yggdrasil.md`](docs/base-yggdrasil.md) | Qué es Yggdrasil al completo (protocolo, endpoints, flujos, firmas) |
| [`docs/integracion-api.md`](docs/integracion-api.md) | Cómo usa la API real / Supabase como fuente única de usuarios |
| [`docs/uso-launcher.md`](docs/uso-launcher.md) | Cómo el launcher consume este servicio (authlib-injector) |
| [`docs/servidores.md`](docs/servidores.md) | Cómo montar un servidor `online-mode` que acepte cuentas StepLauncher |
| [`docs/contrato.md`](docs/contrato.md) | Rutas, cuerpos, respuestas y errores exactos implementados |
| [`docs/decisiones.md`](docs/decisiones.md) | ADRs: servicio separado, tokens, sobre, skins |

## 🚀 Desarrollo

```powershell
cd yggdrasil
bun install                       # bun obligatorio, prohibido npm
copy .dev.vars.example .dev.vars  # rellenar (SUPABASE_*, YGG_SIGN_PRIVATE_KEY…)
bun run gen:claves                # genera el par RSA en .keys/ (gitignored)
bun run gen:claves -- --write-dev-vars  # opcional: escribe la privada en .dev.vars
bun run dev                       # wrangler dev
bun run typecheck                 # tsc --noEmit (obligatorio antes de cada PR)
bun run deploy                    # despliegue a Workers
```

Probar:

```bash
curl http://localhost:8787/
curl -X POST http://localhost:8787/authserver/authenticate -H 'Content-Type: application/json' -d '{"username":"Steve_01","password":"secreta123"}'
```

## 🧱 Añadir un endpoint (chuleta)

1. El protocolo manda: primera lectura [`docs/base-yggdrasil.md`](docs/base-yggdrasil.md) y [`docs/contrato.md`](docs/contrato.md) para la forma exacta (cuerpos, errores, códigos HTTP del spec).
2. Esquema Zod en `src/schemas/ygg.ts` (`.strict()`), ruta en `src/routes/<dominio>.ts`: `rateLimit` → `validate*` → handler con forma Yggdrasil.
3. Variables nuevas solo vía `getEnv()` (`src/env.ts`); secretos en `.dev.vars` / `wrangler secret put`, nunca en código ni en `wrangler.jsonc`.
4. Docs en `docs/` **en el mismo cambio** (`contrato.md` + ADR en `decisiones.md` si hay decisión de fondo).
5. `bun run typecheck` + revisión de secretos antes de commitear.

---

<div align="center">

**NovaStepStudio** — Santiago Stepnicka

[🌐 Página principal](https://steplauncher.pages.dev) · [GitHub](https://github.com/NovaStepStudio) · [Repositorio](https://github.com/NovaStepStudio/StepLauncher)

<sub>© 2026 NovaStepStudio — Powered by NovaCore Engine · No afiliado a Mojang Studios ni a Microsoft.</sub>

</div>
