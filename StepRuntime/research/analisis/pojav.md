# Análisis de PojavLauncher (centro de investigación)

Repo clonado: [`../02-pojav-launcher/`](../02-pojav-launcher/) — `git clone --depth 1`
de `https://github.com/PojavLauncherTeam/PojavLauncher.git`. **Solo lectura**.

## 1. Estado y alcance

Fuente: `02-pojav-launcher/README.md`.

- **Descontinuado**: el propio README indica que el sucesor es
  [Amethyst](https://github.com/AngelAuraMC/Amethyst-Android). Es un dato importante:
  Pojav es excelente como referencia histórica, pero **no es la implementación viva**.
- Heredero de **Boardwalk**. Lanza versiones desde `rd-132211` hasta 1.21 snapshots,
  con Forge y Fabric.
- JREs propios para ARM32, ARM64, x86 y x86_64: **OpenJDK 8, 17 y 21**.
  No hay Java 25, que es lo que pide la versión actual de Minecraft
  (según Minecraft Wiki). Refuerza la conclusión de `01-minecraft-java-x86/`.
- Renderer por defecto `opengles2` con GL4ES 1.1.4 (`JREUtils.java:474`).
- `app_pojavlauncher/build.gradle:116-117`: `minSdkVersion 21`, **`targetSdkVersion 34`**.
  No cumple por sí solo el requisito "Android 15 en adelante" (API 35).

## 2. Módulos (`settings.gradle`)

| Módulo | Función |
|---|---|
| `app_pojavlauncher` | App Android: UI, descargas, autenticación, perfiles, lanzamiento |
| `jre_lwjgl3glfw` | Stubs/parches de LWJGL3 + GLFW para Android y JARs `lwjgl-*.jar` incluidos |
| `arc_dns_injector` | Agente Java que inyecta caché DNS (`CacheUtil_J8`, `CacheUtil_J9`) |
| `forge_installer` | Instalador de Forge (modloaders) |

## 3. Capas de la arquitectura

```
UI Android (Java/Kotlin)
  Activities/fragments: MainActivity, PojavLauncherActivity, MinecraftGLSurface,
  customcontrols, profiles, modloaders, tasks, multirt, authenticator
        │  Tools / JREUtils / MultiRTUtils / Logger
        ▼
JNI  libpojavexec.so  (C — Android.mk)
  jre_launcher.c · utils.c · egl_bridge.c · input_bridge_v3.c
  ctxbridges/{gl_bridge,osm_bridge,egl_loader,osmesa_loader}.c
  jvm_hooks/* · native_hooks/* · driver_helper/*
        ▼
JRE ARM64 instalado (MultiRTUtils, archivo "release")
        ▼
LWJGL3 parcheado + GL4ES / Zink / ANGLE → EGL → ANativeWindow (Surface)
        ▼
Minecraft Java (net.minecraft.client.main.Main)
```

## 4. Flujo de lanzamiento (con citas de código)

1. `JREUtils.launchJavaVM(...)` — `JREUtils.java:280`.
   - Resuelve el runtime con `MultiRTUtils.getRuntimeHome(runtime.name)` (`:281`).
   - `relocateLibPath` + `setJavaEnvironment` (`:283-285`).
   - `loadGraphicsLibrary()` y `getJavaArgs(...)` (`:287-288`).
   - **Purgua argumentos del usuario** que romperían el entorno Android (`:291-303`):
     `-Xms`, `-Xmx`, `-d32`, `-d64`, `-Xint`, `UseLargePages`,
     `-Dorg.lwjgl.opengl.libname`, `-Dorg.lwjgl.freetype.libname`, `ActiveProcessorCount`.
   - Añade `-Xms/-Xmx`, `-Dorg.lwjgl.opengl.libname=<renderer>`,
     `-Dorg.lwjgl.freetype.libname=<nativelib>/libfreetype.so`,
     `-XX:ActiveProcessorCount=<cores>` (`:306-315`).
   - Inicializa hooks, `chdir(gameDir)`, `argv[0] = "java"` y llama
     `VMLauncher.launchJVM(...)` (`:321-327`).

2. `setJavaEnvironment` — `JREUtils.java:190-262`. Variables clave:
   `LIBGL_ES`, `FORCE_VSYNC`, `MESA_LOADER_DRIVER_OVERRIDE=zink`,
   `LD_LIBRARY_PATH`, `PATH`, `POJAV_RENDERER`, `LIBGL_ES` según GPU,
   `POJAV_LOAD_TURNIP` (Adreno), `AWTSTUB_WIDTH/HEIGHT`, **`custom_env.txt`**
   (override del usuario, `:267-279`).

3. `MultiRTUtils` — identifica cada JRE leyendo `JAVA_VERSION` y `OS_ARCH` del archivo
   `release` (`MultiRTUtils.java:36-37,153-169`). `Runtime.java` guarda
   `name`, `versionString`, `arch`, `javaVersion`. `findNearest...` elige el runtime
   más cercano al `majorVersion` que pide el JSON de Minecraft.

4. `VMLauncher.launchJVM` (Java, `com/oracle/dalvik/VMLauncher.java:6`) es nativo.
   Implementación: `jni/jre_launcher.c:184` → `launchJVM()` (`:124`):
   - `dlopen("libjli.so")`, `dlsym("JLI_Launch")` (`:125,151`).
   - Resetea señales (`:127-138`) e instala `abort_waiter_setup()` (`:140`).
   - Invoca `JLI_Launch(...)` (`:162`).
   - **Dato clave: no hay `fork()`/`exec()` del JVM.** Hay un proceso Android
     separado (`:game`, `AndroidManifest.xml:33,111`), pero **dentro de ese
     proceso** el JVM se crea llamando a JLI desde JNI. Matiz importante frente
     al análisis inicial: sí existe arranque de Activity entre procesos, solo
     que el JVM no se lanza como ejecutable externo.
     `utils.c:126/175` (`executeBinary` / `executeForkedBinary`) sí se usa para
     otros binarios (instaladores, ffmpeg), no para el juego principal.
   - **Análisis más preciso en [`pojav-profundo.md`](pojav-profundo.md)**:
     `libpojavexec.so` se carga dos veces (Dalvik y JVM) y comparte estado vía
     `POJAV_ENVIRON`; el ring buffer de input es de 8000 eventos; y
     `minecraftArguments` tiene prioridad sobre `arguments.game` (las reglas
     condicionales de Mojang se descartan).

## 5. Comunicación interna

| Tendencia | Mecanismo | Archivo |
|---|---|---|
| UI → JNI | Métodos `native*` estáticos (`setupBridgeWindow`, `setLdLibraryPath`, `chdir`, `dlopen`, `launchJVM`) | `utils.c`, `egl_bridge.c`, `jre_launcher.c` |
| JNI → UI | `JNI_OnLoad` guarda `JNIEnv` de **Dalvik** y del **JVM**; guards globales a `CallbackBridge` y `GLFW` | `input_bridge_v3.c:45-86` |
| Entrada táctil → juego | `CallbackBridge.sendKeycode/sendCursorPos/...` (Java) → JNI → ring buffer `GLFWInputEvent` → `pojavPumpEvents()` invoca punteros de callbacks capturados | `CallbackBridge.java:42-110`, `input_bridge_v3.c:89-151` |
| Intercepción GLFW | `Java_org_lwjgl_glfw_GLFW_nglfwSet##NAME##Callback` guarda el puntero nativo en `pojav_environ->GLFW_invoke_*` | `input_bridge_v3.c:89-104` |
| Gráficos | `JREUtils_setupBridgeWindow` → `ANativeWindow_fromSurface(surface)` → `br_setup_window`; `gl_bridge.c` crea EGL; `osm_bridge.c` usa OSMesa + `ANativeWindow_lock/unlockAndPost` | `egl_bridge.c:85-94`, `ctxbridges/*` |
| Portapapeles | El JRE llama a `CallbackBridge.accessAndroidClipboard` (Java) para copiar/pegar | `CallbackBridge.java:117-130`, `utils.c:15` |
| Logs | `Logger.begin/appendToLog/setLogListener` captura stdout/stderr del JVM | `stdio_is.c:62-164` |
| Salida/crash | hooks con bytehook sobre `exit()`/`chmod()` y waiter de `SIGABRT` | `native_hooks/exit_hook.c`, `jre_launcher.c:95-121` |

### Renderers disponibles

`app_pojavlauncher/src/main/res/values/headings_array.xml` (`renderer_values`):

| id | Significado |
|---|---|
| `opengles2` | GL4ES 1.1.4 sobre OpenGL ES 2/3 (por defecto) |
| `vulkan_zink` | VirGL/Zink sobre Vulkan (Mesa `zink`) |
| `opengles3_ltw` | ANGLE (`POJAVEXEC_EGL=libltw.so`) |

`egl_bridge.c:58-60` define `RENDERER_GL4ES=1`, `RENDERER_VK_ZINK=2`, `RENDERER_VULKAN=4`.
En Adreno activa Turnip (`libvulkan_freedreno.so`) vía `linker_ns_dlopen` (`egl_bridge.c:101-110`).

## 6. Lecciones para StepRuntime

**Reutilizable como patrón (no como código):**
- Selección de JRE por archivo `release` y `javaVersion` → perfecto para un runtime C.
- Ring buffer de eventos de entrada con pump por frame, desacoplado del hilo de UI.
- Un único `libpojavexec.so` en C como bisagra entre Android y el JVM.
- Variables de entorno como contrato de configuración (`POJAV_RENDERER`, `LIBGL_ES`).
- Captura de logs y de `SIGABRT` para diagnóstico.

**No reutilizable tal cual / riesgos:**
- `targetSdkVersion 34` → hay que revisar edge-to-edge, FGS y 16 KB para API 35+.
- GL4ES 1.1.4 es un traductor antiguo; Minecraft actual pide OpenGL 4.4.
- JLI en el mismo proceso mezcla ART y JVM: cualquier hook de non-SDK es frágil en Android 15
  (non-SDK restrictions reforzadas).
- Java 21 como máximo → no sirve para la versión actual (Java 25).
- Proyecto descontinuado: seguir también a **Amethyst**.

## 7. Preguntas abiertas

- ¿Amethyst ya soporta `targetSdk 35` y `.so` a 16 KB? (requiere otra investigación/clon).
- La pregunta sobre Java 25 la responde **Zalith**: ver [`zalith.md`](zalith.md).
  Allí también se comprobó que sus `.so` siguen a 4 KB (`0x1000`).
