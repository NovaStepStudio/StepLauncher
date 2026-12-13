# SDL3 y LWJGL 3.4.x en Android: versión exacta y contrato de ventana

**Estado:** [V] verificado con fuentes consultadas el 08-12-2026; [H] marcado
cuando no se ha podido ejecutar en el dispositivo.

## 1. Dónde cambia la pila (fuente: manifiesto de Mojang)

Consulta: `fetch("https://launchermeta.mojang.com/mc/game/version_manifest_v2.json")`
y los JSON de versión enlazados desde él, 08-12-2026.

| Versión | Fecha | `javaVersion.majorVersion` | LWJGL | Ventana |
|---|---|---:|---|---|
| 1.21.4 | 2024-08 | 21 | 3.3.3 | `lwjgl-glfw` |
| 1.21.5 – 1.21.11 | 2025-03 … 2025-12-09 | 21 | 3.3.3 | `lwjgl-glfw` |
| 26.1 / 26.1.1 / 26.1.2 | 2026-03 … 2026-04 | **25** | 3.4.1 | `lwjgl-glfw` |
| 26.2 | 2026-06-16 | 25 | 3.4.1 | `lwjgl-glfw` |
| 26.3 | 2026-09-15 | 25 | 3.4.3 | **`lwjgl-sdl`** (sin `lwjgl-glfw`) |

No existe `1.21.12` ni `25.1`: después de 1.21.11 viene directamente 26.1.
Por eso «1.21.11 en adelante» son dos problemas distintos:

1. **1.21.11** sigue en Java 21 + LWJGL 3.3.3 + GLFW. El fallo es de
   capacidades OpenGL: `IllegalStateException: OpenGL error 1280` en
   `createBuffer` con `GL version 2.1 gl4es wrapper` en Mali-G57 MC2. La
   propia 1.21.11 añadió filtrado de texturas, RGSS y anisotropía
   (`https://minecraft.wiki/w/1.21.11`, consultado 08-12-2026).
   Fuente interna: `launcher/News/StepLauncher-2.7.0/StepLauncher-2.7.0.md:4640-4643`.
2. **26.1+** cambia a Java 25 y LWJGL 3.4.1; **26.3** además cambia la
   ventana de GLFW a SDL3.

## 2. Orden de inicialización de 26.3

Descompilación del client incluida en el repo:
`.tmp_logs/NLB.javap.txt:19,60,65` (`javap -c com.mojang.blaze3d.platform.NativeLibrariesBootstrap`).

```text
loadLibraries():
  configureLWJGLLibraryPath()
  loadLibrary("LWJGL system")   ← el registro corta aquí
  tryLoadingVulkan()             ← VK.create()
  loadSdl()                      ← org.lwjgl.sdl.SDL.getLibrary()
  OpenGL, OpenAL, STB, freetype…
```

Por tanto un registro que termina en `Loading LWJGL system` **no ha llegado
todavía a Vulkan ni a SDL**: murió dentro de `org.lwjgl.system.Library`.
El diagnóstico previo (`News:4422-4546`) ya documentó la mezcla de core 3.4.1
con módulos 3.4.3 y la falta de `lwjgl-vulkan` 3.4.1.

## 3. Cómo lo resuelve Amethyst (referencia viva)

Repositorio `https://github.com/AngelAuraMC/Amethyst-Android`, rama
`v3_openjdk`, consultado por `webfetch`/`raw.githubusercontent.com` el
08-12-2026. Es el sucesor declarado de Pojav y declara soporte hasta
`26.3-snapshot-1` (README:35).

| Pieza | Fuente | Contrato |
|---|---|---|
| Dos pilas LWJGL | `jre_lwjgl3glfw/build.gradle:29` | `def lwjglVersions = ["lwjgl-3.3.3", "lwjgl-3.4.1"]` |
| Bytecode del parche | `jre_lwjgl3glfw/build.gradle` | toolchain Java 8, porque el JRE Android no carga major 65 |
| JARs y natives | `app_pojavlauncher/libs/lwjgl-3.4.1-natives-release.aar`, `unzip -l` | `.so` arm64 de LWJGL 3.4.1, incluido `liblwjgl.so` |
| SDL3/SDL2 | `app_pojavlauncher/libs/SDL-release.aar`, `unzip -l` | `jni/arm64-v8a/libSDL3.so` (2.040.128 B) y `libSDL2.so` (351.800 B), licencias zlib |
| Activación SDL | `app_pojavlauncher/src/main/java/org/lwjgl/glfw/CallbackBridge.java:240-253` | `System.loadLibrary("SDL3")`, `SDL.setupJNI()`, `MinecraftGLSurface.sdlEnabled = true` |
| Vista SDL | `.../net/kdt/pojavlaunch/MinecraftGLSurface.java:115-122` | `SDL.initialize()`, `SDL.setContext(activity)`, `SDLActivity.externalInitialize(surface, layout, nativeSurface)` |
| Variables SDL | `.../net/kdt/pojavlaunch/utils/JREUtils.java:343-351` | `SDL_OPENGL_LIBRARY`, `SDL_EGL_LIBRARY` según renderer |
| Aviso SDL desde la JVM | `.../src/main/java/org/lwjgl/sdl/SDLInit.java` (`javap -c` sobre `pojav-patched-341.jar`) | `SDL_Init` llama a `CallbackBridge.nativeNotifyLauncher(SDL, INIT)` antes de `JNI.invokeZ` |

## 4. Adaptación aplicada en StepLauncher

- `launcher/internal/App/Services/stepruntime_assets/natives34/libSDL3.so`,
  `libSDL2.so`, licencias y `SDL_SHA256SUMS` (hashes calculados con `sha256sum`).
- Clases `org.libsdl.app.*` copiadas de Amethyst y adaptadas: se sustituyeron
  las referencias a `net.kdt.pojavlaunch.MinecraftGLSurface.sdlEnabled` por
  `org.lwjgl.glfw.CallbackBridge.sdlEnabled` y `Tools.currentDisplayMetrics`
  por `getResources().getDisplayMetrics()`.
- `MainActivity.setupSdlIfNeeded()` inicializa el puente en el hilo de UI
  **antes** de mostrar la `SurfaceView`, porque la JVM ya no puede hacerlo:
  el `nativeNotifyLauncher` de `pojav-patched-341.jar` es un stub Java.
- El marcador `StepLauncher/stepruntime/sdl.enabled` lo escribe
  `ConfigService.UpdateMinecraftConfig` cuando
  `minecraftConfig.androidSdlMode = true`, que el frontend fija desde la
  versión antes de enseñar la ventana. `StepRuntime.writeSDLMarker()` lo
  reafirma si la detección por classpath ve `lwjgl-sdl`.
- `CallbackBridge` (Dalvik) enruta cursor, botones, rueda y tamaño a
  `SDLActivity` solo cuando `sdlEnabled`; GLFW sigue intacto para ≤26.2.

## 5. Riesgo pendiente: alineación 16 KB [V]

`readelf -lW` sobre el `libSDL3.so` extraído del AAR:

```text
LOAD        … align 0x1000
GNU_RELRO   … VirtAddr 0x1e5480 MemSiz 0x006b80 → (0x1e5480+0x006b80) % 0x4000 != 0
```

Está compilado con NDK r27 (`file`: "built by NDK r27 (12077973)"). No
cumple el requisito de 16 KB de `AGENTS.md` §7 ni la regla RELRO de Android
(«Check the RELRO security flag», developer.android.com/guide/practices/page-sizes).
Igual que el resto de `.so` heredados, necesita reconstruirse con NDK r28+ o
`-Wl,-z,max-page-size=16384 -Wl,-z,common-page-size=16384`. En dispositivos
con páginas de 16 KB puede funcionar en modo de compatibilidad del sistema,
pero **no debe considerarse conforme** hasta la reconstrucción.

## 6. Hipótesis no verificadas [H]

- Que `SDLActivity.externalInitialize` con la `Surface` de la `SurfaceView`
  existente sea suficiente para que SDL3 cree su ventana sin añadir la
  `SDLSurface` al árbol de vistas (Amethyst hace exactamente eso desde su
  `MinecraftGLSurface`, pero no se ha ejecutado en este dispositivo).
- Que `System.load()` de dos copias de `libSDL3.so` (Dalvik y JVM) comparta
  el estado global de SDL sin conflictos. Amethyst carga SDL en ambos VMs,
  así que el patrón es el mismo.
- El resultado real en 26.3 depende de que la pila 3.4.1 del motor siga
 sombrando los JAR 3.4.3 del juego en el classpath (ya verificado por el
  orden de `merged` en `StepRuntime.go:370-386`).
