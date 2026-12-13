<div align="center">

<a href="https://steplauncher.pages.dev">
  <img src="../branding/banner-002.png" alt="StepLauncher — Banner oficial | Powered by NovaCore Engine" width="100%">
</a>

<img src="../branding/appicon-neon.png" alt="StepLauncher" width="110">

# StepLauncher

**StepLauncher 2.7.0 — el launcher no premium para Minecraft: Java Edition, creado por NovaStepStudio**

Impulsado por **Wails 3.1.0** + **Go** + **Vue 3** &nbsp;·&nbsp; <img src="frontend/assets/logo-wails.webp" alt="Wails" width="64" align="center">

> 🌐 **Visita nuestra página principal:** [**steplauncher.pages.dev**](https://steplauncher.pages.dev) — descubre el proyecto, la documentación y descarga la última beta. &nbsp;·&nbsp; Powered by **NovaCore Engine**

[![StepLauncher 2.7.0](https://img.shields.io/badge/StepLauncher-2.7.0-31b3ff?style=for-the-badge&logo=github&logoColor=white)](https://github.com/NovaStepStudio/StepLauncher/releases)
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
[![Sistemas](https://img.shields.io/badge/Windows%20%7C%20Linux%20%7C%20macOS-181717?style=for-the-badge&logo=github&logoColor=white)](https://github.com/NovaStepStudio/StepLauncher/releases)
[![Android](https://img.shields.io/badge/Android-en%20desarrollo-3DDC84?style=for-the-badge&logo=android&logoColor=white)](https://github.com/NovaStepStudio/StepLauncher/releases)

> 🔴 **StepRuntime (motor de ejecución en C): solo Android.** En Windows, macOS y Linux no se aplica: el launcher lanza Java directamente. No extenderlo a escritorio.

</div>

---

## 🌐 Página principal

> **¿Quieres conocer mejor el proyecto?** Visita nuestra web oficial en **[steplauncher.pages.dev](https://steplauncher.pages.dev)** — allí encontrarás la presentación del launcher, características destacadas, la [Política de Privacidad](https://steplauncher.pages.dev/PrivacyPolicy) y los [Términos y Condiciones](https://steplauncher.pages.dev/TermsAndConditions) actualizados (19 de mayo de 2026), además de enlaces a Discord, GitHub y descarga.

<a href="https://steplauncher.pages.dev">
  <img src="../branding/banner-003-rectangle.png" alt="StepLauncher — El launcher más orgánico y versátil para Minecraft Java | Powered by NovaCore Engine" width="100%">
</a>

## 📖 Sobre

**StepLauncher** es un launcher de **Minecraft: Java Edition** no premium, desarrollado por **NovaStepStudio** y construido sobre **Wails 3.1.0** (Go + WebView2 en escritorio, WebView en Android) con un frontend en **Vue 3 + TypeScript** altamente personalizable. Integra descargas, lanzamiento, modloaders, cuentas, historial y actualizaciones en una sola aplicación nativa y ligera para Windows, Linux y macOS, con soporte para **Android en desarrollo activo** (mínimo Android 5.0, objetivo Android 15).

Versión actual: **2.7.0**. Historial completo en [`News/`](News/): un changelog en Markdown por versión.

## 📱 Plataformas y estado

| Plataforma | Estado | Alcance |
|---|---|---|
| Windows, Linux y macOS | **Estable** | Plataforma de referencia: funcionalidades completas e interfaz al detalle. |
| Android 5.0 (API 21) o superior | **En desarrollo** | Misma experiencia de UI/UX que en escritorio, adaptada a pantallas táctiles; objetivo Android 15 (API 35). Se está puliendo de forma activa. |

- El módulo Android se compila con `minSdk 21` (Android 5.0), `targetSdk 35` (Android 15) y `compileSdk 36`.
- La paridad visual se apoya en la librería Ui y los tokens compartidos (`Common/Components/Ui/`, `Common/Styles/base/`): lo que se ajuste en móvil debe seguir siendo coherente con el diseño de escritorio.
- El soporte móvil es **experimental**: puede presentar limitaciones y su disponibilidad sigue sujeta al avance del desarrollo Android.

> La configuración viva está en `build/android/app/build.gradle` y las tareas de compilación en `build/android/Taskfile.yml` (ver [Desarrollo](#-desarrollo)).

## ✨ Funcionalidades

### 🎮 Juego
- **Descarga de versiones** concurrente (1–8 hilos) con pausa, reanudación por rangos, límite de velocidad, reintentos y verificación **SHA1**.
- **Lanzamiento** con detección de Java (auto/sistema/oficial/custom), classpath/natives, argumentos JVM/juego y streaming de logs en tiempo real.
- **Modloaders** Fabric, Quilt, LegacyFabric, Forge y NeoForge con resolución Maven y detección del instalado.
- **Panel de mods**: explorador de Modrinth con filtros por categoría, loader y versión de Minecraft, ficha de detalle e instalación directa en la instancia, y gestión de los mods ya instalados.
- **Instancias** con versión propia, configuración, verificación y clonación; descargas compartidas en `shared`.

### 👤 Cuentas y presencia
- **Cuentas offline y premium** (Microsoft / authlib-injector), refresco de tokens y avatares renderizados en el frontend.
- **Discord Rich Presence** con reconexión automática.

### 🎨 Personalización
- **Fondos** imagen, vídeo y dinámicos; galería con dedup por URL.
- **Fuentes** con slots (títulos/UI), **colores** tematizables y **UI** con zoom 50%–200%, blur y sombras.

## 🎵 Música de fondo

El launcher reproduce **una pista en bucle** mientras el menú está abierto, con entrada progresiva (fade-in) al terminar el arranque. No hay biblioteca, ni carátulas, ni cola: la pista se elige desde **Ajustes → General → Música de fondo** (activar, elegir archivo y volumen 0–50 %) y el archivo se copia a `cache/audio/`.

## 🧱 Stack tecnológico

| Capa | Tecnología |
|------|------------|
| Backend | Go 1.26.4, Wails 3.1.0 (según `go.mod`; servicios en `internal/App/Services/`) |
| Motor | `internal/App/Engine` + `internal/Game` |
| Frontend | Vue 3.5, TypeScript, Vite 8, SCSS |
| Gestión | bun + `vue-tsc` |
| Plataformas | `build/windows/`, `build/darwin/`, `build/linux/` (estables) · `build/android/` (en desarrollo) |

### 📊 Estadísticas del proyecto (SCC)

Generado con `scc .` desde la carpeta `launcher/` (diciembre de 2026):

```
───────────────────────────────────────────────────────────────────────────────
Language            Files       Lines    Blanks  Comments       Code Complexity
───────────────────────────────────────────────────────────────────────────────
TypeScript            238      38.861     3.216     6.199     29.446      6.380
Go                    213      45.123     3.921     4.464     36.738     10.693
Markdown              149      19.916     5.241         0     14.675          0
Sass                   85      18.521     2.289       987     15.245          2
Vue                    80      12.111       579       470     11.062        210
C Header               74      58.319     4.026     2.485     51.808        954
C++ Header             65      58.656     6.001     4.965     47.690      1.800
C++                    51      47.046     4.880     5.991     36.175      7.153
Java                   35      19.170     2.072     3.335     13.763      3.477
JSON                   23         538         4         0        534          0
XML                    17         365        30        24        311          0
YAML                    9       1.897       176       188      1.533          0
Shell                   8         483        62       145        276         45
SVG                     7          59         0         1         58          0
TypeScript Typ…         4         730        93        19        618          0
Gradle                  3         105        13        10         82          0
Plain Text              3         494        80         0        414          0
Batch                   2          94        21         2         71         11
C                       2       2.828       464       244      2.120        758
CMake                   2         321        34        52        235         31
Properties File         2          33         5        18         10          0
Python                  2         951       132       145        674        150
CSS                     1         296        38         0        258          0
GLSL                    1          60         8         6         46         11
HTML                    1          13         0         0         13          0
Kotlin                  1          38         6         0         32          0
License                 1         458        72         0        386          0
Objective C             1         195        33        11        151          0
Prolog                  1          12         2         0         10          0
───────────────────────────────────────────────────────────────────────────────
Total               1.081     327.693    33.498    29.761    264.434     31.675
───────────────────────────────────────────────────────────────────────────────
Estimated Cost to Develop (organic) $9.442.234
Estimated Schedule Effort (organic) 32,28 months
Estimated People Required (organic) 25,98
───────────────────────────────────────────────────────────────────────────────
Processed 14.629.722 bytes, 14,630 megabytes (SI)
───────────────────────────────────────────────────────────────────────────────
```

> Para el cómputo global del monorepo (todos los subproyectos), ejecuta `scc .` desde la raíz.

## 📁 Estructura del proyecto

> Vista **resumida y actualizada** de las carpetas principales. Se omiten dependencias, artefactos generados (`node_modules/`, `dist/`, `bin/`, `.gradle/`, `gen/`) y el detalle de `bindings/` (autogenerado por Wails). Cada dominio de `frontend/src/` sigue el patrón `Dominio.vue` + `Dominio.ts` + `Styles/` + `Components/`.

```
launcher/
├── main.go / go.mod / go.sum / Taskfile.yml
├── AGENTS.md / README.md / LICENSE.md / .gitignore
├── internal/                  # backend Go
│   ├── App/                   # bindings de la app: Engine, Services, Startup, Tray
│   ├── Config/                # configuración, defaults, esquema v1 y versión
│   ├── Game/                  # cuentas, catálogo, descargas, instancias, Java, lanzamiento, mods…
│   ├── Media/                 # recursos multimedia (fondos, fuentes, etc.)
│   └── System/                # caché, logger, noticias, plataforma, presencia…
├── frontend/                  # Vue 3 + TypeScript + Vite
│   ├── assets/                # imágenes, iconos, fuentes y fondos
│   ├── bindings/              # generados por Wails (no editar a mano)
│   ├── public/wails/
│   └── src/                   # dominios: Accounts, Bootstrap, Common, Crash, Downloads,
│                              # Instances, Logs, MainMenu, ModManager, Mods, News, RestMode,
│                              # Screenshots, Settings, Welcome, Widgets
│       └── Common/            # librería Ui, NativeWails, stores, composables y estilos base
├── build/                     # configuración Wails por plataforma
│   ├── windows/ / darwin/ / linux/    # plataformas estables
│   ├── android/               # proyecto Gradle: APK/AAB, targetSdk 35 · compileSdk 36 (en desarrollo)
│   ├── docker/ / appicon.icon/
│   └── Taskfile.yml / config.yml
├── AndroidPatches/            # parches propios (Java, manifiesto, recursos) sobre el proyecto Android generado
├── News/                      # changelog del launcher (un Markdown por versión)
│   ├── StepLauncher-2.7.0/ / StepLauncher-2.6.0/
│   ├── Templates/ / index.json
│   └── v1/                    # memoria histórica
└── bin/                       # binarios generados
```

## 🚀 Desarrollo

**Escritorio (Windows / Linux / macOS):**
```powershell
go build ./...                    # verificación del backend Go
cd frontend; bun install; cd ..   # solo si faltan dependencias (bun obligatorio, prohibido npm)
cd frontend; bun run build; cd .. # type-check + build de Vite (verificación obligatoria)
wails3 dev                        # modo desarrollo
wails3 build                      # binario en bin/
```

**Android (en desarrollo, requiere JDK y Android SDK/NDK):**
```powershell
task android:install:deps YES=1   # instala/verifica SDK, NDK y dependencias (una vez)
task android:build ARCH=arm64     # compila Go + frontend para Android
task android:package ARCH=arm64   # APK release en bin/ (el mismo que publica CI)
task android:package:fat          # APK universal arm64 + x86_64
task android:assemble:apk         # APK debug en bin/
task android:assemble:apk:release # APK release en bin/
task android:run:device           # compila, instala y lanza en un dispositivo conectado
task android:device:list          # lista dispositivos y emuladores disponibles
```

> `minSdk` es 21 (Android 5.0), `targetSdk` 35 (Android 15) y `compileSdk` 36; en CI, el workflow de GitHub genera la APK de release sola. La interfaz móvil se ajusta con los mismos tokens y componentes Ui que la de escritorio, para mantener una experiencia coherente mientras se termina de pulir.

---

<div align="center">

**NovaStepStudio** — Santiago Stepnicka

[🌐 Página principal](https://steplauncher.pages.dev) · [Política de Privacidad](https://steplauncher.pages.dev/PrivacyPolicy) · [Términos](https://steplauncher.pages.dev/TermsAndConditions) · [GitHub](https://github.com/NovaStepStudio) · [Repositorio](https://github.com/NovaStepStudio/StepLauncher) · [Wails](https://wails.io)

<sub>© 2026 NovaStepStudio — Powered by NovaCore Engine · No afiliado a Mojang Studios ni a Microsoft.</sub>

</div>
