---
name: StepLauncher Desktop UI
description: Interfaz Vue del launcher (componentes, vistas, estilos SCSS, animaciones, librería Ui). Usar cuando se editan archivos .vue/.ts/.scss del launcher, componentes visuales o el diseño.
---

# StepLauncher — UI del launcher (diseño y componentes)

## Cuándo usar

Cualquier edición visual o estructural en `launcher/frontend/src`: componentes,
vistas, hojas SCSS, tokens, animaciones, librería Ui.

## Definition of Done (cierre obligatorio de una tarea de UI)

1. **Alcance**: archivos tocados solo en `launcher/` (`git status --short`).
2. **Trío completo**: todo `.vue` nuevo/modificado tiene su `.ts` (composable) y
   su hoja en `Styles/`; nada de lógica dentro del `<script setup>`.
3. **Tokens verificados**: la hoja no tiene hex/píxeles mágicos para radio,
   sombra, duración o foco; todo sale de `_tokens.scss`/`_motion.scss`.
   Grep de apoyo sobre tus hojas: `(?:radius|shadow|duration)\s*:\s*\d` → cada
   caso debe ser un token o una excepción justificada (posiciones de 1-2px, bordes).
4. **Patrón imitado**: antes de escribir, abriste 1-2 componentes parecidos y
   copiaste su orden SCSS/naming; no reordenaste los archivos existentes.
5. **Verificación**: `bun run type-check` (o `bun run build`) en
   `launcher/frontend`, sin errores nuevos.
6. **Foco y animación**: todo interactivo nuevo tiene el anillo de foco; toda
   entrada/salida usa motion existente con tiempos de token; se respeta
   `[data-anim="off"]`.
7. **Sin tocar tokens para "arreglar" una vista**: si un token no encaja,
   reutiliza el más cercano o propón añadir uno nuevo (avisando); cambiar el
   valor de un token existente impacta toda la app y requiere permiso.
8. **News**: si el cambio es visible para el usuario, entrada en
   `launcher/News/` de la versión en curso.

## Anti-romper (reglas duras de la UI)

- **Tokens sagrados**: `_tokens.scss` y `_motion.scss` declaran valores globales.
  Añadir un token nuevo requiere aviso; modificar uno existente, permiso
  explícito. Un cambio de token es un cambio de identidad, no un ajuste local.
- **Componentes Ui intocables desde fuera**: las vistas los usan por props; es
  prohibido pisar sus estilos desde la sección que los consume (ni clases extra
  que pisen su diseño, ni `style=`).
- **Nada se elimina ni renombra sin orden explícita** (props, barrels
  `Index.ts`, clases usadas por otros dominios).
- **Patrones existentes primero**: antes de crear un componente nuevo, verificar
  que la librería Ui no lo tenga ya; duplicar está prohibido.

## Arquitectura de componentes (trío obligatorio)

Todo archivo `.vue` existe siempre como trio modular:

- `Dominio/Components/Nombre/Nombre.vue` → solo `<template>` + `<script setup>` mínimo
  de cableado (imports de su `.ts` y llamada al composable, sin lógica de
  negocio) + `<style src="./Styles/Nombre.scss" scoped lang="scss">` sin reglas.
- `Dominio/Components/Nombre/Nombre.ts` → exporta `useNombre(...)` con toda la
  lógica (Composition API, estado, datos, helpers). Identificadores en inglés,
  comentarios en español.
- `Dominio/Components/Nombre/Styles/Nombre.scss` → SCSS con `@use`, variables
  `var(--color-*)` y tokens `var(--ui-*)`. Sin CSS plano ni estilos inline.
- La vista raíz del dominio sigue el mismo patrón: `Dominio/Nombre.vue` +
  `Dominio/Nombre.ts` (`useNombre`) + `Dominio/Styles/Nombre.scss`, más
  `Dominio/Types.ts` y `Dominio/Index.ts` (barrel que reexporta vista, tipos y
  componentes).
- Los diálogos pequeños se abren a través del sistema global de overlays
  (`Common/Overlays/`), nunca importados dentro de otros overlays.

## Sistema de diseño / librería Ui (manda sobre las secciones)

- Librería: `Common/Components/Ui/` + `Common/Styles/base/_tokens.scss` +
  `_motion.scss`. Todo valor visual compartido (radios, superficies, sombras,
  tiempos, curvas, foco) vive en los tokens. Tocar un token impacta toda la app.
- Las secciones usan los componentes tal cual, eligiendo variante/tamaño por
  props. **Prohibido** agregarles estilos desde fuera (ni clases extra que pisen
  su diseño, ni `style=` para retocarlos).
- **Prohibidos los gradientes**: superficies planas (`color-mix` con los colores de
  personalización). El único "gradiente" permitido es el relleno de progreso de
  los sliders (dos tonos planos, no estética).
- **Plano minimalista**: superficies mates y sobrias, sin blur (`backdrop-filter`)
  ni brillos/glows de colores. Sombras neutras sutiles sí valen; focos de
  accesibilidad sí valen.
- **Todo entra y sale animado**: transiciones globales `UiFade`, `UiPop`,
  `UiSlideUp`, `UiSlideDown`, `UiSlideRight` y montaje escalonado `UiMount`
  (`--ui-stagger`). Curva y tiempos siempre de los tokens; nada elástico
  exagerado.
- **Las entradas corren con la app visible**: nunca animar al montar detrás del
  splash u overlays (usar una clase de estado como `menuEntered` cuando el
  bootstrap termina).
- **Foco visible siempre**: anillo `var(--ui-focus-ring)` en todo interactivo; se
  respeta el interruptor global `[data-anim="off"]` que mata transiciones y
  animaciones.
- **Nada de controles nativos sin estilo**: `select`, `checkbox` y similares
  siempre son componentes Ui propios (el `select` nativo está vetado en la UI).

## Motion reutilizable

- `UiMotion` (`<UiMotion :index="n">`) para entradas escalonadas de abajo hacia
  arriba; observa visibilidad (`IntersectionObserver`) y solo anima al verse.
  Prohibido animar con clases sueltas o repetir keyframes por componente (viven en
  `Common/Styles/base/_motion.scss`).
- Variables de animación (`_tokens.scss`): `--sl-anim-overlay`, `--sl-anim-panel`,
  `--sl-anim-section`, `--sl-anim-field`, `--sl-anim-toast-in`, `--sl-anim-toast-out`
  + `--sl-anim-speed` (1 normal, 0 instantáneo) + `--ui-stagger`. Para apagar una
  animación pon su variable en `none`. Se respeta `[data-anim="off"]`.
- **Escape global** (`Common/Composables/Escape.ts`): pila de salidas para modales y
  desplegables; lo de arriba cierra primero. Prohibidos listeners sueltos de
  Escape por componente.

## Tokens disponibles (chuleta real de `_tokens.scss`/`_motion.scss`)

- **Color**: `--color-background`, `--color-surface`, `--color-surface-2`,
  `--color-surface-3`, `--color-border`, `--color-border-strong`, `--color-text`,
  `--color-text-muted`, `--color-text-faint`, `--color-primary`,
  `--color-primary-contrast`, `--color-primary-soft`, `--color-danger`,
  `--color-warning`, `--color-info`.
- **Radios**: `--ui-radius-sm` (8px) / `-md` (10) / `-lg` (14) / `-xl` (18) /
  `-pill`; borde `--sl-border-width`.
- **Sombras**: `--ui-shadow-sm` / `-md` / `-lg` (neutras, sutiles; nada de glows
  de color).
- **Foco**: `--ui-focus-ring` (obligatorio en todo interactivo).
- **Tiempos**: `--ui-duration-fast` (140ms) / `-normal` (220ms), curva
  `--ui-ease`, escalonado `--ui-stagger` (40ms), velocidad global
  `--sl-anim-speed`. Duraciones/curvas personalizadas por componente:
  prohibidas.

## Librería Ui (reutilización anti-espagueti)

Todo lo reutilizable vive en `Common/Components/Ui/` (trío `.vue` + `.ts` +
`Styles/*.scss` + barrel `Index.ts`): botones, inputs, sliders, selects, switches,
orden del menú (`UiMenuOrder`), motion (`UiMotion`)…

Si algo se va a usar en dos sitios, va a la librería. **Prohibido** duplicar
componentes, copiar estilos entre dominios o generar el mismo código dos veces.

## NativeWails y config (resumen)

- Puente nativo único en `Common/NativeWails/`: cualquier acceso a `@wailsjs/...`
  o `@wailsio/...`. El resto de la app importa desde `@/Common/NativeWails/Index`.
  Prohibido importar `@wailsjs/...`/`@wailsio/...` fuera de ese dominio.
- Config única en `launcher_config.json` (única fuente durable). Prohibido
  `localStorage`/cookies para config.
- Autoguardado al toque: cada confirmación escribe sin retardos (prohibidos
  temporizadores de guardado diferido). Vista-previa + confirmación: interruptores,
  selects y archivos guardan al tocar; deslizadores, textos y colores
  previsualizan en vivo (`applyAppearance`) y guardan al confirmar (`change` del
  input, cierre del popup).

## Avisos

`notify({ title, message?, type? })` desde cualquier parte; posición
(`top-center`, `bottom-center`, `top-left`) y duración en Apariencia. El host ya
monta en `App.vue`; no montar más hosts.

## Nombres, imports y mayormente

- Archivos nuevos de código (`.vue`, `.ts`, hojas `.scss` de componentes) en
  `PascalCase`. Excepciones configs/entradas existentes.
- Identificadores en inglés, comentarios y textos visibles en español.
- SCSS obligatorio; sin CSS plano ni estilos inline complejos.
- Imports alias `@/...` y `@wailsjs/...`, nunca rutas relativas largas.
- Variables `var(--color-*)` y tokens `var(--ui-*)`.
- Nada de estados activos persistentes en botones: reaccionan solo al hover.