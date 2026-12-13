---
name: StepLauncher Quality
description: Convenciones globales, verificación por subproyecto y buenas prácticas del monorepo. Usar cuando se necesitan comandos de build/typecheck, estilo de código, SCSS, seguridad de secretos, naming o reglas de git.
---

# StepLauncher — Calidad y convenciones globales

## Cuándo usar

Cualquier cambio cuando necesitas confirmar cómo verificar, cómo nombrar archivos,
cómo escribir estilos, cómo manejar secretos o reglas de git del monorepo.

## Definition of Done (checklist de cierre obligatorio)

Una tarea solo está acabada cuando estos 7 puntos pasan. Si uno falla, sigue
trabajando o avisa; nunca declarar "hecho" a medias:

1. **Alcance**: los archivos tocados están solo en la carpeta del subproyecto
   (revisar con `git status --short`). Un archivo fuera = corregir o avisar.
2. **Diff mínimo**: sin renombres, reordenaciones ni reformateos que no pidieron.
3. **Verificación en verde** (tabla de abajo), sin errores ni warnings nuevos.
4. **Patrones imitados**: el cambio sigue el estilo/naming/estructura de los
   vecinos. No se inventó ninguno nuevo.
5. **Coherencia visual** (si es UI): cero CSS plano, cero estilos inline
   complejos, cero valores mágicos fuera de tokens. Ver sección de abajo.
6. **Documentación**: `launcher/News/` ( launcher) o `docs/` (api/yggdrasil)
   actualizadas si el cambio lo amerita.
7. **Sin secretos**: nada hardcodeado en el diff (ver abajo).

## Protocolo anti-romper (antes de escribir código)

1. **Lee antes de escribir**: el archivo a tocar + 2-3 vecinos parecidos.
   Imitar el patrón existente; inventar uno nuevo está prohibido.
2. **Cambio mínimo**: solo las líneas necesarias.
3. **No tocar generados**: `launcher/frontend/bindings/` y todo `@wailsjs/*`
   generado, `website/dist/`, `.wrangler/`, `bin/`, `.keys/`.
4. **Contratos congelados salvo permiso**: props, exports de barrels `Index.ts`,
   rutas/endpoints, nombres de eventos, campos de `launcher_config.json`.
5. **Bug fuera de alcance**: repórtalo y pide permiso; no lo arregles "de paso".
6. **Nada se elimina sin orden explícita** del usuario.

## Coherencia visual (cómo no romper la identidad)

- **Primero mirar, después escribir**: abrir 1-2 piezas equivalentes existentes
  y copiar su estructura SCSS, orden de propiedades, naming y escala.
- **Launcher (`launcher/`)**: plano minimalista oscuro. Todo valor visual vive en
  `frontend/src/Common/Styles/base/_tokens.scss` y `_motion.scss`
  (`--color-*`, `--ui-radius-*`, `--ui-shadow-*`, `--ui-duration-*`, `--ui-ease`,
  `--ui-stagger`, `--sl-anim-*`). Prohibidos gradientes, blur y glows. Animación
  solo vía `UiFade`/`UiPop`/`UiSlide*`/`UiMount`, eso sí, con tiempos de tokens.
- **Website (`website/`)**: mantener su estilo ya establecido; variables
  `--color-*` propias de la web; responsive obligatorio; jamás importar estilos
  ni estética de la app de escritorio.
- **Regla de desempate**: si duda entre "queda más bonito" y "coherente con lo
  existente", gana lo coherente.

## Verificación por subproyecto (no mezclar)

No hay `go.mod` ni `package.json` en la raíz: todo se ejecuta dentro del
subproyecto. Gestor frontend siempre **Bun** (`bun install`, `bun run build`).
**Prohibido npm**.

- `launcher/` backend → en `launcher/` → `go build ./...`
- `launcher/` frontend → en `launcher/frontend` → `bun install` (solo si faltan
  deps) · `bun run build` (type-check + Vite)
- `launcher/` app completa → en `launcher/` → `wails3 dev` · `wails3 build`
- `website/` → en `website/` → `bun install` · `bun run build` · `bun run dev` ·
  `bun run deploy`
- `api/` → en `api/` → `bun install` (solo si faltan deps) ·
  `bun run typecheck` · `bun run dev` · `bun run deploy`
- `yggdrasil/` → en `yggdrasil/` → `bun install` (solo si faltan deps) ·
  `bun run typecheck` · `bun run gen:claves` · `bun run dev` · `bun run deploy`

## Comunicación y código

- **Español** en comunicación y comentarios de código.
- Identificadores (archivos, funciones, métodos, variables, props, eventos, tipos) en
  **inglés**.
- Comentarios de código y textos visibles al usuario en **español**.

## SCSS obligatorio

- Nada de CSS plano suelto ni estilos inline complejos.
- Cada componente usa `<style scoped lang="scss">`, hojas junto a su dominio/
  componente, importadas con `@use`.
- Variables `var(--color-*)`, alias `@/...` (y `@wailsjs/...` solo en
  `launcher/`).
- SCSS vive junto a su dominio/componente.
- En `website/`, la web mantiene estilo visual existente; revisar hojas
  existentes antes de crear una nueva para seguir el mismo patrón.

## Naming de archivos

- Todo archivo nuevo de código fuente (`.vue`, `.ts`, hojas `.scss` de
  componentes) empieza con mayúscula en `PascalCase` (ej. `UiButton.vue`,
  `UiButton.scss`, `Index.ts`).
- Excepciones: configuraciones y entradas ya existentes en minúscula
  (`vite.config.ts`, `env.d.ts`, `tsconfig*.json`, parciales SCSS históricos
  con `_` como `_buttons.scss`).

## Secrets

- Nunca hardcodeados. En `website/` van en `.env` (local) + `wrangler.jsonc`
  (producción) con la misma variable.
- En `api/` y `yggdrasil/`: config no secreta en `vars` de `wrangler.jsonc`;
  secretos con `wrangler secret put` (producción) o `.dev.vars` local
  (gitignored). Plantilla sin valores: `.dev.vars.example`.
- Revisión antes de cada `commit`/`pull`: `git diff --cached` + buscar patrones
  de secretos en `src` y `wrangler.jsonc`. Si aparece un valor real: parar,
  mover a secreto y **rotarlo**.

## Git y destrucción

- Prohibido `reset`, `clean`, `checkout .` para limpiar errores.
- No borrar archivos sin permiso explícito del usuario.
- Carpetas `build/<plataforma>/` existentes (`windows`, `darwin`, `linux`,
  `android`) requeridas por includes del `Taskfile.yml`: no eliminarlas.
- El proyecto es desktop-only (Windows/macOS/Linux). `build/ios/` NO existe y
  su include NO está en `Taskfile.yml`: no restaurarlo ni añadirlo.

## Concurrencia Go/Wails (`launcher/`)

- Prohibido bloquear el hilo principal o los bindings.
- No mantener `sync.RWMutex` en I/O o callbacks.
- Evitar self-deadlocks.

## Responsive (website/)

- Todo lo nuevo o modificado debe funcionar en móvil y tablet, no solo escritorio:
  layouts fluidos, sin scroll horizontal, textos e imágenes que no se rompan en
  pantallas angostas.
- Usar breakpoints existentes y mantener el mismo criterio.
- Botones y enlaces con tamaño suficiente, menús usables sin hover (táctil).
- Si algo no puede ser responsive, avisar y justificar.

## Seguridad mínima (api/ + yggdrasil/)

- Rate limit + auth + validación Zod + acceso con RLS/supabaseForUser +
  errores genéricos + tablas con RLS.
- Detalle en `api/AGENTS.md` §2 y `yggdrasil/AGENTS.md` §3.

## Aislamiento y cambios cruzados

- Un cambio = un subproyecto. Para mezclar filas del routing, tratar como dos
  tareas separadas y avisar.
- Leer fuera para contexto sí; modificar fuera no, sin permiso explícito.

## Revisión anti-regresión con grep (antes de cerrar)

Según dónde trabajaste, lanza estas búsquedas sobre tu diff/carpeta y examina
cada resultado:

- **En `website/` / raíz de frontend web**: `@wailsjs|@wailsio` → prohibido (0 resultados).
- **En aplicación Vue (ambas webs)**: `style="` y `document.querySelector` → revisar (solo excepciones justificadas).
- **En `launcher/frontend`**: rutas relativas profundas `from '\.\./\.\./\.\./` → reemplazar por alias `@/`.
- **En `api/` + `yggdrasil/`**: `c\.env\.|service_role|localStorage` → cada caso debe estar justificado (getEnv, admin documentado, nada en cliente).
- **En cualquier subproyecto (si tocaste estilos)**: `(?:^|\s)(?:background|color)\s*:\s*#` en hojas nuevas → el valor debe venir de un token salvo justificación.

## Trampas típicas de IA

- Compilar o instalar desde la raíz.
- Tocar `launcher/` cuando pidieron `website/` (o viceversa).
- Usar bindings Wails o `@wailsjs` en `website/`.
- Crear CSS plano o estilos inline complejos.
- Hardcodear tokens/sitekeys o exponer endpoints internos en la UI.
- Tocar `build/<plataforma>/` o "restaurar" `build/ios/`.
- Usar npm en vez de Bun.
- Documentar en `News/` cosas de otros subproyectos.