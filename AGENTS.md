# Guía raíz para IAs — StepLauncher-Wails3 (monorepo)

> **StepLauncher-Wails3 es un monorepo con subproyectos independientes.** Cada subproyecto se trabaja **individualmente**: un cambio en la web no modifica el launcher, y un cambio en el launcher no toca la web ni ningún otro subproyecto. Este archivo es el **enrutador**: dice qué carpeta corresponde a cada petición. Las reglas de detalle viven en el `AGENTS.md` de cada subproyecto.

Toda comunicación y comentarios de código deben redactarse en **español**.

---

## 1. Enrutador: qué carpeta toca cada petición (léelo primero, siempre)

Antes de leer código o modificar nada, clasifica la petición del usuario en una sola fila y quédate en esa carpeta:

| Si piden… | Trabaja SOLO en… | Lee primero… | Verificación obligatoria | ¿Changelog? |
|---|---|---|---|---|
| App de escritorio: jugar, descargar versiones, lanzar Minecraft, Java, modloaders, instancias, cuentas, música del launcher, personalización, bindings Wails, backend Go, crash, logs, updater, tray | `launcher/` | `launcher/AGENTS.md` y, si es bug/cambio, `launcher/News/README.md` + `launcher/News/Templates/` | `go build ./...` dentro de `launcher/` + `bun run build` dentro de `launcher/frontend` | Sí, en `launcher/News/` (un Markdown por versión) |
| Web pública `steplauncher.pages.dev`: landing, descargas, changelog web, About, privacidad, términos, estilos o router de la web | `website/` | `website/AGENTS.md` | `bun run build` dentro de `website/` | No (la web no tiene `Changelogs/`) |
| API: cuenta del jugador, auth, perfil, cosméticos, amigos, notifications, búsqueda | `api/` | `api/AGENTS.md` | `bun run typecheck` dentro de `api/` | No |
| Servidor Yggdrasil (Minecraft): jugar online-mode con la cuenta del launcher, authlib-injector, tokens y skins/capas firmadas | `yggdrasil/` | `yggdrasil/AGENTS.md` | `bun run typecheck` dentro de `yggdrasil/` | No |
| CI, releases, plantillas de issues/PR | `.github/` | El workflow o plantilla afectada | Validar el YAML afectado, sin builds | No |
| Docs del monorepo (este `README.md` / `AGENTS.md` raíz, `LICENSE.md`) | Raíz `/` | Este archivo + el `README.md` raíz | Ninguna (solo markdown) | No |

Si la petición mezcla dos filas (p. ej. "cambia el launcher y la web"), trátala como **dos tareas separadas**, una por subproyecto, y avísalo.

## 2. Regla de oro: aislamiento total entre subproyectos

1. **Un cambio = un subproyecto.** Solo crean, modifican o borran archivos dentro de la carpeta asignada por el enrutador (§1).
2. **Prohibido contaminar**: no toques, "de paso", ni el subproyecto vecino ni la raíz. Nada de "ya que estoy, ajusto también…".
3. **Leer fuera ≠ modificar fuera.** Puedes leer otro subproyecto para entender contexto (p. ej. qué versión muestra la web), pero sin modificarlo.
4. **Sin código compartido.** `launcher/` y `website/` no comparten imports, alias, bindings ni estilos. No crees dependencias cruzadas (`website/` nunca importa `@wailsjs` ni bindings de Wails; `launcher/` nunca importa de `website/`).
5. **Si algo parece exigir un cambio cruzado, PARA.** Avisa al usuario, pide permiso explícito y divídelo en dos cambios independientes.
6. **No pidas ni hagas reestructuraciones del monorepo** (mover carpetas, fusionar `package.json`/`go.mod`, unificar builds) sin orden explícita del owner.

## 3. Flujo maestro de trabajo

1. **Enrutar** (§1): una fila, una carpeta.
2. **Investigar dentro de esa carpeta**: lee su `AGENTS.md`, el código fuente y sus consumidores. Solo si es `launcher/`, consulta también `launcher/News/` antes de diagnosticar (causas raíz y reglas ya documentadas no se re-descubren).
3. **Desarrollar y validar** con los comandos del subproyecto (§4), nunca desde la raíz.
4. **Registrar**: solo `launcher/` genera entradas de changelog, en `launcher/News/` (un Markdown por versión) siguiendo su `README.md`.
5. **Cerrar con el Definition of Done** (§5.1): repasa el checklist antes de dar la tarea por terminada. Falta un punto ⇒ la tarea no está acabada.

## 4.1. Protocolo anti-romper (obligatorio antes de escribir código)

Vale para cualquier subproyecto. El objetivo es que un cambio pequeño no genere un diff gigante ni rompa lo que ya funcionaba:

1. **Lee antes de escribir**: el archivo a modificar y 2-3 vecinos parecidos del mismo dominio. **Imita el patrón existente**; inventar uno nuevo está prohibido.
2. **Cambio mínimo**: toca solo las líneas necesarias. Prohibido reordenar, reformatear en masa, renombrar o "modernizar" código que ya existía y funcionaba.
3. **No tocar generados**: `launcher/frontend/bindings/` (o `@wailsjs/*` generados), `website/dist/`, `.wrangler/`, `bin/`. Se regeneran, nunca se editan a mano.
4. **Contratos congelados salvo permiso**: props de componentes, exports de barrels `Index.ts`, rutas/endpoints, nombres de eventos. Cambiarlos exige aviso y propuesta primero.
5. **Bug fuera de alcance**: repórtalo y pide permiso; prohibido arreglarlo "de paso".
6. **Nada se elimina sin orden explícita** del usuario (ni "código muerto" ni archivos "sobrantes").

## 4. Verificación por subproyecto (no mezclar)

No hay `go.mod` ni `package.json` en la raíz: **todo se ejecuta dentro del subproyecto**.

| Subproyecto | Dónde ejecutar | Comandos |
|---|---|---|
| `launcher/` backend | `launcher/` | `go build ./...` |
| `launcher/` frontend | `launcher/frontend` | `bun install` (solo si faltan deps) · `bun run build` (type-check + Vite, obligatorio) |
| `launcher/` app completa | `launcher/` | `wails3 dev` (dev) · `wails3 build` (binario en `bin/`) |
| `website/` | `website/` | `bun install` · `bun run build` (type-check + Vite, obligatorio) · `bun run dev` (dev) · `bun run deploy` (solo al desplegar a Pages) |
| `api/` | `api/` | `bun install` (solo si faltan deps) · `bun run typecheck` (obligatorio antes de cada PR) · `bun run dev` · `bun run deploy` |
| `yggdrasil/` | `yggdrasil/` | `bun install` (solo si faltan deps) · `bun run typecheck` (obligatorio antes de cada PR) · `bun run gen:claves` (par RSA local) · `bun run dev` · `bun run deploy` |

Gestor frontend **siempre Bun** (`bun install`, `bun run build`). **Prohibido npm** en todo el monorepo (más lento y riesgo de malware en paquetes; Bun valida al descargar).

## 5. Reglas globales (valen en todo el monorepo)

- **Español** en comunicación y comentarios de código.
- **Git y destrucción**: prohibidos `reset`, `clean`, `checkout .` para "limpiar errores". No borrar archivos sin permiso explícito del usuario.
- **SCSS obligatorio**: nada de CSS plano suelto ni estilos inline complejos. Cada componente usa `<style scoped lang="scss">`, hojas junto a su dominio/componente, importadas con `@use`, siguiendo el patrón de las hojas existentes. Variables `var(--color-*)`, alias `@/...` (y `@wailsjs/...` solo en `launcher/`).
- **Secrets**: nunca hardcodeados. En `website/` van en `.env` (local) + `wrangler.jsonc` (producción) con la misma variable (ver `website/AGENTS.md`).
- **Concurrencia Go/Wails** (solo `launcher/`): prohibido bloquear el hilo principal o los bindings; no mantener `sync.RWMutex` en I/O o callbacks; evitar self-deadlocks (ver `launcher/AGENTS.md`).
- **Desktop-only** (solo `launcher/`): Windows/macOS/Linux. `build/ios/` no existe ni debe restaurarse; las carpetas `build/<plataforma>/` existentes son requeridas por los includes del `Taskfile.yml` y no se eliminan.

### 5.1. Definition of Done (checklist obligatorio de cierre)

Antes de declarar una tarea acabada, verifica punto a punto (cada skill lo detalla para su subproyecto):

1. **Alcance**: los archivos modificados están solo en la carpeta del subproyecto (revisar con `git status`).
2. **Diff mínimo**: no hay renombres, reordenaciones ni reformateos no pedidos.
3. **Verificación del subproyecto en verde** (§4), sin errores ni warnings nuevos.
4. **Patrones imitados**: el cambio sigue el estilo/naming/estructura de los vecinos; no se inventó un sistema nuevo.
5. **Coherencia visual** (si es UI): cero estilos inline complejos, cero CSS plano, cero valores mágicos fuera de tokens.
6. **Documentación**: `News/` actualizada (launcher) o `docs/` actualizada (api/yggdrasil) si toca.
7. **Sin secretos**: nada hardcodeado en el diff.

### 5.2. Coherencia visual (mantener la identidad de la app, prohibido romperla)

- **Primero mirar, después escribir**: antes de crear o retocar cualquier pieza visual, abrir 1-2 equivalentes existentes y copiar su estructura SCSS, orden de propiedades, naming y escala.
- **Todo desde tokens**: en `launcher/` los valores visuales salen de `frontend/src/Common/Styles/base/_tokens.scss` y `_motion.scss` (`--color-*`, `--ui-*`, `--sl-*`). En `website/`, de las variables `--color-*` y patrones ya existentes. Un valor que no existe en tokens ⇒ reutilizar el más cercano o proponer añadirlo, nunca hardcodear.
- **Una sola estética por superficie**: `launcher/` es plano minimalista oscuro (superficies mates, sin gradientes ni blur); `website/` mantiene su estilo propio ya establecido. Prohibido mezclar identidades o copiar estilos del launcher a la web.
- **Animación reutilizable**: usar los motion existentes (`UiFade`, `UiPop`, `UiSlide*`, `UiMount` en launcher; patrones equivalentes en web). Duraciones y curvas solo de tokens; nada elástico ni animaciones sueltas por componente.
- **Si duda entre "queda bonito" y "coherente con lo existente"**: gana lo coherente.

## 6. Dónde vive cada cosa (chuleta para no perderse)

- `launcher/`: `main.go`, `go.mod`, `Taskfile.yml`, `internal/` (Config, Core, Handlers/Engine, Music, Services, Tray, Updater…), `frontend/` (`frontend/src/` por dominios: MainMenu, Instances, Accounts, Settings, Downloads, Mods, News, Screenshots, Logs, Crash, Welcome, Widgets + `Common/` (librería Ui, NativeWails, Overlays) + `bindings/` generados), `resources/` (imágenes de soporte para las noticias/Markdown del changelog: capturas y banners; NO son assets ni recursos de ejecución del launcher), `build/` (config Wails por plataforma), `bin/` (binarios), `News/` (changelog en Markdown por versión y memoria histórica del launcher), `README.md` + `AGENTS.md` propios.
- `website/`: `web/src/` (Home, Download, Changelog, About, Blog, Auth, Branding, Community, Credits, Docs, Faq, Privacy, Terms + `Common/`), `web/public/`, `vite.config.ts`, `wrangler.jsonc`, `dist/` (generado, no se edita a mano), `AGENTS.md` propio.
- `api/`: backend de la cuenta del jugador (Cloudflare Workers + Hono + Supabase): `src/` (index, env, lib, middleware, routes/v1, schemas/v1, types), `docs/` (arquitectura, oauth, cuentas, api/v1), `db/` (v1 + migrations), `scripts/` (build-db-bundle.ts), `AGENTS.md` + `README.md` propios.
- `yggdrasil/`: servidor Yggdrasil de juego (Cloudflare Workers + Hono + Supabase, misma base de usuarios que `api/` pero servicio independiente): `src/` (index, env, lib, middleware, routes, schemas, types), `docs/` (base-yggdrasil, integración, uso-launcher, servidores, contrato, decisiones), `db/` (SQL propio: ygg_tokens, ygg_joins, ygg_textures), `scripts/` (generar-claves.js), `AGENTS.md` + `README.md` propios.
- `.github/`: `workflows/` (prerelease, publish-release, release), plantillas, `release.yml`, `settings.yml`.
- Raíz `/`: solo índice del monorepo (`README.md`, este `AGENTS.md`, `LICENSE.md`, `CODE_OF_CONDUCT.md`, `.gitignore`).

## 7. Errores típicos de IA en este repo (no cometer)

- Compilar o instalar desde la raíz (`go build ./...` o `bun install` en `/`): siempre dentro del subproyecto.
- Tocar `launcher/` cuando pidieron `website/` (o viceversa).
- Usar bindings Wails o `@wailsjs` en `website/`.
- Crear CSS plano, estilos inline complejos o inventar un sistema de estilos nuevo en vez de seguir el existente.
- Hardcodear tokens/sitekeys o exponer endpoints internos en la UI.
- Tocar `build/<plataforma>/`, sus includes del `Taskfile.yml`, o "restaurar" `build/ios/`.
- Documentar en `News/` cosas de `website/`/`api/`, o inventar entradas ficticias: los changelogs registran hechos reales del `launcher/` (ver `launcher/News/README.md`).
- Fragmentar una tarea en varios MD: **una tarea = una entrada** (solo en `launcher/News/`, un Markdown por versión).

## 8. Skills disponibles (OpenCode)

El proyecto incluye skills en `.opencode/skills/` (IDs exactos, case-sensitive) para
orientar a cualquier IA. OpenCode las descubre automáticamente; a mayor detalle,
cargar la skill correspondiente con el tool `skill` pasando su ID:

| ID | Cuándo cargarla |
|---|---|
| `steplauncher-overview` | Dudas de alcance o de qué subproyecto tocar |
| `steplauncher-launcher` | App de escritorio, backend Go, frontend Vue, bindings |
| `steplauncher-launcher-ui` | Componentes, vistas, SCSS, librería Ui y diseño |
| `steplauncher-launcher-news` | Changelog / memoria del launcher en `launcher/News/` |
| `steplauncher-news-create` | Crear una nueva noticia/versión en `launcher/News/` con plantillas |
| `steplauncher-report-issue` | Reportar problemas, bugs o errores y abrir issue en GitHub |
| `steplauncher-website` | Web pública (`website/`) |
| `steplauncher-api` | API de cuenta del jugador (`api/`) |
| `steplauncher-yggdrasil` | Servidor Yggdrasil (`yggdrasil/`) |
| `steplauncher-quality` | Verificación, convenciones, SCSS, secrets, git |

La configuración de OpenCode del proyecto vive en `opencode.jsonc` (raíz).
