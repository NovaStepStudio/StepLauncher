# Análisis profundo de ZalithLauncher y su dependencia con PojavLauncher

**Fecha del análisis:** 2026-11-29.
**Fuentes:** clones locales de solo lectura `StepRuntime/research/03-zalith-launcher/` (HEAD `ed8a5c8`, 2026-04-12) y `StepRuntime/research/02-pojav-launcher/` (HEAD `b12ad04`, 2025-09-23, commit *"Discontinued"*), más el análisis previo [`zalith.md`](zalith.md) y [`pojav.md`](pojav.md).
**Método:** comparación de árboles, `md5sum` por archivo, `diff` para porcentajes de similitud, lectura de código y `tar -xJOf` / `readelf` sobre los binpacks. Todo sobre el *worktree*; los clones no se modificaron.

> ⚠️ **Caveat del clon:** `git status --short` en `03-zalith-launcher/` muestra entradas `D ` en el índice junto con los mismos archivos como `??` (sin seguimiento). Es el residuo del checkout interrumpido documentado en [`zalith.md:6-8`](zalith.md). No se ejecutó ningún `reset`/`clean`/`checkout`; las citas de este documento se refieren a los archivos presentes en disco.

---

## 1. Qué hereda literalmente de Pojav

### 1.1 Árbol `src/main/java/net/kdt/pojavlaunch/`

Conteo de archivos (`find … -type f | wc -l`):

| Repo | Archivos en `net/kdt/pojavlaunch/` |
|---|---|
| Zalith | **140** |
| Pojav | **239** |
| Comunes | **139** |

De los 139 archivos comunes:

- **53 son byte-idénticos (mismo MD5)**. Ejemplos representativos: `Architecture.java`, `AWTInputBridge.java`, `AWTInputEvent.java`, `GrabListener.java`, `JAssetInfo.java`, `JAssets.java`, `LwjglGlfwKeycode.java`, `colorselector/AlphaView.java`, `colorselector/HueView.java`, `customcontrols/LayoutSanitizer.java`, `customcontrols/keyboard/AwtCharSender.java`, `customcontrols/keyboard/LwjglCharSender.java`, `customcontrols/mouse/AbstractTouchpad.java`, `customcontrols/mouse/PointerTracker.java`, `customcontrols/mouse/Scroller.java`, `memory/MemoryHoleFinder.java`, `memory/SelfMapsParser.java`, `modloaders/FabricVersion.java`, `modloaders/modpacks/models/CurseManifest.java`, `modloaders/modpacks/models/ModrinthIndex.java`, `progresskeeper/ProgressListener.java`, `progresskeeper/ProgressState.java`, `services/ProgressServiceKeeper.java`, `utils/FileUtils.java`, `utils/FilteredSubList.java`, `utils/GsonJsonUtils.java`, `utils/MathUtils.java`, `utils/MatrixUtils.java`, `utils/ZipUtils.java`, `value/MinecraftClientInfo.java`, `value/MinecraftLibraryArtifact.java`, `value/launcherprofiles/MinecraftAuthenticationDatabase.java`.
- **86 están modificados**. Casi todos son adaptaciones mecánicas de paquetes/rutas/logging. Ejemplos con similitud ≥ 90 % (aproximada, `(líneas_max − líneas_diff)/líneas_max`):
  - `customcontrols/buttons/ControlDrawer.java` 97 %, `customcontrols/buttons/ControlJoystick.java` 97 %, `customcontrols/keyboard/TouchCharInput.java` 97 %, `customcontrols/handleview/ActionRow.java` 97 %, `customcontrols/mouse/TapDetector.java` 96 %, `Logger.java` 96 %, `tasks/NativesExtractor.java` 95 %, `multirt/Runtime.java` 94 %, `customcontrols/buttons/ControlInterface.java` 94 %, `scoped/FolderProvider.java` 91 %.
  - `multirt/MultiRTUtils.java` 80 %: el diff (`diff -u` entre ambos clones) muestra que la lógica de descompresión es la misma; los cambios son `PathManager.DIR_MULTIRT_HOME` en lugar de `Tools.MULTIRT_HOME`, `Logging` en lugar de `Log`, marcado `isProvidedByLauncher` (`:55-60`) y ordenación por versión (`:68-72`).
- **Reescrituras fuertes** (mismo nombre, código mayormente nuevo): `utils/JREUtils.java` 20 % (Z 677 líneas vs P 535), `MainActivity.java` 0 % (Z 817 vs P 578), `LauncherActivity.java` (Z 691 vs P 1441), `Tools.java` 32 % (Z 775 vs P 1441), `prefs/LauncherPreferences.java` 15 %, `fragments/MainMenuFragment.java` −12 %, `CustomControlsActivity.java` −31 %.
- **Exclusivos**: Zalith solo añade `customcontrols/handleview/EditControlPopup.java`; Pojav tiene ~100 archivos que Zalith no trae, sobre todo el subsistema de perfiles (`value/launcherprofiles/*`, `profiles/*`, `prefs/screens/*`), el lobby de login local (`fragments/LocalLoginFragment.java`, `SelectAuthFragment.java`) y la mayor parte de `modloaders/*` (BTA, Quilt, Forge download tasks, caché de iconos, etc.).

**Lectura:** Zalith es un *fork parcial* de la capa Pojav: conservó la capa de control táctil, manages, JAssets, logging, progress y MultiRT casi sin tocar, y sustituyó por código propio la capa de UI, preferencias, perfiles, lanzamiento y descargas.

### 1.2 Árbol `src/main/jni/`

| Métrica | Valor |
|---|---|
| Archivos JNI Zalith / Pojav | 43 / 41 |
| Comunes | 31 |
| Byte-idénticos | **12** |

Idénticos: `Application.mk`, `awt_bridge.c`, `awt_xawt/xawt_fake.c`, `bigcoreaffinity.c`, `ctxbridges/bridge_tbl.h`, `ctxbridges/common.h`, `ctxbridges/gl_bridge.h`, `ctxbridges/osm_bridge.h`, `GL/glext.h`, `GL/gl.h`, `GL/osmesa.h`, `stdio_is.h`.

Casi idénticos: `ctxbridges/swap_interval_no_egl.c` 95 %, `utils.c` 93 %, `ctxbridges/osm_bridge.c` 81 %, `environ/environ.h` 80 % (añade los callbacks `FramebufferSize`/`WindowSize` y renombra los `JNIEnv*` a `dalvikJNIEnvPtr_ANDROID` / `runtimeJNIEnvPtr_JRE`: `03-zalith-launcher/.../jni/environ/environ.h:54-57,61-73`).

Reescritos / distintos: `egl_bridge.c` 28 %, `ctxbridges/gl_bridge.c` 40 %, `driver_helper/nsbypass.c` (prácticamente reescrito), `ctxbridges/osmesa_loader.c`, `input_bridge_v3.c` 63 %, `jre_launcher.c` 61 %. En `jre_launcher.c` el diff confirma que **se conserva el mecanismo central**: `dlopen("libjli.so")` + `dlsym("JLI_Launch")` + invocación dentro del proceso, sin `fork/exec` del JVM (coherente con [`pojav.md:77-85`](pojav.md)); los cambios son formato, guardado del `JNIEnv` de Dalvik y reubicación de hooks.

- **Solo Zalith**: `ctxbridges/br_loader.c/.h` (`br_loader.c:11-48`, resolución `eglGetProcAddress`/`OSMesaGetProcAddress`), `ctxbridges/virgl_bridge.c/.h`, `ctxbridges/renderer_config.h`, `driver_helper/driver_helper.c`, `java_exec_hooks.c`, `lwjgl_dlopen_hook.c`, `exit_hook.c` (en raíz, frente a `native_hooks/` en Pojav) y `linkerhook/linkerhook.cpp` + `linkerns.c`.
- **Solo Pojav**: `ctxbridges/loader_dlopen.c/.h`, `jvm_hooks/emui_iterator_fix_hook.c`, `jvm_hooks/jvm_hooks.h`, `native_hooks/chmod_hook.c`, `native_hooks/native_hooks.h`, `driver_helper/hook.c`.

`Android.mk` diverge en 47 %: ambos compilan `libpojavexec.so`, `exithook`, `linkerhook`, `pojavexec_awt`, `awt_headless` y `awt_xawt` (Pojav `…/jni/Android.mk:18,46,56,63,76,82`; Zalith `…/jni/Android.mk:17,46,55,69,78,85,91`). Zalith añade un módulo `driver_helper` separado (`:55-65`), incluye `virgl_bridge.c` y `br_loader.c` en `pojavexec` (`:23,29`) y enlaza `-lEGL -lGLESv2` en arm64 (`:38-41`). Pojav incluye `loader_dlopen.c` y `chmod_hook.c` (Pojav `Android.mk:24,51`). `Application.mk` es idéntico y **fija `APP_PLATFORM := android-21`** (`…/jni/Application.mk:2`), aunque el `minSdk` de la app sea 26.

### 1.3 Módulos Gradle compartidos

- Pojav: `:jre_lwjgl3glfw`, `:app_pojavlauncher`, `:arc_dns_injector`, `:forge_installer` (`02-pojav-launcher/settings.gradle:18-22`).
- Zalith: solo `:jre_lwjgl3glfw` y `:ZalithLauncher` (`03-zalith-launcher/settings.gradle.kts:18-19`). Los módulos `arc_dns_injector` y `forge_installer` desaparecen; sus funciones se absorben en `com.movtery.*` / en el componente `components/forge_installer.jar`.

El módulo **`jre_lwjgl3glfw` es el núcleo compartido literal**:

| Elemento | Pojav | Zalith | Estado |
|---|---|---|---|
| 34 archivos comunes | `jre_lwjgl3glfw/*` | `jre_lwjgl3glfw/*` | 20 byte-idénticos |
| Stubs Android/Cacio | `src/main/java/android/util/*`, `net/java/openjdk/cacio/ctc/*` | igual | idénticos salvo `ArrayMap.java` |
| GLFW | `CallbackBridge.java`, `Callbacks.java`, `GLFW.java` | iguales | **modificados** (nuevo contrato de eventos/size) |
| JARs LWJGL | 10 jars en `libs/` | los mismos 10 jars | **distinto hash** (versiones distintas) |
| Script de build | `build.gradle` (Groovy) | `build.gradle.kts` (Kotlin DSL) | portado, misma lógica: genera `lwjgl-glfw-classes.jar` en `assets/components/lwjgl3/` (`:9-12`) con toolchain Java 8 (`:31-35`) |

Ambos usan el mismo AGP/NDK: `com.android.tools.build:gradle:8.2.2` (`03-zalith-launcher/build.gradle.kts:9`), `ndkVersion = "25.2.9519653"` (Zalith `ZalithLauncher/build.gradle.kts:161`; Pojav `app_pojavlauncher/build.gradle:161`), `buildToolsVersion 34.0.0` y `useLegacyPackaging = true` (Zalith `:176-177`; Pojav `:182`).

**Dependencias Gradle que demuestran la filiación**: Zalith declara `com.github.PojavLauncherTeam:portrait-sdp` y `portrait-ssp` (`ZalithLauncher/build.gradle.kts:243-244`), además de `top.fifthlight.touchcontroller:proxy-client-android:0.0.2` (`:254`), `com.bytedance:bytehook:1.0.10` (`:263`) y el ofuscador `stringfog` (`:252`).

---

## 2. Qué es propio de Zalith

### 2.1 Peso de los paquetes

Conteo de archivos Java/Kotlin bajo `src/main/java/`:

| Paquete | Archivos | Papel |
|---|---|---|
| `com.movtery.zalithlauncher` | **367** | Toda la app nueva: UI, settings, lanzamiento, plugins, renderers, descargas, versiones |
| `net.kdt.pojavlaunch` | 140 | Capa heredada (§1) |
| `org.jackhuang.hmcl` | 6 | Código copiado de HMCL |
| `com.mio` | 1 | `util/AndroidUtil.kt`, copiado de FCL |
| `com.kdt.mcgui`, `com.oracle.dalvik`, `org.lwjgl`, `dalvik` | 5 | Stubs heredados |

### 2.2 Funciones nuevas declaradas y verificadas en código

El README las enumera en `03-zalith-launcher/README.md:23-30` y el código las confirma:

- **Gestor de archivos integrado**: `ui/subassembly/filelist/` (`FileRecyclerView.java`, `FileRecyclerAdapter.java`, `FileIcon.kt`, `FileRecyclerViewCreator.kt`, `FileSelectedListener.kt`, `RefreshListener.kt`), `ui/fragment/FilesFragment.kt`, `utils/file/` (`FileHandler.kt`, `FileCopyHandler.kt`, `FileDeletionHandler.kt`, `FileSearchProgress.kt`, `PasteFile.java`). Se complementa con `feature/customprofilepath/` (`ProfilePathManager.kt`, `ProfilePathHome.kt`) para directorios de juego arbitrarios.
- **Gestión de versiones propia**: `feature/version/` (14 archivos: `Version.kt`, `VersionsManager.kt`, `VersionConfig.kt`, `VersionInfo.kt`, `feature/version/install/*`, `feature/version/favorites/*`, `feature/version/utils/VersionInfoUtils.kt`). Sustituye el `PojavProfile.java`/`profiles/*` heredado. Detecta additionally versiones HMCL por el array `patches` del JSON (`feature/version/utils/VersionInfoUtils.kt:76-84`).
- **Descarga de mods/modpacks/recursos/mundos/shaders**: `feature/download/` con plataformas `platform/curseforge/` y `platform/modrinth/` (10 archivos; p. ej. `ModrinthHelper.kt:16` usa `https://api.modrinth.com/v2`), `ui/fragment/download/resource/` (Mod, ModPack, ResourcePack, ShaderPack, World). La clave de CurseForge se inyecta en build (`ZalithLauncher/build.gradle.kts:12-22,218`) —no hardcodeada—.
- **Renderers + plugins**: ver §4.
- **Temas**: `setting/AllSettings.kt:164` (`launcherTheme`, por defecto `system`), valores `system/light/dark` en `res/values/headings_array.xml:24-34`, aplicados en `net/kdt/pojavlaunch/PojavApplication.java:88-98` mediante `AppCompatDelegate.setDefaultNightMode`; hay `values-night/colors_night.xml` y `values-night/styles.xml`.
- **Extras propios**: fondo personalizado, icono de ratón virtual, animaciones (`com/movtery/zalithlauncher/anim/`), traductor de nombres de mods vía HMCL, auto-detección de Sodium/TouchController (`launch/LaunchGame.kt:147-159`), proxy de ControlProxy externo (`:254` del build.gradle.kts).

### 2.3 Inspiración HMCL / FCL (confirmada por comentarios y README)

- README: *"HMCL (uses some source code): GPL-3.0"* (`README.md:62`). El paquete `org.jackhuang.hmcl` contiene `ModTranslations.java`, `Pair.java`, `StringUtils.java`, `io/IOUtils.java`, `versioning/VersionNumber.java`, `versioning/VersionRange.java`, con cabecera `Copyright (C) 2021 huangyuhui` (p. ej. `org/jackhuang/hmcl/util/Pair.java:3,25`).
- HMCL se usa en código vivo: `feature/ProfileLanguageSelector.kt:8-9`, `launch/LaunchArgs.kt:18,64` (comparación de versiones), `feature/accounts/AccountUtils.kt:81,112` (*"修改自源代码：HMCL Core: AuthlibInjectorServer.java"*), `feature/download/utils/PlatformUtils.kt:9-10,20`.
- FCL (FoldCraftLauncher) se cita explícitamente:
  - `com/mio/util/AndroidUtil.kt:10-12` → enlace a `FCL-Team/FoldCraftLauncher/.../AndroidUtil.kt` (de ahí el paquete `com.mio`).
  - `plugins/driver/DriverPluginManager.kt:7-10` → *"FCL 驱动器插件"* con enlace a `FCL DriverPlugin.kt`; parsea APKs con metadato `fclPlugin` (`:40-54`).
  - `plugins/renderer/RendererPluginManager.kt:19-22` → *"FCL、ZalithLauncher 渲染器插件"* con enlace a `FCLRendererPlugin`.
  - `ui/dialog/FullScreenDialog.kt:47` y `utils/stringutils/SortStrings.kt:27` → fragmentos *"修改自FCL"*.
  - `utils/path/UrlManager.kt:25-26` apunta a los repositorios de plugins de renderer/driver de FCL.

**Conclusión:** Zalith = esqueleto Pojav (JNI + capa `net.kdt`) + UI/features propios + algoritmos y contratos de plugin tomados de HMCL y FCL. Licencia GPLv3 (`README.md:40`); Pojav es GPLv3 y el README agradece explícitamente Boardwalk, GL4ES, OpenJDK multiarch, LWJGL3, Mesa, virglrenderer, pro-grade y bhook (`README.md:46-58`).

---

## 3. Proveedores de Java ARM64 (prioridad)

### 3.1 Inventario completo de `assets/components/jre-{8,17,21,25}/`

Ruta base: `03-zalith-launcher/ZalithLauncher/src/main/assets/components/`. Tamaños en bytes (`ls -l`). Datos del `release` extraídos con `tar -xJOf <binpack> ./release`.

| Runtime | `version` (archivo) | `universal.tar.xz` | `bin-arm64.tar.xz` | otros binpacks | `JAVA_VERSION` (arm64) | `OS_ARCH` (arm64 / resto) | `IMPLEMENTOR` / `JAVA_RUNTIME_VERSION` |
|---|---|---|---|---|---|---|---|
| `jre-8` (`Internal-8`) | `12` | 9 540 292 | 4 347 796 | `bin-arm` 3 375 000 · `bin-x86` 3 893 576 · `bin-x86_64` 6 182 832 | `1.8.0_442` | `aarch64` / `aarch32`, `i586`, `amd64` | **sin campo** `IMPLEMENTOR`; `SOURCE=".:git:1a6e3a5ea32d+"` |
| `jre-17` (`Internal-17`) | `11` | 17 070 632 | 4 640 448 | `bin-arm` 5 558 048 · `bin-x86` 4 986 636 · `bin-x86_64` 6 088 424 | `17.0.10` | `aarch64` / `arm`, `x86`, `x86_64` | `IMPLEMENTOR="N/A"`; `17.0.10-internal+0-adhoc.runner.openjdk`; `SOURCE=ca760c86642a+` |
| `jre-21` (`Internal-21`) | `11` | 18 974 588 | 6 847 128 | `bin-arm` 5 710 624 · `bin-x86` 6 892 112 · `bin-x86_64` 7 847 856 | `21.0.1` | `aarch64` / `arm`, `x86`, `x86_64` | `IMPLEMENTOR="N/A"`; `21.0.1-internal-adhoc.runner.openjdk`; `SOURCE=060c4f7589e7+` |
| `jre-25` (`Internal-25`) | `7ee336e7a645dafdafaacfb5aa1152d5a6bb3078` | 32 837 316 | 5 400 880 | `bin-arm` 4 175 888 · `bin-x86_64` 6 429 388 · **no hay `bin-x86`** | `25.0.3` (`JAVA_VERSION_DATE="2026-04-21"`) | `aarch64` / `arm`, `x86_64` | `IMPLEMENTOR="N/A"`; `25.0.3-internal-adhoc.runner.openjdk`; `SOURCE=1bb9ea9c8857+` |

Detalles verificados:

- **No es un vendor comercial.** `IMPLEMENTOR="N/A"` en 17/21/25 y la cadena `-internal-adhoc.runner.openjdk` delatan un build propio compilado por CI (`runner`) a partir de OpenJDK. El README acredita `PojavLauncherTeam/openjdk-multiarch-jdk8u`, licencia GPLv2 (`README.md:51`). No hay rastro de Azul Zulu, Temurin, GraalVM ni de un proveedor con contrato. El `SHA` del `jre-25/version` identifica la versión del **binpack**, no un número de Java (ya notado en [`zalith.md:44-45`](zalith.md)).
- **Java 25 cubre el requisito actual**: `res/values/strings.xml:650` — *"Java 25 environment, Minecraft 26.1+ depends on Java 25."* Pojav solo enumera `JRE_17` → `components/jre-new` y `JRE_21` → `components/jre-21` (`02-pojav-launcher/.../NewJREUtil.java:144-146`) y **no incluye binpacks en `assets/`** (su `components/` solo tiene arc_dns, caciocavallo, forge_installer, lwjgl3 y seguridad).
- **Conviven dos convenciones de `OS_ARCH`**: la generación 8 usa `aarch32/aarch64/i586/amd64`; la generación 17+ usa `arm/aarch64/x86/x86_64`. `Architecture.archAsInt()` normaliza ambas (`net/kdt/pojavlaunch/Architecture.java:84-92`), y `archAsString()` produce exactamente los sufijos `arm/arm64/x86/x86_64` usados por los nombres de binpack (`:99-105`).
- **Contenido**: el universal aporta `conf/`, `legal/` y clases (311 entradas en jre-25); el binpack arm64 aporta 49 entradas (`release`, `lib/server/libjvm.so`, `lib/libjava.so`, `lib/libsleef.so`, `lib/libsyslookup.so`, `lib/libjli.so`, `bin/…`). En JRE 8 la JVM está en `./lib/aarch64/server/libjvm.so`; en 17/21/25 en `./lib/server/libjvm.so`.

### 3.2 Patrón universal + binpack y flujo de instalación

1. `com/movtery/zalithlauncher/feature/unpack/Jre.kt:5-9` define el enum con los cuatro nombres internos y las rutas `components/jre-N`.
2. `SplashActivity.kt:112-123` itera `Jre.entries` y encola un `UnpackJreTask` por runtime.
3. `UnpackJreTask.kt:15-21` lee `<jre>/version`; `:26-36` compara con `MultiRTUtils.readInternalRuntimeVersion(jre.jreName)`; `:38-52` llama a `installRuntimeNamedBinpack(universal.tar.xz, bin-<arch>.tar.xz, name, version)` y después `postPrepare(name)`.
4. `MultiRTUtils.java`:
   - `installRuntimeNamedBinpack(...)` (`:120-136`) borra la instalación previa, descomprime **universal** y **binpack** encima del mismo directorio (`:123-124`), ejecuta `unpack200` (`:126`), escribe el `version` del binpack en `<runtime>/pojav_version` (`:128-131`) y fuerza relectura (`:135`). El mismo método existe en Pojav (`NewJREUtil.java:37-48`), luego es herencia directa.
   - `postPrepare(...)` (`:104-118`) renombra `lib/libfreetype.so.6` → `libfreetype.so` y copia un `libawt_xawt.so` ficticio desde `nativeLibraryDir`.
   - `read(...)` (`:173-201`) lee `release`, extrae `JAVA_VERSION` y `OS_ARCH` con los prefijos de `:38-39`, normaliza `1.8` → `8` (`:185-191`) y guarda `Runtime(name, versionString, arch, javaVersion)`; si falta `release`, devuelve un `Runtime` vacío (`:176-179`).
   - `uncompressTarXZ(...)` (`:241-277`) **no verifica ningún checksum**: solo abre `XZCompressorInputStream`, crea directorios y copia archivos; los symlinks se crean con `Os.symlink(...)` (`:258-265`).
5. Selección: `MultiRTUtils.getExactJreName(int)` / `getNearestJreName(int)` (`:77-92`) y `LaunchGame.kt:166-186`, que respeta el runtime elegido por versión y, si no sirve (`javaVersion == 0 || < targetJavaVersion`), cae al más cercano; el `targetJavaVersion` por defecto es 8 cuando el JSON no declara `javaVersion` (`launch/LaunchGame.kt:137`).

**Por qué universal + binpack:** separa lo architektura-independiente (conf, legal, clases Java; ~9–33 MB) de los binarios nativos (~3–8 MB). El build recorta los binpacks de las ABIs ajenas cuando se pide una ABI concreta (`ZalithLauncher/build.gradle.kts:120-132`). ⚠️ **Incompleto**: la lista recortada es `listOf("jre-8", "jre-17", "jre-21")` (`:122`), por lo que **`jre-25` no se recorta** y un APK arm64 específico seguiría arrastrando todos sus binpacks. Es una observación de código, no un error confirmado en ejecución.

### 3.3 Variables de entorno del runtime

`net/kdt/pojavlaunch/utils/JREUtils.java`:

- `setJavaEnv(...)` (`:213-236`): `POJAV_NATIVEDIR`, `DRIVER_PATH`, `JAVA_HOME`, `HOME`, `TMPDIR`, `LD_LIBRARY_PATH`, `PATH=<jre>/bin:$PATH`, `FORCE_VSYNC`, `AWTSTUB_WIDTH/HEIGHT`, `MOD_ANDROID_RUNTIME`, y los flags opcionales `LIBGL_VGPU_DUMP`, `POJAV_ZINK_PREFER_SYSTEM_DRIVER`, `POJAV_VSYNC_IN_ZINK`, `POJAV_BIG_CORE_AFFINITY`, `POJAV_FFMPEG_PATH`.
- `relocateLibPath(...)` (`:168-202`): elige `lib/<arch>` según `runtime.arch` (con mapping `i386/i486/i586` para x86), antepone los paths de FFmpeg y del plugin de renderer, y añade `<jre>/lib/.../jli`, `/system/lib64`, `/vendor/lib64`, `DIR_RUNTIME_MOD` y `nativeLibraryDir` al `LD_LIBRARY_PATH`.
- `setRendererEnv(...)` (`:238-283`): `LIBGL_ES`, `LIBGL_MIPMAP/NOERROR/NOINTOVLHACK/NORMALIZE`, `POJAVEXEC_EGL`, `POJAV_RENDERER`, `MESA_LOADER_DRIVER_OVERRIDE=zink`, `MESA_GLSL_CACHE_DIR`, `LIB_MESA_NAME`; para plugins de renderer se respeta su propio `getRendererEnv()` y se omite el override MESA (`:259-264`).
- `setCustomEnv(...)` (`:285-296`): sobrescribe/add desde `<gameDir>/custom_env.txt`.
- `checkAndUsedJSPH(...)` (`:298-309`): solo para `javaVersion > 11`; usa `libjsph17` si la versión es **exactamente 17** y `libjsph21` **para cualquier otra** (incluido Java 25), y define `JSP=<nativeDir>/libjsphXX.so` solo si encuentra un `libjsphXX*` en `nativeLibraryDir`. ⚠️ **No confirmado en ejecución**: en este checkout no existe ningún `libjsph*.so` ni en `jniLibs/` ni en `assets/` (verificado con `find`), por lo que la variable `JSP` quedaría sin definir salvo aportación externa.
- `setEnv(...)` (`:311-343`): además aplica `ZALITH_VERSION_CODE` (`:333`), las claves de entorno declaradas por los loaders del JSON (`:321-328`) y finalmente `Os.setenv(..., true)` para cada entrada (`:337-342`).

---

## 4. Renderers y plugins

### 4.1 Registro central

`com/movtery/zalithlauncher/renderer/Renderers.kt` es el objeto central (`:16-39`): registra **cinco** renderers built-in (`:32-38`), mantiene una lista de compatibles filtrando por soporte Vulkan y por presencia de binario Zink (`:44-66`), detecta conflictos de `uniqueIdentifier` (`:82-92`) y hace *fallback* al primero compatible si el solicitado no sirve (`:100-110`). El contrato de cada renderer está en `renderer/RendererInterface.kt:6-40`: id, UUID, nombre, env, librerías a `dlopen`, librería GL y EGL opcional.

| Renderer (`renderer/renderers/`) | `getRendererId()` | Librería GL | Env propio |
|---|---|---|---|
| `GL4ESRenderer.kt:5-16` | `opengles2` | `libgl4es_114.so` | — |
| `VulkanZinkRenderer.kt:5-21` | `vulkan_zink` | `libOSMesa_8.so` | `MESA_GL_VERSION_OVERRIDE=4.6`, `MESA_GLSL_VERSION_OVERRIDE=460` (`:12-17`) |
| `FreedrenoRenderer.kt:5-17` | `gallium_freedreno` | `libOSMesa_8.so` | — |
| `PanfrostRenderer.kt:5-17` | `gallium_panfrost` | `libOSMesa_2300d.so` | — |
| `VirGLRenderer.kt:7-23` | `gallium_virgl` | `libOSMesa_2121.so` | `VTEST_SOCKET_NAME=<cache>/.virgl_test` |

Frente a Pojav, que ofrece `opengles2`, `vulkan_zink` y `opengles3_ltw` en `res/values/headings_array.xml` ([`pojav.md:100-111`](pojav.md)), Zalith introduce Gallium Freedreno/Panfrost/VirGL y el sistema de plugins.

### 4.2 Plugins

- `plugins/renderer/RendererPluginManager.kt:23-26` mantiene tres listas (plugins generales, APK, locales). Detecta APKs con metadato `fclPlugin` **o** `zalithRendererPlugin` (`:94-101`) y parsea `renderer` (id:glName:eglName) y `pojavEnv`, con soporte especial para `DLOPEN`, `LIB_MESA_NAME`, `MESA_LIBRARY` y `POJAV_RENDERER` (`:101-149`). Lista blanca de plugins configurables en `:82-89` (`com.bzlzhh.plugin.ngg`, `.angleless`, `com.fcl.plugin.mobileglues`).
- Plugins locales: `parseLocalPlugin` (`:175-210`) busca `libs/<abi>/` y un fichero `config` parseado con `DataInputStream.readUTF()` (`:216-222`). El comentario de formato (`:161-174`) menciona `renderer_config.json`, pero el código lee `config`: **documentación y código difieren**. `RendererConfig.kt:3-11` define `pluginVersion`, `rendererId`, `rendererDisplayName`, `glName`, `eglName`, `boatEnv`, `pojavEnv`, `dlopenList`.
- El renderer elegido de un plugin inyecta su entorno en la JVM (`JREUtils.java:238-264`) y sus librerías en `LD_LIBRARY_PATH` (`:186-190`, `:197-200`).
- drivers: `plugins/driver/DriverPluginManager.kt:31-54` registra `Turnip` por defecto desde `nativeLibraryDir` y acepta plugins FCL con metadato `fclPlugin`; su ruta se pasa como `DRIVER_PATH` (`JREUtils.java:215`).

### 4.3 Contrato C: `renderer_config.h` y ctxbridges

`03-zalith-launcher/ZalithLauncher/src/main/jni/ctxbridges/renderer_config.h:7-10` define:

| Constante | Valor | Uso |
|---|---|---|
| `RENDERER_GL4ES` | 1 | `egl_bridge.c:127,129` |
| `RENDERER_VK_ZINK` | 2 | `egl_bridge.c:133-160`; también para `gallium_freedreno` y `gallium_panfrost` (`:147-160`) |
| `RENDERER_VIRGL` | 3 | `egl_bridge.c:163-175`; `virgl_bridge.c:25,69` |
| `RENDERER_VULKAN` | 4 | `egl_bridge.c:195,240` |

El mismo fichero define `struct PotatoBridge` con `eglContext/eglDisplay/eglSurface` (`renderer_config.h:17-26`). El puente Java→C es la variable de entorno `POJAV_RENDERER` leída en `egl_bridge.c:123`; según su valor se instala la tabla de callbacks GL (`set_gl_bridge_tbl`), OSMesa (`set_osm_bridge_tbl`) o VirGL (`virglInit`, `:163-175`). `egl_bridge.c:127` usa `strncmp("opengles", …, 8)`, de modo que cualquier id `openglesN` cae en GL4ES.

`virgl_bridge.c:19-60` carga `libvirgl_test_server.so` vía `dlopen`, resuelve `vtest_main` y arranca el servidor con `--no-loop-or-fork --use-gles` (`:41`). `br_loader.c:11-48` centraliza la resolución de símbolos GL/OSMesa. `Android.mk:23,29` incluye ambos en `libpojavexec.so`.

### 4.4 Inventario de `.so` en `jniLibs/arm64-v8a/` (14 archivos)

| Biblioteca | Tamaño | Aportación |
|---|---|---|
| `libgl4es_114.so` | 2 649 480 | GL4ES 1.1.4, renderer por defecto `opengles2` |
| `libOSMesa_8.so` | 15 221 856 | OSMesa para Vulkan-Zink y Freedreno |
| `libOSMesa_2121.so` | 18 927 952 | OSMesa para VirGL |
| `libOSMesa_2300d.so` | 15 764 640 | OSMesa para Panfrost |
| `libEGL_angle.so` / `libGLESv2_angle.so` | 310 312 / 5 570 048 | ANGLE (EGL + GLESv2), usado por plugins tipo MobileGLUEs/ANGLE |
| `libshaderconv.so` | 8 017 720 | Conversión de shaders (Mesa/ANGLE) |
| `libvirgl_test_server.so` | 4 161 864 | Servidor vtest para VirGL (`virgl_bridge.c:53-55`) |
| `libvulkan_freedreno.so` | 10 394 432 | Driver Vulkan Turnip para Adreno (plugin driver por defecto) |
| `libVkLayer_khronos_timeline_semaphore.so` | 214 936 | Capa Vulkan de semáforos |
| `libimgui-javaarm64.so` | 5 002 856 | Overlay ImGui (mods / UI in-game) |
| `libjnidispatch.so` | 168 176 | JNA nativo (compartido con Pojav, mismo tamaño) |
| `libunpack200.so` | 182 864 | Descomprime los `.pack` de JRE 8 (`MultiRTUtils.java:208-224`) |
| `libc++_shared.so` | 1 014 768 | Runtime C++ para los módulos C/C++ del NDK |

**No aparecen** en Zalith arm64: `libfreetype.so`, `liblwjgl*.so`, `libopenal.so` y `libOSMesa.so` genérico, que sí están en Pojav arm64 (`02-pojav-launcher/.../jniLibs/arm64-v8a/`). Zalith los sustituye por las variantes versionadas de OSMesa y por lo que aporten los plugins. Tampoco hay `libjsph*.so` (ver §3.3).

---

## 5. Contrato de datos que StepRuntime podría adoptar en el futuro (solo descripción)

No se propone código ni integración; se describe únicamente el *shape* del contrato que Zalith/Pojav ya ejercitan y que un runtime C podría replicar:

1. **Identidad del runtime**: un nombre estable para el directorio instalado (`Internal-8/17/21/25`), un fichero de versión de *binpack* (entero o hash) y un fichero `release` con metadatos. La versión del binpack y la versión de Java son dos cosas distintas y deben almacenarse por separado.
2. **Artefacto por arquitectura**: un tarball universal (configuración, legal, clases) más un tarball binario por ABI con sufijo normalizado (`arm`, `arm64`, `x86`, `x86_64`). Debe existir una función de normalización equivalente a `Architecture.archAsInt/archAsString` para reconciliar las dos nomenclaturas observadas (`aarch64`/`arm64`, `i586`/`x86`, `amd64`/`x86_64`).
3. **Verificación**: el estado actual **no la implementa** — la descompresión es directa y el único control es el tamaño de archivo (`MultiRTUtils.java:269`). Un contrato futuro debería verificar la integridad del tarball antes de extraer y comprobar alineación de página de los `.so` resultantes. El fichero de versión escrito tras la extracción (`pojav_version`) es un *marcador de instalación*, no una firma.
4. **Selección por `javaVersion`**: leer `JAVA_VERSION` del `release` (con regla especial `1.8 → 8`), comparar con el `javaVersion.majorVersion` declarado por el JSON de Minecraft y elegir el runtime exacto o el más cercano por encima; fallar con mensaje explícito si no hay ninguno. Debe respetarse también un `OS_ARCH` compatible, no solo el número de Java.
5. **Post-preparado determinista**: tras descomprimir, las mismas operaciones idempotentes (renombrar `libfreetype.so.6`, aportar `libawt_xawt.so`, expandir `.pack` solo en Java 8) antes de marcar el runtime como listo.
6. **Configuración por entorno**: una tabla de variables (`JAVA_HOME`, `LD_LIBRARY_PATH`, `POJAV_RENDERER`/equivalente, `LIBGL_ES`, `MESA_*`, `JSP`, `TMPDIR`) con un fichero de override del usuario aplicado en último lugar. El contrato C podría corresponder a una tabla clave→valor, sin depender de Android.
7. **Renderers como datos**: un identificador estable de renderer en la capa de datos ( hoy `POJAV_RENDERER`), una librería GL asociada y una lista opcional de variables; los plugins FCL/Zalith demuestran que basta con esos tres campos para soportar backends externos.

---

## 6. Diferencias de estado: Zalith vs Pojav y consecuencias para Android 15

| Parámetro | Zalith | Pojav |
|---|---|---|
| `compileSdk` | **34** (`ZalithLauncher/build.gradle.kts:53`) | **34** (`app_pojavlauncher/build.gradle:93`) |
| `minSdk` | **26** (`…/build.gradle.kts:73`) | **21** (`…/build.gradle:116`) |
| `targetSdk` | **34** (`…/build.gradle.kts:74`) | **34** (`…/build.gradle:117`) |
| NDK | 25.2.9519653 (`:161`) | 25.2.9519653 (`:161`) |
| `APP_PLATFORM` | `android-21` (`jni/Application.mk:2`) | idéntico |
| AGP / buildTools | 8.2.2 / 34.0.0 (`:9`, `:187`) | 34.0.0 (`:192`) |
| Versión declarada | `1.4.1.4`, `versionCode 141400` (`ZalithLauncher/gradle.properties:4-5`) | fecha/hora (`build.gradle:118-119`) |
| Estado del proyecto | activo (README con CI y patrocinio, `README.md:7-9`), HEAD 2026-04 | **descontinuado** (HEAD "Discontinued", 2025-09; [`pojav.md:8-12`](pojav.md)) |

**Consecuencias para el objetivo "Android 15+ (API 35)":**

1. **Ninguno de los dos apunta a Android 15**: con `targetSdk 34`, Zalith queda fuera del requisito API 35 (lo mismo se documentó en [`zalith.md:15-16`](zalith.md) y [`pojav.md:19-20`](pojav.md)). Zalith parte de una base algo más moderna (`minSdk 26` frente a 21), lo que permite dar por supuestas APIs posteriores y simplificar un hipotético puerto, pero `targetSdk` debe subir a 35+ de todos modos.
2. **Alineación de 16 KB incompleta.** Verificación propia con `readelf -lW … | awk '/LOAD/{print $NF}'` sobre el worktree:
   - `libjvm.so` arm64: JRE 8 `p_align = 0x10000` (✅ 64 KB); JRE 17, 21 y 25 `p_align = 0x1000` (❌ 4 KB). El fin de `GNU_RELRO` de JRE 25 es `0x1174280 + 0xE8D80 = 0x125D000`, no múltiplo de `0x4000`, coincidiendo con [`zalith.md:108-115`](zalith.md).
   - `jniLibs/arm64-v8a`: `libEGL_angle.so`, `libGLESv2_angle.so`, `libimgui-javaarm64.so` están a `0x4000` (✅); `libjnidispatch.so` y `libunpack200.so` a `0x10000` (✅); los otros nueve (`libgl4es_114.so`, las tres OSMesa, `libshaderconv.so`, `libvirgl_test_server.so`, `libvulkan_freedreno.so`, `libVkLayer_khronos_timeline_semaphore.so`, `libc++_shared.so`) siguen a `0x1000` (❌).
   - Causa probable: NDK r25.2, anterior a la compatibilidad 16 KB por defecto. La solución pasa por reconstruir con NDK r28+ o `-Wl,-z,max-page-size=16384 -Wl,-z,common-page-size=16384` (ya apuntado en [`zalith.md:120-123`](zalith.md)).
3. **FGS y permisos**: ambos declaran `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_DATA_SYNC` y `FOREGROUND_SERVICE_SPECIAL_USE`, con `foregroundServiceType="dataSync"` y `"specialUse"` (Zalith `AndroidManifest.xml:19-22,119,121`; Pojav `:20-22,126,128`). Zalith añade `MANAGE_EXTERNAL_STORAGE`, `REQUEST_INSTALL_PACKAGES` y `POST_NOTIFICATIONS` (`:10-16`) y `requestLegacyExternalStorage="true"` (`:32`), además de `resizeableActivity="true"` (`:37`). Con targetSdk 35 habría que revisar el acceso a almacenamiento, los requisitos de FGS y el comportamiento edge-to-edge; **no confirmado** que ya esté adaptado.
4. **JLI dentro del proceso**: Zalith conserva el arranque del JVM en el mismo proceso vía `JLI_Launch` (`jni/jre_launcher.c`; ver §1.2). En Android 15 las restricciones de APIs no SDK y los hooks de linker (`linkerhook/linkerhook.cpp`, `driver_helper/nsbypass.c`, `bytehook`) son el punto más frágil; es una inferencia de arquitectura, no un fallo observado.
5. **Renderer**: GL4ES 1.1.4 sigue siendo el traductor por defecto (`GL4ESRenderer.kt:6,16`), pero Zalith ofrece Zink con override OpenGL 4.6 (`VulkanZinkRenderer.kt:12-17`) y plugins tipo ANGLE/MobileGLUEs, lo que da más recorrido que el `opengles2` único de Pojav.

---

## 7. Límites y pendientes

- **No se ha ejecutado la app**: todo lo relativo a `JSP`, plugins externos y comportamiento en API 35 es deducción estática del código.
- **No se encontró en estos clones** el repositorio de build de los JRE con `SOURCE=…` o el SHA `7ee336e7…`; tampoco se usó web (`websearch` fuera de servicio). Sigue abierta la pregunta de [`zalith.md:130-134`](zalith.md).
- El `git status` inconsistente del clon se documenta arriba; no se saneó porque las reglas de `StepRuntime/research/AGENTS.md:8-9,17-18` prohíben tocar los clones sin instrucción explícita.
- **No se propone ni se realiza integración con `launcher/`**; este documento es solo descripción para el futuro runtime C en `StepRuntime/`.
