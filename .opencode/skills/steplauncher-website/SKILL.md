---
name: StepLauncher Website
description: Web pública steplauncher.pages.dev (Vue 3 + Vite, Cloudflare Pages). Usar cuando se toca website/, landing, descargas, changelog web, About, privacidad/términos o estilos.
---

# StepLauncher — Website público (`website/`)

## Cuándo usar

Cualquier cambio dentro de `website/`: interfaz, estilos, páginas, router,
assets públicos, configuración de build/deploy.

## Área de trabajo (obligatorio)

- El área de trabajo es `website/`. Se **modifica solo** aquí: leer fuera para
  contexto está permitido (regla del monorepo "leer fuera ≠ modificar fuera"),
  pero cualquier creación/edición/borrado fuera de `website/` está prohibido sin
  permiso explícito del usuario.
- No borrar archivos sin permiso explícito del usuario.
- `dist/` es generado; no se edita a mano. `.wrangler/` tampoco.

## Definition of Done (checklist de cierre)

1. **Alcance**: archivos tocados solo en `website/` (`git status --short`).
2. **Diff mínimo**: sin reformateos ni renombres de clases/Componentes existentes.
3. **Verificación**: `bun run build` en `website/` en verde (type-check + Vite),
   sin errores nuevos.
4. **Responsive**: lo nuevo/modificado probado razonablemente en móvil y tablet
   (sin scroll horizontal, nada roto en pantallas angostas). Breakpoints
   existentes, no se inventan otros.
5. **Coherencia visual**: variables `--color-*` de la web y patrón SCSS de los
   vecinos; sin CSS plano, sin inline complejo, sin estética importada del
   launcher ni gradientes/blur que rompan la identidad existente de la web.
6. **Sin exponer internals**: ningún endpoint interno, token ni URL de API
   visible en UI, logs o mensajes.

## Anti-romper (reglas duras de la web)

- **Clases y estructura existentes**: no renombrar clases CSS usadas por varias
  páginas ni mover hojas SCSS de sitio. Extender, no reorganizar.
- **Contratos congelados**: rutas del router (`Router.ts`) y contenido que lee de
  fuentes dinámicas (news.json de News, releases, branding) no se cambian "de
  paso".
- **Librería de skins 3D**: el render del jugador ya existe; no reinventarlo
  aunque "mejore" el resultado sin permiso.
- **Bug fuera de alcance**: repórtalo y pide permiso.

## Tecnología

- Vue 3 + TS + Vite en `web/src`.
- Gestor **siempre Bun** (`bun install`, `bun run build`, `bun run dev`,
  `bun run deploy`). Prohibido npm.
- Despliegue en Cloudflare Pages con `bun run deploy` (build + despliegue).
- Verificación obligatoria: `bun run build` en `website/` (type-check + build de Vite).

## Estilo y SCSS

- La web debe mantener el estilo visual existente: reutilizar variables
  (`var(--color-*)`), componentes de `Common/` y patrones existentes. No inventar
  estilos ajenos a la identidad de la web.
- Toda la interfaz en SASS/SCSS (`<style scoped lang="scss">`). Prohibido CSS plano
  suelto y estilos inline complejos.
- Coherencia obligatoria: una sola forma de escribir SCSS en el proyecto.
  Antes de crear o tocar una hoja, revisar cómo están escritas las existentes y
  seguir el mismo patrón (anidado, nombres de clases, uso de variables, orden de
  propiedades).
- El SCSS vive junto a su dominio/componente y se importa con `@use`.
- Imports TS con alias `@/...`, nunca rutas relativas largas.

## Secrets y tokens

- Todo secret o token en `.env` (desarrollo/localhost) y en `wrangler.jsonc`
  (producción), usando la **misma variable** en ambos entornos.
- El código debe funcionar en localhost y en producción leyendo esas variables
  (con fallback local solo si no expone nada sensible).
- Nunca hardcodear secrets, tokens ni sitekeys en el código.

## Código limpio (no exponer internals)

- No exponer al usuario endpoints internos (`GET /me/@user`), tokens, URLs de API ni
  detalles de sesión en UI, logs ni mensajes de error.
- Los errores visibles deben ser mensajes genéricos en español; el detalle técnico
  queda en consola solo en desarrollo.

## Render 3D de Minecraft

- Skins, capas y demás elementos se renderizan en **3D** usando una librería ya
  existente del ecosistema NPM.
- No reinventar un renderer propio ni usar imágenes planas 2D como sustituto.

## Responsive (siempre que se pueda)

- Todo lo nuevo o modificado debe funcionar en móvil y tablet, no solo en
  escritorio: layouts fluidos, sin scroll horizontal, textos e imágenes que no se
  rompan en pantallas angostas.
- Usar los breakpoints existentes (revisarlos antes de inventar otros) y mantener
  el mismo criterio en cada componente.
- Pensar en táctil: botones y enlaces con tamaño suficiente, menús usables sin
  hover.
- Si algo realmente no puede ser responsive, avisar y justificarlo antes de
  entregarlo solo para escritorio.

## Comandos de verificación

```powershell
cd website
bun install                       # bun obligatorio
bun run build                     # type-check + build Vite (obligatorio)
bun run dev                       # desarrollo local
bun run deploy                    # build + despliegue a Cloudflare Pages
```

## Trampas comunes

- Usar npm en vez de Bun.
- Editar `dist/` a mano.
- Crear CSS plano o estilos inline.
- Hardcodear secrets.
- Tocar el launcher, la API o la raíz "de paso".