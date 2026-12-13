# Guía para Agentes de IA - StepLauncher

StepLauncher es un launcher de Minecraft construido sobre **Wails v3** (backend en Go) y **Vue 3 + TS** (frontend). Debido a su tamaño (más de 80 archivos acoplados), esta guía establece las directivas y el flujo maestro de desarrollo.

---

## Estructura Tecnológica y Versiones
- **Backend**: Go **1.26.4** (go.mod) + Wails **v3**.
- **Frontend**: Vue 3 + TS + Vite en `frontend/src`.
- **Gestor Frontend**: **Bun** (obligatorio usar `bun install` y `bun run build`).
- **Arquitectura Frontend**: Organización por **dominios** (feature-first) dentro de `frontend/src`: cada dominio (`MainMenu/`, `Instances/`, `Accounts/`, `Settings/`, `Downloads/`…) es una carpeta que contiene su vista principal, sus `Types.ts`, su `Index.ts` (barrel), su carpeta `Styles/` y su carpeta `Components/`. Cada componente vive en su propia subcarpeta con sus tres archivos (`Nombre.vue` + `Nombre.ts` + `Styles/Nombre.scss`). Lo transversal (reutilizable entre dominios) vive en `Common/` (componentes, stores, composables, estilos base y por tipo de componente). Los diálogos pequeños se abren a través del sistema global de overlays (`Common/Overlays/`), nunca importados dentro de otros overlays.
- **Verificación**: `go build ./...` en la raíz. Build completo: `wails build` (compila, genera bindings en `frontend/wailsjs` y empaqueta el binario).

## Flujo Maestro de Trabajo
Toda tarea ejecutada por un agente de IA debe seguir este orden estricto de razonamiento:
1. **Investigar antes de actuar**: Leer el código fuente y sus consumidores.
2. **Desarrollar y Validar**: Si el cambio es solo frontend, basta `bun run type-check` en `frontend/` (sin `go build` ni build de Vite). Si toca backend Go o bindings, compilar con `go build ./...` en la raíz del launcher y pasar el type-check del frontend.
3. **Registrar Cambios**: documentar todo en el changelog de la versión en curso, dentro de `launcher/News/` (un único Markdown por versión, ver la sección siguiente).

---

## Depuración en el dispositivo Android (adb)

- **Solo con autorización explícita y adb ya configurado**: se puede usar `adb` para depurar StepLauncher en un teléfono real, pero únicamente si el usuario lo autoriza y `adb devices` muestra el dispositivo como `device` (conexión y depuración USB ya resueltas). El agente no configura adb, no empareja dispositivos ni instala herramientas por su cuenta.
- **Si no se cumple, la tarea continúa sin adb**: si falta la autorización o adb no está listo, el agente sigue la petición con el código y las herramientas del proyecto, y avisa al usuario de que necesitará adb si requiere más información de cómo se está comportando la app en el dispositivo.
- **Solo cuando sea estrictamente necesario**: adb no se usa por costumbre ni para tareas que se resuelven leyendo código o con los comandos del subproyecto. Se reserva para observar el dispositivo real (logs, pantalla, instalación, comportamiento del runtime) y nunca para descargar, crear instancias ni modificar datos del usuario sin permiso.

---

## Changelog de la versión: un único Markdown en `launcher/News/` (obligatorio)

- **El changelog vive en `launcher/News/`**: un solo archivo Markdown por versión (`launcher/News/StepLauncher-X.Y.Z/StepLauncher-X.Y.Z.md`) con **todos** los cambios y correcciones de esa versión, agrupados por tema. Ya no existe la carpeta `Changelogs/`: el changelog de usuario y la memoria del proyecto son el mismo documento.
- **El trabajo en curso se acumula en el Markdown de la versión en curso**: antes de escribir, lee el MD de esa versión y amplía el grupo temático que corresponda. **Nunca** crees un segundo changelog, ni dupliques el bloque, ni renumeres lo que ya está escrito.
- **Estructura del Markdown**:
  - `#` — título de la versión (lo pinta la barra del lector).
  - `##` — **grupo temático** (buscadores, descargas, interfaz…).
  - `###` — un cambio o una corrección, numerado.
  - `####` — el apartado del cambio: Qué cambió, Por qué, API afectada, Comportamiento anterior/nuevo, Cómo verificar.
  - `#####` y `######` — subapartados.
- **Agrupado por tema**, no por orden de trabajo: quien lee busca la funcionalidad que ve en la app, no el commit que la trajo.
- **Sin tablas**: los datos de la versión (fecha, tipo, estado) van en el `news.json` de la carpeta, nunca en el cuerpo del documento. El changelog se lee en pantalla.
- **Solo hechos reales**: cada cambio documenta lo que ocurrió de verdad (código, logs, comportamiento verificado). Nada hipotético ni inventado.
- **Al publicar una versión**: crea `launcher/News/StepLauncher-X.Y.Z/` con su `news.json` y su `StepLauncher-X.Y.Z.md` (más `Banner.png` si quieres tarjeta), suma la versión a `launcher/News/index.json` y ejecuta `node launcher/News/Templates/Verify-News.js` (comprueba campos, anclas, tablas y que no quede HTML suelto).
- **Plantillas**: `launcher/News/Templates/StepLauncher-X.Y.Z.md`, `launcher/News/Templates/news.json` y `launcher/News/Templates/index.json`.
- **Idioma**: todo el contenido en español; solo los nombres de archivo y carpetas en inglés.

### Cómo documentar un cambio nuevo (paso a paso)

1. **Elige la versión en curso** (la de `build/config.yml` → `info.version`) y abre su
   Markdown: `launcher/News/StepLauncher-X.Y.Z/StepLauncher-X.Y.Z.md`.
2. **Busca el grupo temático** (`##`) que corresponde al cambio. Si no existe,
   créalo donde toque por orden de interés para el usuario.
3. **Añade el cambio** como `### N. Título del cambio` con los apartados de
   `####`: *Qué cambió*, *Por qué*, *API afectada*, *Comportamiento anterior/nuevo*
   y *Cómo verificar*. Si el grupo ya tiene numeración, **sigue con el siguiente
   número**; no renumeres lo que ya está escrito.
4. **Si es una corrección**, va en el grupo `## Correcciones` como
   `### Corrección N. Síntoma` con *El bug en cuestión*, *Qué afectaba y qué
   hacía* y *Solución final*.
5. **No toques `news.json` ni `index.json`** salvo que cambie el título, la
   fecha, el tipo o el resumen de la versión: eso se hace al publicar.
6. **Al terminar, verifica**: `node launcher/News/Templates/Verify-News.js` desde
   `launcher/`. Si falla, corrige lo que diga (tablas, anclas rotas, campos
   obligatorios) antes de dar la tarea por terminada.

### Cómo publicar una versión nueva (paso a paso)

1. `launcher/News/StepLauncher-X.Y.Z/` ← copia de `Templates/StepLauncher-X.Y.Z.md`
   renombrado a `StepLauncher-X.Y.Z.md`, y de `Templates/news.json` a `news.json`.
2. Rellena el `news.json`: `title`, `body` (máx. 512 caracteres), `type`
   (`major` | `changes` | `improvements` | `bugfix` | `internal`), `date`
   (`AAAA-MM-DD`), `changelog` (`News/StepLauncher-X.Y.Z/StepLauncher-X.Y.Z.md`)
   y `banner` (`./Banner.png`, opcional).
3. Añade el `Banner.png` (1600×900) si quieres que la versión salga como tarjeta.
4. Suma la versión a `launcher/News/index.json` (**la más nueva primero**) con
   `version`, `path`, `title`, `date`, `type`, `changelog` y `banner`; actualiza
   `latest` con la versión nueva. Copia `Templates/index.json` para ver el formato.
5. `node launcher/News/Templates/Verify-News.js` desde `launcher/`: debe decir
   "Noticias verificadas: todo correcto".
6. Comprueba en la app: el modo desarrollo (`bun run dev` en
   `launcher/frontend/`) pinta la etiqueta **dev · News local** y las notas salen
   del Markdown local.

---

## Principios y Reglas Críticas

- **Concurrencia**: Prohibido bloquear el hilo principal o los bindings de Wails. No mantengas locks de `sync.RWMutex` en operaciones I/O o llamadas a callbacks. Evita a toda costa self-deadlocks.
- **Componentes Vue en tres archivos separados (obligatorio)**: Todo archivo `.vue` de la interfaz existe siempre como trío modular y organizado, sin excepciones. El `.vue` solo declara `<template>` más un `<script setup>` mínimo de cableado (imports de su `.ts` y llamada a su composable, sin lógica de negocio) y un `<style>` que solo referencia su `.scss`; el `.ts` contiene toda la lógica (Composition API, estado, datos, helpers); el `.scss` contiene todos los estilos del componente. Prohibida lógica de negocio dentro del `.vue` y prohibidas reglas CSS dentro del `.vue`. Patrón obligatorio por componente `Nombre`:
  - `Dominio/Components/Nombre/Nombre.vue` → plantilla + `<script setup>` que solo importa `useNombre` de `./Nombre.ts` y expone sus retornos + `<style src="./Styles/Nombre.scss" scoped lang="scss">` sin reglas.
  - `Dominio/Components/Nombre/Nombre.ts` → exporta `useNombre(...)` con la lógica en inglés, comentarios y textos en español.
  - `Dominio/Components/Nombre/Styles/Nombre.scss` → SCSS con `@use`, variables `var(--color-*)` y tokens `var(--ui-*)`, sin CSS plano ni estilos inline complejos.
  - La vista raíz del dominio sigue el mismo patrón: `Dominio/Nombre.vue` + `Dominio/Nombre.ts` (`useNombre`) + `Dominio/Styles/Nombre.scss`, más `Dominio/Types.ts` (tipos del dominio) y `Dominio/Index.ts` (barrel que reexporta vista, tipos y componentes).
  - Ejemplo válido: `MainMenu/MainMenu.vue` + `MainMenu/MainMenu.ts` (`useMainMenu`) + `MainMenu/Styles/MainMenu.scss` componiendo `MainMenu/Components/MainSidebar/MainSidebar.vue` (+ su `useMainSidebar` + `Styles/MainSidebar.scss`) y `MainMenu/Components/MainDock/MainDock.vue` (+ su `useMainDock` + `Styles/MainDock.scss`).
- **Estilos de UI**: Los componentes de Vue no deben contener estilos inline complejos. Las hojas SCSS residen en `Styles/` de su dominio o de su carpeta de componente (o `Common/Styles/Components/` por tipo si son compartidas, `Common/Styles/base/` si son globales) e importarse con `@use`. Respeta el sistema de variables de personalización en `var(--color-*)` y los tokens en `var(--ui-*)`. SCSS obligatorio: nada de CSS plano suelto ni `<style>` dentro del `.vue`.
- **Imports Alias**: Usa siempre alias `@wailsjs/...` y `@/...` en lugar de rutas relativas largas en el frontend.
- **StepRuntime (Android)**: el motor de ejecución en C solo se aplica en Android. En escritorio no se activa bajo ninguna circunstancia y el launcher sigue lanzando Java directamente. El puente vive en `internal/Game/Process/StepRuntime.go` y `internal/App/Services/stepruntime.go`; no extenderlo a desktop.
- **Parches Java de Android**: los cambios sobre el proyecto Android generado (`MainActivity.java`, `WailsBridge.java`, `WailsJSBridge.java`, `org/lwjgl/glfw/CallbackBridge.java`) están copiados en `AndroidPatches/`, porque `wails3 task android:package` regenera `build/android/` y los borra. Después de regenerar, reaplícalos con `cp -r AndroidPatches/app/src/main/java/. build/android/app/src/main/java/` (su `LEEME.md` lo explica). El manifiesto también necesita `android:allowNativeHeapPointerTagging="false"` para que el JRE de Pojav no muera en `free()` en Android 16; si se regenera, vuelve a añadirlo (ver `AndroidPatches/LEEME.md`).
- **Git y Destrucción**: No ejecutes comandos destructivos de git (`reset`, `clean`, `checkout .`) para limpiar errores. Tampoco borres archivos sin permiso explícito del usuario. Las carpetas de `build/<plataforma>/` existentes (`windows`, `darwin`, `linux`, `android`) son requeridas por los includes del `Taskfile.yml` raíz: no se eliminan. El proyecto es **desktop-only (Windows/macOS/Linux)**: el soporte iOS se eliminó en 2.5.0 por decisión del owner, así que `build/ios/` NO existe y su include NO está en el `Taskfile.yml` — no hay que restaurarlo ni añadirlo (ver el changelog de la 2.6.0 en `launcher/News/`).
- **Nombres de archivo**: Todo archivo nuevo de código fuente (`.vue`, `.ts`, hojas `.scss` de componentes) empieza con **mayúscula** en `PascalCase` (ej. `UiButton.vue`, `UiButton.scss`, `Index.ts`). Excepciones: configuraciones y entradas ya existentes en minúscula (`vite.config.ts`, `env.d.ts`, `tsconfig*.json`, parciales SCSS históricos con `_` como `_buttons.scss`…).
- **Idioma del código**: Los identificadores (archivos, funciones, métodos, variables, props, eventos, tipos) van en **inglés**; los comentarios de código y todo texto visible al usuario van en **español**.
- **Comentarios y Mensajes**: Toda la comunicación y comentarios de código deben redactarse en **español**.

## Sistema de Diseño (librería Ui, manda sobre las secciones)

- **La librería es `Common/Components/Ui/` + `Common/Styles/base/_tokens.scss` + `_motion.scss`**: todo valor visual compartido (radios, superficies, sombras, tiempos, curvas, foco) vive en los tokens. Si se toca un token, toda la app lo hereda.
- **Las secciones usan los componentes tal cual**: eligen variante/tamaño por props. **Prohibido** agregarles estilos desde fuera (nada de clases extra que pisen su diseño, nada de `style=` para retocarlos).
- **Prohibidos los gradientes**: superficies planas (`color-mix` con los colores de personalización). El único "gradiente" permitido es el relleno de progreso de los sliders (dos tonos planos, no estética).
- **Plano minimalista**: superficies mates y sobrias, sin blur (`backdrop-filter`) ni brillos/glows de colores en la interfaz. Sombras neutras sutiles sí valen; focos de accesibilidad sí valen.
- **Todo entra y sale animado**: transiciones globales `UiFade`, `UiPop`, `UiSlideUp`, `UiSlideDown`, `UiSlideRight` y montaje escalonado `UiMount` (`--ui-stagger`). Curva y tiempos siempre de los tokens; nada elástico exagerado.
- **Las entradas corren con la app visible**: nunca animar al montar detrás del splash u overlays (usar una clase de estado como `menuEntered` cuando el bootstrap termina).
- **Foco visible siempre**: anillo `var(--ui-focus-ring)` en todo interactivo; se respeta el interruptor global `[data-anim="off"]` (mata transiciones y animaciones).
- **Nada de controles nativos sin estilo**: `select`, `checkbox` y similares siempre son componentes Ui propios (el `select` nativo está vetado en la UI).

## Librería Ui, Motion y Escape (obligatorio reutilizar, anti-espagueti)

- **Todo lo reutilizable vive en `Common/Components/Ui/`** (trío `.vue` + `.ts` + `Styles/*.scss` + barrel `Index.ts`): botones, inputs, sliders, selects, switches, orden del menú (`UiMenuOrder`), motion (`UiMotion`)… Si algo se va a usar en dos sitios, va a la librería. **Prohibido** duplicar componentes, copiar estilos entre dominios o generar el mismo código dos veces.
- **Animaciones solo con `UiMotion`**: envolver con `<UiMotion :index="n">` para entradas escalonadas de abajo hacia arriba; el componente observa visibilidad (`IntersectionObserver`) y solo anima al verse. Prohibido animar con clases sueltas o repetir keyframes por componente: los keyframes viven en `Common/Styles/base/_motion.scss`.
- **Variables de animación** (`_tokens.scss`): `--sl-anim-overlay`, `--sl-anim-panel`, `--sl-anim-section`, `--sl-anim-field`, `--sl-anim-toast-in`, `--sl-anim-toast-out` + `--sl-anim-speed` (1 normal, 0 instantáneo) + `--ui-stagger`. Para apagar una animación: poner su variable en `none`. Se respeta `[data-anim="off"]`.
- **Escape global** (`Common/Composables/Escape.ts`): pila de salidas para modales y desplegables; lo de arriba cierra primero. Prohibidos listeners sueltos de Escape por componente.
- **Sin estados activos persistentes en botones**: los botones del menú solo reaccionan al hover; ningún clic deja marca de seleccionado (no son checkboxes).

## Puente nativo, autoguardado y avisos (NativeWails + config única)

- **Puente nativo único (`Common/NativeWails/`)**: todo acceso al código nativo (bindings `@wailsjs/...`, runtime `@wailsio/...`) vive en `Common/NativeWails/` (un módulo por servicio + `Calls.ts` con `tryNative` + `Models.ts` + barrel `Index.ts`). **Prohibido** importar `@wailsjs/...` o `@wailsio/...` fuera de ese dominio: el resto de la app importa desde `@/Common/NativeWails/Index`. Si se necesita un servicio nuevo, se añade su forwarder ahí.
- **Config única en `launcher_config.json`**: es la única fuente durable (vía NativeWails); el bootstrap la carga antes de montar el menú. **Prohibido** `localStorage`/`cookies` para config (solo se lee una vez para migrar lo viejo y se borra). Sin backend valen los defectos.
- **Autoguardado al toque**: cada confirmación escribe sin retardos (prohibidos los temporizadores de guardado diferido). Patrón vista-previa + confirmación: interruptores, selects y archivos guardan al tocar; deslizadores, textos y colores previsualizan en vivo (`applyAppearance`) y guardan al confirmar (`change` del input, cierre del popup).
- **Avisos (`UiNotifications`)**: `notify({ title, message?, type? })` desde cualquier parte; la posición (`top-center`, `bottom-center`, `top-left`) y la duración viven en Apariencia. El host ya monta en `App.vue`; no montar más hosts.