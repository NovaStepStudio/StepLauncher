---
name: StepLauncher Desktop App
description: App de escritorio (Wails v3 + Go + Vue 3). Usar cuando se trabaja en launcher/, backend Go, frontend Vue, bindings, instancias, cuentas, Java, modloaders, música, personalización, updater o tray.
---

# StepLauncher — App de escritorio (`launcher/`)

## Cuándo usar

Cualquier cambio dentro de `launcher/`: código Go (`internal/`), frontend Vue
(`frontend/src`), bindings, configuración Wails, assets, News o documentación.

## Tecnología y versiones

- Backend: **Go 1.26.4** (go.mod) + **Wails v3**.
- Frontend: Vue 3 + TS + Vite en `frontend/src`.
- Gestor frontend: **Bun** obligatorio (`bun install`, `bun run build`).
- Arquitectura frontend: **feature-first por dominios** dentro de `frontend/src`:
  cada dominio (`MainMenu/`, `Instances/`, `Accounts/`, `Settings/`, `Downloads/`…)
  contiene su vista principal, `Types.ts`, `Index.ts` (barrel), `Styles/` y
  `Components/`. Lo transversal vive en `Common/`.

## Estructura backend (orientación)

- `main.go`, `go.mod`, `Taskfile.yml`.
- `internal/`: Config, Core, Handlers/Engine, Music, Services, Tray, Updater…
- `frontend/`: frontend Vue + bindings generados en `frontend/wailsjs` (no editar a mano).
- `resources/`: imágenes de soporte para las noticias/Markdown del changelog (capturas y banners). NO son assets ni recursos de ejecución del launcher.
- `build/`: config Wails por plataforma (`windows`, `darwin`, `linux`, `android`).
- `bin/`: binarios generados.
- `News/`: changelog en Markdown por versión.

## Flujo maestro de trabajo

1. **Investigar antes de actuar**: leer código fuente y consumidores.
2. **Desarrollar y validar**:
   - Solo frontend: `bun run type-check` en `frontend/` (sin `go build` ni build Vite).
   - Toca backend Go o bindings: `go build ./...` en la raíz del launcher **y**
     type-check del frontend.
3. **Registrar cambios**: documentar en el changelog de la versión en curso dentro de
   `launcher/News/` (un único Markdown por versión). Ver skill
   `steplauncher-launcher-news`.

## Definition of Done (checklist de cierre)

1. **Alcance**: archivos tocados solo en `launcher/` (`git status --short`).
2. **Diff mínimo**: sin reformateos, renombres ni reordenaciones no pedidos.
3. **Verificación**: según lo tocado → type-check frontend, y/o `go build ./...`,
   y/o build Vite completo. Sin errores ni warnings nuevos.
4. **Backend Go**: si añadiste goroutines, no bloqueas hilo principal ni callbacks
   con locks; I/O largo va en goroutine con resultado al frontend vía evento/ctx.
5. **UI**: si tocaste `.vue`/`.scss`, trío completo y tokens; ver skill
   `steplauncher-launcher-ui`.
6. **News**: entrada en el Markdown de la versión en curso (solo hechos reales,
   verificado con `node News/Templates/Verify-News.js` desde `launcher/`).
7. **Sin secretos** en el diff.

## Anti-romper (reglas duras del launcher)

- **Generados intocables**: `frontend/bindings/` y todo `@wailsjs/*` se regeneran
  con Wails; editarlos a mano los pierde.
- **`launcher_config.json`**: solo se acumulan campos nuevos opcionales con
  defecto; prohibido renombrar o quitar claves existentes (rompe configs reales
  de usuarios).
- **API interna de Go**: nombres/exports que consumen bindings o News templates →
  cambio exige aviso previo.
- **Bug fuera de alcance**: repórtalo y pide permiso.

## Reglas críticas

- **Concurrencia**: no bloquear el hilo principal ni los bindings de Wails. No
  mantener `sync.RWMutex` en I/O o callbacks. Evitar self-deadlocks.
- **Componentes Vue en tres archivos separados (obligatorio)**: todo `.vue` existe
  siempre como trío:
  - `Dominio/Components/Nombre/Nombre.vue` → solo template + `<script setup>` mínimo
    de cableado (imports de su `.ts` y llamada al composable, sin lógica de negocio)
    + `<style src="./Styles/Nombre.scss" scoped lang="scss">` sin reglas.
  - `Dominio/Components/Nombre/Nombre.ts` → exporta `useNombre(...)` con toda la
    lógica (Composition API, estado, datos, helpers).
  - `Dominio/Components/Nombre/Styles/Nombre.scss` → SCSS con `@use`, variables
    `var(--color-*)` y tokens `var(--ui-*)`, sin CSS plano ni estilos inline.
  - La vista raíz del dominio sigue el mismo patrón: `Dominio/Nombre.vue` +
    `Dominio/Nombre.ts` (`useNombre`) + `Dominio/Styles/Nombre.scss`, más
    `Dominio/Types.ts` y `Dominio/Index.ts` (barrel).
- **Estilos de UI**: nada de estilos inline complejos; hojas SCSS en `Styles/` del
  dominio o componente, importadas con `@use`. Respeta `var(--color-*)` y
  `var(--ui-*)`.
- **Imports alias**: siempre `@wailsjs/...` y `@/...`, nunca rutas relativas largas.
- **Git y destrucción**: prohibido `reset`, `clean`, `checkout .` para limpiar
  errores. No borrar archivos sin permiso explícito.
- **Nombres de archivo**: todo archivo nuevo de código (`.vue`, `.ts`, `.scss` de
  componentes) en `PascalCase`. Excepciones: configs y entradas ya existentes en
  minúscula (`vite.config.ts`, `env.d.ts`, `tsconfig*.json`, parciales SCSS
  históricos con `_`).
- **Idioma del código**: identificadores (archivos, funciones, métodos, variables,
  props, eventos, tipos) en **inglés**; comentarios y textos visibles en **español**.
- **Puente nativo único (`Common/NativeWails/`)**: todo acceso a bindings
  `@wailsjs/...` y runtime `@wailsio/...` vive ahí (un módulo por servicio +
  `Calls.ts` con `tryNative` + `Models.ts` + barrel `Index.ts`). Prohibido importar
  `@wailsjs/...` o `@wailsio/...` fuera de ese dominio: el resto importa desde
  `@/Common/NativeWails/Index`.
- **Config única en `launcher_config.json`**: única fuente durable (vía
  NativeWails); el bootstrap la carga antes de montar el menú. Prohibido
  `localStorage`/cookies para config (solo lectura única para migrar lo viejo y se
  borra). Sin backend valen los defectos. Autoguardado al toque (sin temporizadores
  diferidos).
- **AVISOS (`UiNotifications`)**: `notify({ title, message?, type? })`; posición y
  duración en Apariencia. El host ya monta en `App.vue`; no montar más hosts.
- **Desktop-only**: Windows/macOS/Linux. `build/ios/` no existe ni debe restaurarse.
  Las carpetas `build/<plataforma>/` existentes son requeridas por los includes del
  `Taskfile.yml`.

## Sistema de diseño / librería Ui

Ver skill `steplauncher-launcher-ui` para detalle completo. Resumen:

- Librería en `Common/Components/Ui/` + `Common/Styles/base/_tokens.scss` +
  `_motion.scss`: todo valor visual compartido (radios, superficies, sombras,
  tiempos, curvas, foco) vive en los tokens.
- Las secciones usan los componentes tal cual (props), sin estilos extra desde fuera.
- **Prohibidos los gradientes**: superficies planas (`color-mix` con colores de
  personalización). El único "gradiente" permitido es el relleno de progreso de
  sliders (dos tonos planos).
- **Plano minimalista**: superficies mates, sin blur (`backdrop-filter`) ni
  brillos/glows. Sombras neutras sutiles y focos de accesibilidad sí valen.
- Todo entra y sale animado: transiciones globales `UiFade`, `UiPop`, `UiSlideUp`,
  `UiSlideDown`, `UiSlideRight` y montaje escalonado `UiMount` (`--ui-stagger`).
  Curva y tiempos siempre de los tokens; nada elástico exagerado.
- Entradas corren con la app visible: no animar al montar detrás del splash u
  overlays (usar clase de estado como `menuEntered` cuando el bootstrap termina).
- Foco visible siempre: anillo `var(--ui-focus-ring)` en todo interactivo; se
  respeta el interruptor global `[data-anim="off"]`.

## Comandos de verificación

```powershell
# backend (dentro de launcher/)
go build ./...
# frontend (dentro de launcher/frontend)
bun install          # solo si faltan deps
bun run build        # type-check + build Vite
# app completa
wails3 dev           # desarrollo
wails3 build         # binario en bin/
```

Lee `launcher/AGENTS.md` y `launcher/News/README.md` (si es bug/cambio documentable)
antes de diagnosticar: causas raíz y reglas ya documentadas no se re-descubren.