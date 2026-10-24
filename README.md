<div align="center">

<a href="https://steplauncher.pages.dev">
  <img src="branding/banner-002.png" alt="StepLauncher — Banner oficial | Powered by NovaCore Engine" width="100%">
</a>

<img src="branding/appicon-neon.png" alt="StepLauncher" width="110">

# StepLauncher

**Monorepo oficial de StepLauncher — launcher no premium para Minecraft: Java Edition, creado por NovaStepStudio**

Impulsado por **Wails v3** + **Go** + **Vue 3** &nbsp;·&nbsp; <img src="launcher/frontend/web/assets/logo-wails.png" alt="Wails" width="64" align="center">

> 🌐 **Visita nuestra página principal:** [**steplauncher.pages.dev**](https://steplauncher.pages.dev) — descubre el proyecto, la documentación y descarga la última beta. &nbsp;·&nbsp; Powered by **NovaCore Engine**

[![Versión](https://img.shields.io/badge/Versión-2.5.0-31b3ff?style=for-the-badge&logo=github&logoColor=white)](https://github.com/NovaStepStudio/StepLauncher/releases)
[![Descargas](https://img.shields.io/github/downloads/NovaStepStudio/StepLauncher/total?style=for-the-badge&label=Descargas)](https://github.com/NovaStepStudio/StepLauncher/releases)
[![Estrellas](https://img.shields.io/github/stars/NovaStepStudio/StepLauncher?style=for-the-badge&label=Estrellas)](https://github.com/NovaStepStudio/StepLauncher/stargazers)
[![Último commit](https://img.shields.io/github/last-commit/NovaStepStudio/StepLauncher?style=for-the-badge&label=Último%20commit)](https://github.com/NovaStepStudio/StepLauncher/commits/main)
[![Licencia](https://img.shields.io/badge/Licencia-GPL--3.0-a42e2e?style=for-the-badge&label=Licencia)](https://github.com/NovaStepStudio/StepLauncher/blob/main/LICENSE.md)

[![Go](https://img.shields.io/badge/Go-1.26.4-00ADD8?style=for-the-badge&logo=go&logoColor=white)](https://go.dev)
[![Wails](https://img.shields.io/badge/Wails-v3.0.0--beta.9-DF4C6E?style=for-the-badge&logo=wails&logoColor=white)](https://wails.io)
[![Vue](https://img.shields.io/badge/Vue-3.5-4FC08D?style=for-the-badge&logo=vuedotjs&logoColor=white)](https://vuejs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vitejs.dev)
[![bun](https://img.shields.io/badge/bun-f9f1e1?style=for-the-badge&logo=bun&logoColor=black)](https://bun.sh)
[![Sistemas](https://img.shields.io/badge/Windows%20%7C%20Linux%20%7C%20macOS-181717?style=for-the-badge&logo=github&logoColor=white)](https://github.com/NovaStepStudio/StepLauncher/releases)

</div>

---

## 📖 Sobre este repositorio

**StepLauncher ya es un monorepo**: contiene varios subproyectos independientes que se desarrollan, verifican y despliegan **por separado**. Un cambio en la web **no** tiene que modificar el launcher, y un cambio en el launcher **no** tiene que tocar la web.

| Subproyecto | Qué es | Documentación propia |
|---|---|---|
| [`launcher/`](launcher/) | App de escritorio (Wails v3 + Go + Vue 3): descargas, lanzamiento, modloaders, instancias, cuentas, música, personalización | [`launcher/README.md`](launcher/README.md) · [`launcher/AGENTS.md`](launcher/AGENTS.md) |
| [`website/`](website/) | Web pública e informativa (Vue 3 + TS + Vite, despliegue en Cloudflare Pages): presentación, descargas, changelog y comunidad | [`website/AGENTS.md`](website/AGENTS.md) |
| [`api/`](api/) | Backend/API (Cloudflare Workers + Hono + Supabase): cuentas del jugador, versionado `/vN`, docs y SQL versionados | [`api/README.md`](api/README.md) · [`api/AGENTS.md`](api/AGENTS.md) |
| [`yggdrasil/`](yggdrasil/) | Servidor Yggdrasil propio (Cloudflare Workers + Hono + Supabase): la cuenta de StepLauncher en servidores Minecraft Java `online-mode` vía authlib-injector | [`yggdrasil/README.md`](yggdrasil/README.md) · [`yggdrasil/AGENTS.md`](yggdrasil/AGENTS.md) |
| [`.github/`](.github/) | CI, releases, plantillas de issues/PR y configuración del repositorio | — |


<div align="center">

![Menú principal](launcher/resources/MainMenu.png)

*Menú principal de StepLauncher (app de escritorio)*

</div>

## 🌐 Página principal

> La web oficial vive en **[steplauncher.pages.dev](https://steplauncher.pages.dev)** y su código vive en [`website/`](website/). Allí encontrarás la presentación del launcher, características destacadas, descargas, changelog y comunidad, además de enlaces a GitHub y descarga.

<a href="https://steplauncher.pages.dev">
  <img src="branding/banner-003-rectangle.png" alt="StepLauncher — El launcher más orgánico y versátil para Minecraft Java | Powered by NovaCore Engine" width="100%">
</a>

## ✨ Qué hace cada parte (resumen)

### 🖥️ `launcher/` — app de escritorio
- Descarga concurrente de versiones con SHA1, pausa y reanudación.
- Lanzamiento con detección de Java, modloaders (Fabric, Quilt, Forge, NeoForge…), instancias y cuentas offline/premium.
- Biblioteca de música local, personalización (fondos, fuentes, colores, zoom) y Discord Rich Presence.
- Beta actual: **2.5.0-beta** — historial en [`launcher/Changelogs/`](launcher/Changelogs/).

### 🌍 `website/` — web pública
- Landing, descargas, changelog público, branding, privacidad y términos.
- Vue 3 + Vite + Vue Router, desplegada como sitio estático en Cloudflare Pages (`bun run deploy`).

### 🧩 `api/` — backend
- API a medida (Cloudflare Workers + Hono, datos y Auth en Supabase) centrada en la cuenta del jugador.
- Versionado `/v1`, `/v2`… sin romper versiones anteriores; respuestas con sobre único `ok()` / `fail()`.
- Documentación obligatoria en `docs/` y SQL versionado en `db/v1/` (`install.sql` + `verify.sql`).
- Detalle completo en [`api/README.md`](api/README.md) y reglas IA en [`api/AGENTS.md`](api/AGENTS.md).

### 🎮 `yggdrasil/` — servidor Yggdrasil
- Servidor de sesión "Mojang propio" para Minecraft Java: la cuenta de StepLauncher entra a servidores `online-mode` con authlib-injector.
- Autenticación (`authserver`), sesiones de juego (`sessionserver`), perfiles y texturas (skins/capas) firmadas con RSA propia.
- Reutiliza la base de usuarios de `api/` (Supabase Auth + `profiles`) sin tocarla; tokens Yggdrasil propios, aquí no se registran cuentas.
- Detalle completo en [`yggdrasil/README.md`](yggdrasil/README.md) y reglas IA en [`yggdrasil/AGENTS.md`](yggdrasil/AGENTS.md).

## 🎨 Branding

El banner y los iconos oficiales los diseñó **♦ シ 𝑅𝑒𝑒𝑑𝑢𝑟𝑜𝑠** — [portafolio](https://www.behance.net/gallery/242802323/Experience-My-Portfolio-D) · [perfil de Behance](https://www.behance.net/reedurosxd).

Los archivos viven en [`branding/`](branding/) y se pueden ver y descargar en la web: [steplauncher.pages.dev/branding](https://steplauncher.pages.dev/branding).

## 📁 Estructura del monorepo

```
StepLauncher/
├── launcher/            # ← app de escritorio (su propio go.mod, frontend, build, Changelogs)
│   ├── main.go / go.mod / Taskfile.yml
│   ├── internal/        # backend Go (Config, Core, Services, Music, Updater…)
│   ├── frontend/        # frontend Vue del launcher (web/src por dominios + bindings)
│   ├── resources/       # banners y capturas del launcher
│   ├── build/           # config Wails por plataforma (windows, darwin, linux, android)
│   ├── bin/             # binarios generados
│   ├── Changelogs/      # memoria histórica SOLO del launcher
│   ├── AGENTS.md        # reglas IA del launcher
│   └── README.md        # detalle completo del launcher
├── website/             # ← web pública (su propio package.json, vite, wrangler)
│   ├── web/src/         # Home, Download, Changelog, About, Common…
│   ├── vite.config.ts / wrangler.jsonc
│   ├── dist/            # build generado (no se edita a mano)
│   └── AGENTS.md        # reglas IA de la web
├── api/                 # ← backend (su propio package.json, wrangler, docs, db)
│   ├── src/             # index, env, lib, middleware, routes/v1, schemas/v1, types
│   ├── docs/            # arquitectura, oauth, cuentas, api/v1
│   ├── db/v1/           # SQL versionado + install.sql + verify.sql
│   ├── scripts/         # build-db-bundle.ts
│   ├── wrangler.jsonc / package.json / tsconfig.json
│   ├── AGENTS.md        # reglas IA de la api
│   └── README.md        # detalle completo de la api
├── yggdrasil/           # ← servidor Yggdrasil (su propio package.json, wrangler, db, docs)
│   ├── src/             # index, env, lib (crypto, ygg, textures, store), middleware, routes, schemas, types
│   ├── docs/            # base-yggdrasil, integración, uso-launcher, servidores, contrato, decisiones
│   ├── db/              # SQL propio (ygg_tokens, ygg_joins, ygg_textures)
│   ├── scripts/         # generar-claves.js (par RSA para firmar texturas)
│   ├── wrangler.jsonc / package.json / tsconfig.json
│   ├── AGENTS.md        # reglas IA de yggdrasil
│   └── README.md        # detalle completo de yggdrasil
├── .github/             # workflows, plantillas, releases
├── branding/            # banner e iconos oficiales (ver 🎨 Branding)
├── AGENTS.md            # ← este archivo: enrutador del monorepo para IAs
├── README.md            # ← estás aquí: índice del monorepo
├── LICENSE.md / CODE_OF_CONDUCT.md / .gitignore
```

> No hay `go.mod` ni `package.json` en la raíz: **cada subproyecto compila dentro de su propia carpeta**.

## 🚀 Desarrollo (por subproyecto, aislado)

**Launcher (app de escritorio):**
```powershell
cd launcher
go build ./...                    # verificación backend
cd frontend; bun install; cd ..
cd frontend; bun run build; cd .. # type-check + build frontend (bun obligatorio, prohibido npm)
wails3 dev                        # modo desarrollo
wails3 build                      # binario en bin/
```

**Website (página pública):**
```powershell
cd website
bun install                       # bun obligatorio, prohibido npm
bun run build                     # type-check + build Vite (verificación obligatoria)
bun run dev                       # desarrollo local
bun run deploy                    # build + despliegue a Cloudflare Pages
```

**API (backend):**
```powershell
cd api
bun install                       # bun obligatorio, prohibido npm
copy .dev.vars.example .dev.vars  # rellenar variables locales (nunca commitear secretos)
bun run dev                       # wrangler dev (probar / y /v1/health)
bun run typecheck                 # tsc --noEmit (verificación obligatoria antes de cada PR)
```

**Yggdrasil (servidor de sesión):**
```powershell
cd yggdrasil
bun install                       # bun obligatorio, prohibido npm
copy .dev.vars.example .dev.vars  # rellenar variables locales (nunca commitear secretos)
bun run gen:claves                # par RSA para firmar texturas (en .keys/, gitignored)
bun run dev                       # wrangler dev (probar / y /authserver/authenticate)
bun run typecheck                 # tsc --noEmit (verificación obligatoria antes de cada PR)
```

---

<div align="center">

**NovaStepStudio** — Santiago Stepnicka

[🌐 Página principal](https://steplauncher.pages.dev) · [GitHub](https://github.com/NovaStepStudio) · [Repositorio](https://github.com/NovaStepStudio/StepLauncher) · [Wails](https://wails.io)

<sub>© 2026 NovaStepStudio — Powered by NovaCore Engine · No afiliado a Mojang Studios ni a Microsoft.</sub>

</div>
