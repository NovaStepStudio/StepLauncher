<div align="center">

<a href="https://steplauncher.pages.dev">
  <img src="branding/banner-002.png" alt="StepLauncher — Banner oficial | Powered by NovaCore Engine" width="100%">
</a>

<img src="branding/appicon-neon.png" alt="StepLauncher" width="110">

# StepLauncher

**Monorepo oficial de StepLauncher 2.7.0 — launcher no premium para Minecraft: Java Edition**

**Multiplataforma, una sola interfaz:** la misma experiencia y la misma comodidad en **PC** (Windows, Linux y macOS) y en **celular** (Android 15+), con **personalización** compartida: fondos, fuentes, colores y zoom.

Impulsado por **Wails 3.1.0** + **Go** + **Vue 3** &nbsp;·&nbsp; <img src="launcher/frontend/assets/logo-wails.webp" alt="Wails" width="64" align="center">

> 🌐 **Visita nuestra página principal:** [**steplauncher.pages.dev**](https://steplauncher.pages.dev) — descubre el proyecto, la documentación y descarga la última beta. &nbsp;·&nbsp; Powered by **NovaCore Engine**

[![StepLauncher PC 2.7.0](https://img.shields.io/badge/PC-2.7.0-31b3ff?style=for-the-badge)](https://github.com/NovaStepStudio/StepLauncher/releases)
[![StepLauncher Android 2.7.0](https://img.shields.io/badge/Android-2.7.0-3DDC84?style=for-the-badge&logo=android&logoColor=white)](https://github.com/NovaStepStudio/StepLauncher/releases)
[![Descargas](https://img.shields.io/github/downloads/NovaStepStudio/StepLauncher/total?style=for-the-badge&label=Descargas)](https://github.com/NovaStepStudio/StepLauncher/releases)
[![Estrellas](https://img.shields.io/github/stars/NovaStepStudio/StepLauncher?style=for-the-badge&label=Estrellas)](https://github.com/NovaStepStudio/StepLauncher/stargazers)
[![Último commit](https://img.shields.io/github/last-commit/NovaStepStudio/StepLauncher?style=for-the-badge&label=Último%20commit)](https://github.com/NovaStepStudio/StepLauncher/commits/main)
[![Licencia](https://img.shields.io/badge/Licencia-GPL--3.0-a42e2e?style=for-the-badge&label=Licencia)](https://github.com/NovaStepStudio/StepLauncher/blob/main/LICENSE.md)

[![Go](https://img.shields.io/badge/Go-1.26.4-00ADD8?style=for-the-badge&logo=go&logoColor=white)](https://go.dev)
[![Wails 3.1.0](https://img.shields.io/badge/Wails-3.1.0-DF4C6E?style=for-the-badge&logo=wails&logoColor=white)](https://wails.io)
[![Vue](https://img.shields.io/badge/Vue-3.5-4FC08D?style=for-the-badge&logo=vuedotjs&logoColor=white)](https://vuejs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vitejs.dev)
[![bun](https://img.shields.io/badge/bun-f9f1e1?style=for-the-badge&logo=bun&logoColor=black)](https://bun.sh)
[![Plataformas](https://img.shields.io/badge/Windows%20%7C%20Linux%20%7C%20macOS%20%7C%20Android-181717?style=for-the-badge&logo=github&logoColor=white)](https://github.com/NovaStepStudio/StepLauncher/releases)

</div>

---

## 📖 Sobre este repositorio

**StepLauncher ya es un monorepo**: contiene varios subproyectos independientes que se desarrollan, verifican y despliegan **por separado**. Un cambio en la web **no** tiene que modificar el launcher, y un cambio en el launcher **no** tiene que tocar la web.

| Subproyecto | Qué es | Documentación propia |
|---|---|---|
| [`launcher/`](launcher/) | App nativa (Wails 3.1.0 + Go + Vue 3) para escritorio y Android en desarrollo: descargas, lanzamiento, modloaders, instancias, cuentas, música y personalización | [`launcher/README.md`](launcher/README.md) · [`launcher/AGENTS.md`](launcher/AGENTS.md) |
| [`website/`](website/) | Web pública e informativa (Vue 3 + TS + Vite, despliegue en Cloudflare Pages): presentación, descargas, changelog y comunidad | [`website/AGENTS.md`](website/AGENTS.md) |
| [`api/`](api/) | Backend/API (Cloudflare Workers + Hono + Supabase): cuentas del jugador, versionado `/vN`, docs y SQL versionados | [`api/README.md`](api/README.md) · [`api/AGENTS.md`](api/AGENTS.md) |
| [`yggdrasil/`](yggdrasil/) | Servidor Yggdrasil propio (Cloudflare Workers + Hono + Supabase): la cuenta de StepLauncher en servidores Minecraft Java `online-mode` vía authlib-injector | [`yggdrasil/README.md`](yggdrasil/README.md) · [`yggdrasil/AGENTS.md`](yggdrasil/AGENTS.md) |
| [`.github/`](.github/) | CI, releases, plantillas de issues/PR y configuración del repositorio | — |


<div align="center">

![StepLauncher 2.7 en escritorio](website/web/assets/capturesPreview/MainMenu/Desktop-Home.png)

![StepLauncher 2.7 en Android](website/web/assets/capturesPreview/Android/Mobile-Home.jpg)

*StepLauncher 2.7 en escritorio y en celular, con la misma interfaz*

</div>

## 🌐 Página principal

> La web oficial vive en **[steplauncher.pages.dev](https://steplauncher.pages.dev)** y su código vive en [`website/`](website/). Allí encontrarás la presentación del launcher, características destacadas, descargas, changelog y comunidad, además de enlaces a GitHub y descarga.

<a href="https://steplauncher.pages.dev">
  <img src="branding/banner-003-rectangle.png" alt="StepLauncher — El launcher más orgánico y versátil para Minecraft Java | Powered by NovaCore Engine" width="100%">
</a>

## ✨ Qué hace cada parte (resumen)

### 🖥️ 📱 `launcher/` — app de escritorio y Android
- Descarga concurrente de versiones con SHA1, pausa y reanudación.
- Lanzamiento con detección de Java, modloaders (Fabric, Quilt, Forge, NeoForge…), instancias y cuentas offline/premium.
- Biblioteca de música local, personalización (fondos, fuentes, colores, zoom) y Discord Rich Presence.
- Versión actual: **2.7.0** — historial en [`launcher/News/`](launcher/News/) (Markdown por versión, verificable).
- **Android 15 (API 35) o superior:** la misma interfaz, comodidad y personalización que en escritorio, adaptadas a pantalla táctil; el soporte móvil sigue en desarrollo activo (ver [Plataformas](#-plataformas)).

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

## 📱 Plataformas

StepLauncher es **multiplataforma**: la misma interfaz, la misma comodidad y la misma personalización en **PC** y en **celular**. La app de escritorio es la plataforma de referencia y recibe las novedades primero; el soporte móvil se desarrolla de forma independiente y se documenta como **experimental** hasta cerrar la paridad.

| Plataforma | Versión | Estado | Experiencia |
|---|---|---|---|
| PC: Windows, Linux y macOS | **2.7.0** | Estable | Plataforma principal: todas las funcionalidades y la interfaz completa. |
| Celular: Android 15 (API 35) o superior | **2.7.0** | **En desarrollo** | La misma interfaz y comodidad que en escritorio, adaptadas a pantalla táctil; se sigue puliendo. |

> El módulo Android compila con `targetSdk 35` (Android 15) y `minSdk 21`, para conservar compatibilidad con dispositivos anteriores mientras se afina la versión móvil. Estado detallado en [`launcher/README.md`](launcher/README.md#-plataformas-y-estado).

## 🎨 Branding

El banner y los iconos oficiales los diseñó **♦ シ 𝑅𝑒𝑒𝑑𝑢𝑟𝑜𝑠** — [portafolio](https://www.behance.net/gallery/242802323/Experience-My-Portfolio-D) · [perfil de Behance](https://www.behance.net/reedurosxd).

Los archivos viven en [`branding/`](branding/) y se pueden ver y descargar en la web: [steplauncher.pages.dev/branding](https://steplauncher.pages.dev/branding).

## 📁 Estructura del monorepo

```
StepLauncher/
├── launcher/                # ← app nativa (go.mod, frontend, build y News propios)
│   ├── main.go / go.mod / Taskfile.yml
│   ├── internal/            # backend Go (App, Config, Game, Media, System…)
│   ├── frontend/            # Vue 3 + TS: src/ por dominios, assets/, bindings/ generados
│   ├── build/               # config Wails por plataforma (windows, darwin, linux, android, docker)
│   ├── AndroidPatches/      # parches propios sobre el proyecto Android generado
│   ├── bin/                 # binarios generados
│   ├── News/                # memoria por versión SOLO del launcher
│   ├── AGENTS.md            # reglas IA del launcher
│   └── README.md            # detalle completo del launcher
├── website/                 # ← web pública (su propio package.json, vite, wrangler)
│   ├── web/src/             # Home, Download, Changelog, About, Common…
│   ├── vite.config.ts / wrangler.jsonc
│   ├── dist/                # build generado (no se edita a mano)
│   └── AGENTS.md            # reglas IA de la web
├── api/                     # ← backend (su propio package.json, wrangler, docs, db)
│   ├── src/                 # index, env, lib, middleware, routes/v1, schemas/v1, types
│   ├── docs/                # arquitectura, oauth, cuentas, api/v1
│   ├── db/v1/               # SQL versionado + install.sql + verify.sql
│   ├── scripts/             # build-db-bundle.ts
│   └── AGENTS.md / README.md
├── yggdrasil/               # ← servidor Yggdrasil (su propio package.json, wrangler, db, docs)
│   ├── src/                 # index, env, lib, middleware, routes, schemas, types
│   ├── docs/                # base-yggdrasil, integración, uso-launcher, servidores, contrato…
│   ├── db/                  # SQL propio (ygg_tokens, ygg_joins, ygg_textures)
│   ├── scripts/             # generar-claves.js (par RSA para firmar texturas)
│   └── AGENTS.md / README.md
├── .github/                 # workflows, plantillas, releases
├── branding/                # banner e iconos oficiales (ver 🎨 Branding)
├── AGENTS.md                # enrutador del monorepo para IAs
├── README.md                # ← estás aquí: índice del monorepo
├── LICENSE.md / CODE_OF_CONDUCT.md / .gitignore
```

> No hay `go.mod` ni `package.json` en la raíz: **cada subproyecto compila dentro de su propia carpeta**.

## 🧰 Requisitos

Herramientas necesarias para clonar, compilar, verificar y desplegar el monorepo completo. No hace falta instalarlo todo para tocar un solo subproyecto: cada apartado indica a qué parte afecta.

### Base común (todo el monorepo)
- **Git** y conexión a internet (clonar y descargar dependencias).
- **[Bun](https://bun.sh)** (última estable): gestor frontend **obligatorio** en todo el monorepo (`bun install`, `bun run build`). **Prohibido npm.**
- **[Node.js](https://nodejs.org)** `22.18+` o `24.12+` (según `engines` de los `package.json`): para herramientas que lo exigen, como `node launcher/News/Templates/Verify-News.js`.

### Launcher de escritorio (`launcher/`)
- **[Go](https://go.dev)** `1.26.4` (versión fijada en `go.mod`).
- **[Wails CLI v3](https://wails.io)** (`wails3`) en la **misma versión que `go.mod`** (`v3.1.0`): `go install github.com/wailsapp/wails/v3/cmd/wails3@v3.1.0`.
- **[Task](https://taskfile.dev)** `3.x`: runner de los `Taskfile.yml` de Wails.
- **Linux**: GTK `4.14+`, WebKitGTK `6.0` y `build-essential`, `pkg-config`, `libgtk-3-dev`, `libwebkit2gtk-4.1-dev`, `libayatana-appindicator3-dev`, `librsvg2-dev`, `patchelf` (para AppImage, también FUSE).
- **Windows**: NSIS (solo para empaquetar el instalador).
- **macOS**: Xcode Command Line Tools.

### Web pública (`website/`)
- **Bun** + **Node** (según `engines`).
- Cuenta de **Cloudflare** (Wrangler va como dependencia: `bunx wrangler`) solo para desplegar a Pages con `bun run deploy`.
- Archivo `.env` local con `VITE_API_BASE_URL` (copiar `website/.env.example`).

### Backend de cuentas y Yggdrasil
- **Bun** + **Wrangler 4** (dependencia del proyecto) + cuenta de **Cloudflare Workers** para desplegar.
- Proyecto **Supabase** (Auth, tabla `profiles` y tablas propias) con sus claves.
- `.dev.vars` local a partir de `.dev.vars.example` (**nunca** commitear secretos) y, para firmar texturas, `bun run gen:claves`.

### Android y motor nativo (opcional, en desarrollo)
- **JDK 21+** (`JAVA_HOME`), **Android SDK API 35** y **NDK 26.3+** (`ANDROID_HOME` / `ANDROID_NDK_HOME`), más `adb` para dispositivos.
- Compilador **C17** (`cc`, gcc o clang) y `make` para el motor `StepRuntime/`.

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

**Launcher (Android, en desarrollo):**
```powershell
cd launcher
task android:install:deps YES=1   # SDK/NDK y dependencias (una sola vez)
task android:build ARCH=arm64     # compila el binario compartido + frontend
task android:assemble:apk         # APK debug en bin/
task android:run:device           # compila, instala y lanza en un dispositivo conectado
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
