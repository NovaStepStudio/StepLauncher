---
name: StepLauncher Monorepo Overview
description: Navegación y routing del monorepo StepLauncher (launcher/web/api/yggdrasil). Usar cuando el alcance de una tarea no esté claro o se necesite decidir qué subproyecto tocar.
---

# StepLauncher — Visión general del monorepo

StepLauncher es un **monorepo con subproyectos independientes**. Cada subproyecto se
desarrolla, verifica y despliega por separado. Antes de tocar código, clasifica la
petición en uno de los subproyectos y quédate en esa carpeta.

## Regla de oro

1. **Un cambio = un subproyecto.** Solo crear, modificar o borrar archivos dentro de
   la carpeta asignada.
2. **No contaminar**: no tocar el subproyecto vecino ni la raíz "de paso".
3. **Leer fuera ≠ modificar fuera**: se puede leer otro subproyecto para entender
   contexto, sin modificarlo.
4. **Sin código compartido**: `launcher/` y `website/` no comparten imports,
   alias, bindings ni estilos. `yggdrasil/` nunca importa de `api/`.
5. **Si parece exigir un cambio cruzado, PARAR**: avisar al usuario, pedir permiso
   explícito y dividir en dos cambios independientes.
6. **No reestructurar el monorepo** (mover carpetas, fusionar `package.json`/`go.mod`,
   unificar builds) sin orden explícita del owner.

## Routing — qué carpeta toca cada petición

| Si piden… | Trabaja SOLO en… | Lee primero… | Verificación obligatoria |
|---|---|---|---|
| App de escritorio: jugar, descargar versiones, lanzar Minecraft, Java, modloaders, instancias, cuentas, música, personalización, bindings Wails, backend Go, crash, logs, updater, tray | `launcher/` | `launcher/AGENTS.md` + `launcher/News/README.md` si es bug/cambio | `go build ./...` en `launcher/` + `bun run build` en `launcher/frontend` |
| Web pública (`steplauncher.pages.dev`): landing, descargas, changelog web, About, privacidad, términos, estilos, router | `website/` | `website/AGENTS.md` | `bun run build` en `website/` |
| API: cuenta del jugador, auth, perfil, cosméticos, amigos, notifications, búsqueda | `api/` | `api/AGENTS.md` | `bun run typecheck` en `api/` |
| Servidor Yggdrasil: jugar online-mode con la cuenta del launcher, authlib-injector, tokens y skins/capas firmadas | `yggdrasil/` | `yggdrasil/AGENTS.md` | `bun run typecheck` en `yggdrasil/` |
| CI, releases, plantillas de issues/PR | `.github/` | workflow o plantilla afectada | Validar YAML, sin builds |
| Docs del monorepo (`README.md`, `AGENTS.md` raíz, `LICENSE.md`) | Raíz `/` | Este archivo + `README.md` raíz | Ninguna |

Si la petición mezcla dos filas, tratarla como **dos tareas separadas**, una por
subproyecto, y avisarlo.

## Mapa de carpetas (chuleta)

- `launcher/`: `main.go`, `go.mod`, `Taskfile.yml`, `internal/` (Config, Core,
  Handlers/Engine, Music, Services, Tray, Updater…), `frontend/` (Vue por dominios +
  bindings generados), `resources/`, `build/` (config Wails por plataforma),
  `bin/` (binarios), `News/` (changelog en Markdown por versión), `README.md` + `AGENTS.md`.
- `website/`: `web/src/` (Home, Download, Changelog, About, Common…), `web/public/`,
  `vite.config.ts`, `wrangler.jsonc`, `dist/` (generado, no editar a mano), `AGENTS.md`.
- `api/`: `src/` (index, env, lib, middleware, routes/v1, schemas/v1, types), `docs/`,
  `db/` (v1 + migrations), `scripts/`, `AGENTS.md` + `README.md`.
- `yggdrasil/`: `src/` (index, env, lib, middleware, routes, schemas, types),
  `docs/`, `db/`, `scripts/`, `AGENTS.md` + `README.md`.
- `.github/`: `workflows/` (prerelease, publish-release, release), plantillas,
  `release.yml`, `settings.yml`.
- Raíz `/`: solo índice (`README.md`, este `AGENTS.md`, `LICENSE.md`,
  `CODE_OF_CONDUCT.md`, `.gitignore`).

## Changelogs

- Solo `launcher/` genera entradas en su `News/` (un Markdown por versión).
- `website/`, `api/`, `yggdrasil/` y `.github/` **no** generan changelogs.

## Reglas globales (valen en todo el monorepo)

- **Español** en comunicación y comentarios de código.
- **Git y destrucción**: prohibido `reset`, `clean`, `checkout .` para limpiar
  errores. No borrar archivos sin permiso explícito.
- **Protocolo anti-romper y Definition of Done**: ver `AGENTS.md` raíz (§4.1 y
  §5.1) y la skill `steplauncher-quality`. Toda tarea cierra con su checklist:
  alcance correcto, diff mínimo, verificación del subproyecto en verde, patrones
  imitados, coherencia visual, documentación y sin secretos.
- **SCSS obligatorio**: nada de CSS plano suelto ni estilos inline complejos.
  `<style scoped lang="scss">`, hojas junto a su dominio, importadas con `@use`.
  Variables `var(--color-*)`, alias `@/...` (y `@wailsjs/...` solo en `launcher/`).
- **Secrets**: nunca hardcodeados; en `website/` van en `.env` (local) +
  `wrangler.jsonc` (producción) con la misma variable.
- **Concurrencia Go/Wails** (`launcher/`): no bloquear el hilo principal ni los
  bindings; no mantener `sync.RWMutex` en I/O/callbacks; evitar self-deadlocks.
- **Desktop-only** (`launcher/`): Windows/macOS/Linux. `build/ios/` no existe ni
  debe restaurarse; las carpetas `build/<plataforma>/` existentes son requeridas
  por los includes del `Taskfile.yml`.

## Verificación por subproyecto (no mezclar)

No hay `go.mod` ni `package.json` en la raíz: todo se ejecuta dentro del subproyecto.

- `launcher/` backend → `cd launcher` → `go build ./...`
- `launcher/` frontend → `cd launcher/frontend` → `bun install` (solo si faltan deps) ·
  `bun run build`
- `website/` → `cd website` → `bun install` · `bun run build` · `bun run dev` · `bun run deploy`
- `api/` → `cd api` → `bun install` (solo si faltan deps) · `bun run typecheck` · `bun run dev` · `bun run deploy`
- `yggdrasil/` → `cd yggdrasil` → `bun install` (solo si faltan deps) · `bun run typecheck` ·
  `bun run gen:claves` · `bun run dev` · `bun run deploy`

Gestor frontend siempre **Bun** (`bun install`, `bun run build`). **Prohibido npm**.

## Trampas comunes de IA en este repo

- Compilar o instalar desde la raíz.
- Tocar `launcher/` cuando pidieron `website/` (o viceversa).
- Usar bindings Wails o `@wailsjs` en `website/`.
- Crear CSS plano, estilos inline complejos o inventar un sistema de estilos nuevo.
- Hardcodear tokens/sitekeys o exponer endpoints internos en la UI.
- Tocar `build/<plataforma>/` o "restaurar" `build/ios/`.
- Documentar en `News/` cosas de `website/`/`api/` o inventar entradas.
- Fragmentar una tarea en varios MD: una tarea = una entrada (solo `launcher/News/`,
  un Markdown por versión).

**Lee siempre el `AGENTS.md` del subproyecto antes de actuar.** Si todavía tienes dudas
de qué subproyecto toca la petición, usa la tabla de routing de arriba y pregunta.