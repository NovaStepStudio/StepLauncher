# PojavLauncher como núcleo de ejecución de Minecraft Java en Android — análisis profundo

> **Fuente**: clon de solo lectura `StepRuntime/research/02-pojav-launcher/`, commit
> `b12ad048157b3aa255d078c235dd4571e1900309` ("Discontinued", 2025-09-23, verificado con
> `git rev-parse HEAD` / `git log -1`). Todas las rutas de este documento son **relativas a la raíz
> de ese clon**, salvo que se indique lo contrario. Complementa a [`pojav.md`](pojav.md).
>
> **Regla aplicada**: no se ha modificado ningún archivo del clon; solo se ha escrito este documento
> dentro de `StepRuntime/research/analisis/`. No se proponen integraciones con `launcher/`.
>
> **Convención de citas**: `archivo:línea`. Cuando algo no está confirmado en el código se marca
> explícitamente como **[no confirmado]**.

---

## 1. Cadena completa de lanzamiento: de la UI a `JLI_Launch`

### 1.1 Vista general

```
Proceso Android ":launcher"                         Proceso Android ":game"
───────────────────────────────                      ──────────────────────────
MainMenuFragment (botón Jugar)
  │ ExtraCore.LAUNCH_GAME
  ▼
LauncherActivity.mLaunchGameListener
  │ MinecraftDownloader.start(...)
  ▼
ContextAwareDoneListener ──startActivity(MainActivity)──► MainActivity.onCreate
                                                          │ Surface ready → runCraft
                                                          ▼
                                                        Tools.launchMinecraft
                                                          ▼
                                                        JREUtils.launchJavaVM
                                                          ▼
                                                        VMLauncher.launchJVM (native)
                                                          ▼
                                                        jre_launcher.c → JLI_Launch("libjli.so")
                                                          ▼
                                                        JVM OpenJDK dentro del proceso :game
                                                          ▼
                                                        net.minecraft.client.main.Main
                                                        (patcheado LWJGL3 → libpojavexec.so)
```

Los procesos están declarados en `app_pojavlauncher/src/main/AndroidManifest.xml`: aplicación en
`:launcher` (`:33`), `JavaGUILauncherActivity` en `:gui_installer` (`:92`), `MainActivity` en `:game`
(`:111`) y `GameService` en `:game` (`:127`). Por tanto, el análisis previo («el JVM se crea dentro
del proceso de la app», `pojav.md:82-85`) debe **precisarse**: el JVM se crea dentro del proceso
`:game`, sin `fork()`/`exec()` del JVM, pero sí mediante arranque de una Activity en un proceso
Android distinto del launcher. El `killProcess` del proceso viejo está en
`ContextAwareDoneListener.java:50` y `Tools.java:1029-1031`.

### 1.2 Paso a paso con evidencia

| # | Capa | Método y ubicación | Qué hace |
|---|---|---|---|
| 1 | Fragmento | `MainMenuFragment.java:63` | `mPlayButton` → `ExtraCore.setValue(ExtraConstants.LAUNCH_GAME, true)`. |
| 2 | Activity launcher | `LauncherActivity.java:106-154` | `mLaunchGameListener`: comprueba tareas, perfil y cuenta; normaliza la versión con `AsyncMinecraftDownloader.normalizeVersionId` (`:128`), obtiene el `Version` de la lista (`:129`) y llama `new MinecraftDownloader().start(...)` (`:147-152`). El listener se registra en `onCreate` (`:219`). |
| 3 | Descarga | `MinecraftDownloader.java:66-86` | `start()` encola `downloadGame()` en `PojavApplication.sExecutorService` y notifica `DoneListener`. |
| 4 | Transición | `ContextAwareDoneListener.java:35-50` | Tras `ProgressKeeper.waitUntilDone`, `startActivity(Intent(MainActivity))` con `INTENT_MINECRAFT_VERSION` (`:27-32`) y cierra el proceso. |
| 5 | Activity juego | `MainActivity.java:160-163` | `Logger.begin(latestlog.txt)`; `:180-182` resuelve `Tools.getVersionInfo(version)` y activa la cola de entrada (`isInputStackCall = mVersionInfo.arguments != null`) vía `CallbackBridge.nativeSetUseInputStackQueue`. |
| 6 | Superficie | `MinecraftGLSurface.java:116-157` | `SurfaceView` (`surfaceCreated` → `JREUtils.setupBridgeWindow`, `:121`) o `TextureView` (`onSurfaceTextureAvailable`, `:148-156`). `realStart()` (`:377-403`) llama `setupBridgeWindow(surface)` (`:389`) y lanza el hilo `"JVM Main thread"` (`:391-402`) que espera al `SurfaceReadyListener`. |
| 7 | Activity juego | `MainActivity.java:207-218` | El `setSurfaceReadyListener` ejecuta `runCraft(finalVersion, mVersionInfo)` en ese hilo. |
| 8 | Activity juego | `MainActivity.java:351-372` | `runCraft`: selecciona/valida renderer (`:352-361`), calcula `requiredJavaVersion` desde `version.javaVersion.majorVersion` (`:367-368`), llama `Tools.launchMinecraft(...)` (`:369`). |
| 9 | Orquestación | `Tools.java:262-352` | `launchMinecraft`: avisos de RAM/render distance (`:264-303`), `pickRuntime` (`:306`), `getVersionInfo` (`:307`), `getMinecraftClientArgs` (`:312`), `OldVersionsUtils.selectOpenGlVersion` (`:315`), `generateLaunchClassPath` (`:318`), argumentos Cacio (`:322`), log4j (`:324-330`), `java.library.path` de natives (`:332-337`), JVM args del JSON (`:339`), `-cp` + `getLWJGL3ClassPath()` (`:340-341`), `mainClass` (`:343`) y args de cliente (`:344`); delega en `JREUtils.launchJavaVM` (`:349`). |
| 10 | JRE | `JREUtils.java:280-337` | `launchJavaVM`: ver detalle en §4.3. Punto de salida: `VMLauncher.launchJVM(userArgs.toArray(...))` (`:327`). |
| 11 | Bindings | `com/oracle/dalvik/VMLauncher.java:6` | `public static native int launchJVM(String[] args);` |
| 12 | JNI | `jni/jre_launcher.c:184-207` | `Java_com_oracle_dalvik_VMLauncher_launchJVM`: convierte `jobjectArray` a `char**` (`utils.c:16-27`), llama `launchJVM()` (`:199`), libera (`:202`). |
| 13 | JNI | `jni/jre_launcher.c:124-177` | `launchJVM`: `dlopen("libjli.so")` (`:125`), limpia señales (`:127-138`), `abort_waiter_setup()` (`:140`), `dlsym(libjli, "JLI_Launch")` (`:150-151`) y llama `pJLI_Launch(...)` (`:162-170`). Firma del typedef en `:55-66`. |
| 14 | JVM → puente | `jre_lwjgl3glfw/src/main/java/org/lwjgl/glfw/GLFW.java:522-527,598-618` | El LWJGL3 parcheado carga **de nuevo** `libpojavexec.so` y resuelve por nombre `pojavInit`, `pojavCreateContext`, `pojavSwapBuffers`, `pojavPumpEvents`, `pojavStartPumping`, `pojavStopPumping`, etc. Es el camino inverso (JVM → C). |

**Dato estructural importante**: `libpojavexec.so` se carga dos veces en el mismo proceso (desde
Dalvik en `JREUtils.java:530-534` y `CallbackBridge.java:243-247`, y desde el JVM en
`GLFW.java:524,598`). `JNI_OnLoad` se ejecuta para cada VM y las distingue comparando
`pojav_environ->dalvikJavaVMPtr` con el `JavaVM*` entrante
(`jni/input_bridge_v3.c:46-86`). El constructor `env_init()` guarda/recupera el puntero global en
la variable de entorno `POJAV_ENVIRON` (`jni/environ/environ.c:14-27`), de modo que **ambas copias
de la librería comparten el mismo `struct pojav_environ_s`**. Este es el pegamento central de toda
la arquitectura.

### 1.3 Ruta alternativa (instaladores Java / AWT)

`JavaGUILauncherActivity.java:355-383` reutiliza exactamente el mismo `JREUtils.launchJavaVM`
(`:379`) pero con `gameDirectory = null` y una lista de argumentos que incluye `-jar`
(`:364-367`) y, opcionalmente, el sandbox ProGrade (`:369-375`). Es la misma máquina, distinta
`mainClass`: no pasa por `net.minecraft.client.main.Main`.

---

## 2. Resolución del JSON de versión

### 2.1 La clase concreta no se llama `Version`

En este clon **no existe `Version.java`**. El modelo es el inner class
`JMinecraftVersionList.Version` (`JMinecraftVersionList.java:20-37`), con campos `arguments`,
`assetIndex`, `assets`, `downloads`, `inheritsFrom`, `javaVersion`, `libraries`, `mainClass`,
`minecraftArguments`, `logging`, etc. Las estructuras auxiliares:

- `JavaVersionInfo` (`JMinecraftVersionList.java:39-43`): `component`, `majorVersion`, `version`
  (este último para LabyMod 4).
- `Arguments` con `game`/`jvm` y `ArgValue{rules,value,values}` (`JMinecraftVersionList.java:57-82`).
- `DependentLibrary` (`value/DependentLibrary.java:7-11`): **solo** `rules`, `name`, `downloads`,
  `url`.
- `MinecraftLibraryArtifact` (`value/MinecraftLibraryArtifact.java:6-7`): `path`.

### 2.2 Descarga del JSON y de los recursos

| Etapa | Código | Detalle |
|---|---|---|
| Lista de versiones | `tasks/AsyncVersionList.java` (instanciada en `LauncherActivity.java:221`) | Llena `ExtraConstants.RELEASE_TABLE`. |
| Normalización | `tasks/AsyncMinecraftDownloader.java:9-24` | `latest-release`/`latest-snapshot` → id real; `getListedVersion` busca en la lista. |
| JSON de versión | `tasks/MinecraftDownloader.java:203-220` | `downloadGameJson`: metaJSON desde `verInfo.url` vía `DownloadMirror.downloadFileMirrored(DOWNLOAD_CLASS_METADATA, ...)`, con verificación SHA1 opcional (`PREF_VERIFY_MANIFEST`, `:209`). |
| Procesado | `MinecraftDownloader.java:251-282` | `downloadAndProcessMetadata`: parsea el JSON con Gson (`:256`), comprueba JRE (`:261`), descarga índice de assets (`:265-266`), client JAR (`:269-270`), librerías (`:272`), logging (`:274`) y **recursiona sobre `inheritsFrom`** (`:276-280`). |
| Ejecución de descargas | `MinecraftDownloader.java:114-142` | Pool fijo de 4 hilos con `ArrayBlockingQueue`; `DownloaderTask` (`:431-547`) valida SHA1, reintenta hashes `.sha1` de Maven (`:469-482`) y respeta `skipIfFailed`. |
| Natives | `MinecraftDownloader.java:184-201,317-323` + `tasks/NativesExtractor.java:17-78` | Descarga `.aar`, extrae solo `jni/<abi>/` (`:24`, `:44-57`), con blacklist de .so ya incluidos (`:32-42`, salvo `libjnidispatch.so`) y comparación size+CRC32 (`:91-102`). Destino: `DIR_CACHE/natives/<version>` (`MinecraftDownloader.java:191`). |

### 2.3 `arguments` frente a `minecraftArguments`

- **Cliente (1.13+)**: `Tools.java:466-519` (`getMinecraftClientArgs`). Si `versionInfo.arguments != null`, itera `arguments.game` (`:503-510`). Si `minecraftArguments != null`, **tiene prioridad** y se usa en su lugar (`:512-514`):
  ```java
  String mcArguments = versionInfo.minecraftArguments == null ?
          fromStringArray(minecraftArgs.toArray(new String[0])) : versionInfo.minecraftArguments;
  ```
  Después sustituye variables con `JSONUtils.insertJSONValueList(..., varArgMap)` (`:518`). El mapa incluye `auth_access_token`, `auth_player_name`, `auth_uuid`, `auth_xuid`, `assets_root`, `assets_index_name`, `game_directory`, `user_type`, `version_name`, `version_type`, etc. (`:487-500`). `user_type` se fuerza a `msa` para versiones ≥ 22w43a por la firma del chat (`:473-484`).
- **JVM**: `Tools.java:442-464` (`getMinecraftJVMArgs`). Solo para versiones con `inheritsFrom` y `arguments.jvm` (`:445-447`); variables: `classpath_separator`, `library_directory`, `version_name`, `natives_directory` (`:449-453`). Es el mecanismo por el que Forge 1.17+ inyecta `-Dfml...` y `--add-opens`.
- **Limitación confirmada**: ambos bucles solo aceptan elementos `instanceof String`; los objetos
  `ArgValue` con `rules`/`value`/`values` se descartan (`Tools.java:456-461` y `:503-510`, ambos con
  commentario `//TODO: implement ...`). Es decir, **Pojav no evalúa las reglas condicionales de
  `arguments`**; las condiciones `os`/`features` se ignoran. `JMinecraftVersionList.ArgValue` existe
  (`:62-81`) pero no se usa aquí.

### 2.4 `inheritsFrom`

`Tools.java:885-979` (`getVersionInfo`, con `skipInheriting`):

1. Lee `<DIR_HOME_VERSION>/<id>/<id>.json` con Gson (`:887`).
2. Si `inheritsFrom == null` o igual a `id`, aplica `preProcessLibraries` y devuelve (`:888-889`).
3. Si no, lee el JSON padre (`:894`) y copia con `insertSafety` los campos
   `assetIndex`, `assets`, `id`, `mainClass`, `minecraftArguments`, `releaseTime`, `time`, `type`
   (`:899-903`, implementación por reflexión en `:982-996`).
4. Fusiona librerías: elimina del padre las que comparte con el hijo comparando
   `group:name` (`:906-925`) y añade las del hijo (`:928-930`).
5. Concatena `arguments.game` del padre y del hijo con deduplicación de `--flag valor`
   (`:933-966`).
6. Corrige `javaVersion.majorVersion == 0` usando `version` (LabyMod 4) (`:971-974`).
7. `skipInheriting=true` se usa desde `getMinecraftJVMArgs` (`Tools.java:443`) para no volver a
   fusionar al leer los JVM args del hijo.
8. También intervene en fechas: `DateUtils.java:48-49` sigue `inheritsFrom` para obtener la fecha
   original de release.

### 2.5 Librerías y natives

- Classpath: `Tools.java:571-592` (`generateLaunchClassPath`) → `generateLibClassPath`
  (`:871-878`) → por cada `DependentLibrary`, `checkRules(lib.rules)` y
  `DIR_HOME_LIBRARY + "/" + artifactToPath(lib)`. `artifactToPath` (`:542-549`) usa
  `downloads.artifact.path` o construye la ruta Maven desde `group:name:version`. `isClientFirst =
  false` (`:571`), así que el client JAR va al final (`:587-589`).
- `checkRules` (`Tools.java:815-823`) **solo rechaza** reglas `action=allow` con `os.name=osx`;
  no implementa la semántica completa `allow`/`deny`, versiones ni `features`.
- `preProcessLibraries` (`Tools.java:825-864`) reescribe JNA → 5.13.0, oshi-core → 6.3.0 y
  asm-all → 5.0.4 para compatibilidad con el LWJGL/JRE de Pojav.
- Descarga (`MinecraftDownloader.java:325-364`): omite `org.lwjgl*` (usa los suyos, `:330`),
  trata `net.java.dev.jna:jna:` como `.aar` nativo (`:332-334`), y **salta librerías sin
  `downloads.artifact`** (`:345-350`). URL por defecto `https://libraries.minecraft.net/` (`:354`).
- **No hay campo `natives` en `DependentLibrary`** (`value/DependentLibrary.java:7-11`): el
  clasificador `natives-<os>` del JSON de Mojang no se modela. Los natives que llegan a
  `-Djava.library.path` son los del directorio `DIR_CACHE/natives/<version>` más
  `Tools.NATIVE_LIB_DIR` (`Tools.java:332-337`).
- `getLWJGL3ClassPath()` (`Tools.java:555-569`) añade todos los JAR de `<gameDir>/lwjgl3`.

### 2.6 Modloaders

`app_pojavlauncher/src/main/java/net/kdt/pojavlaunch/modloaders/`: `ForgeDownloadTask.java:15`,
`FabriclikeDownloadTask.java:19`, `OptiFineDownloadTask.java:20`, `BTADownloadTask.java:22`. Todos
implementan `Runnable` y, al terminar, generan un perfil/version JSON con `inheritsFrom` apuntando a
la versión vanilla. Ejemplo explícito: `BTADownloadTask.java:23` construye un JSON base con
`"inheritsFrom":"b1.7.3"`, `mainClass` y un `libraries[0]` con `downloads.artifact.path/url`.
La integración con el runtime ocurre porque `getVersionInfo` fusiona ese JSON con el padre (§2.4) y
`getMinecraftJVMArgs` lee `arguments.jvm` del hijo (§2.3). Las interfaces de progreso están en
`ModloaderDownloadListener.java` / `ModloaderListenerProxy.java` y los fragments en
`fragments/{Forge,Fabriclike,OptiFine,BTA}InstallFragment.java` (`createDownloadTask`).

---

## 3. Gestión del JRE

### 3.1 Descubrimiento y selección

- `multirt/MultiRTUtils.java:36-37` define los prefijos `JAVA_VERSION="` y `OS_ARCH="`.
- `MultiRTUtils.read(name)` (`:150-178`) lee `<MULTIRT_HOME>/<name>/release`; extrae `JAVA_VERSION`
  y `OS_ARCH` (`:159-160`); normaliza `1.8` → `8` (`:162-168`) y construye
  `Runtime(name, versionString, arch, javaVersion)` (`:169`). Si no hay `release`, devuelve un
  `Runtime` «roto» con `javaVersion = 0` (`Runtime.java:10-15`).
- Caché en `sCache` (`:33`, `:150-152`, `:176-177`); `forceReread` invalida (`:145-148`).
- `getExactJreName` / `getNearestJreName` (`:54-69`) usan `MathUtils.findNearestPositive`.
- `getRuntimeHome` (`:138-143`) valida que exista y que `versionString != null`.
- Instalación: `uncompressTarXZ` (`:218-254`), `unpack200` para JRE 8 (`:185-201`, ejecuta
  `./libunpack200.so -r`) y `postPrepare` (`:81-95`) renombra `libfreetype.so.6` y copia el
  `libawt_xawt.so` ficticio.
- `Tools.pickRuntime` (`Tools.java:1249-1260`): usa el runtime elegido en el perfil; si es nulo,
  tiene `javaVersion == 0` o es menor que el exigido, llama `getNearestJreName(targetJavaVersion)`.
- `MainActivity.java:367-369`: `requiredJavaVersion = 8` por defecto, o
  `version.javaVersion.majorVersion`.
- `NewJREUtil.installNewJreIfNeeded` (`NewJREUtil.java:70-137`) instala automáticamente un JRE
  empaquetado si el seleccionado no alcanza la versión; los internos son
  `JRE_17(17,"Internal-17","components/jre-new")` y `JRE_21(21,"Internal-21","components/jre-21")`
  (`:144-154`).

> Alcance real de este clon: JRE hasta **21** (`NewJREUtil.java:144-146`). El analysis previo
> (`pojav.md:16-17`) indica que la versión actual de Minecraft pediría Java 25; ese requisito no se
> puede satisfacer con los assets de este repo.

### 3.2 `relocateLibPath`

`JREUtils.java:143-170`:

1. Toma `runtime.arch` del archivo `release`; en x86 lo transforma en `i386/i486/i586` (`:145-147`).
2. Busca `jreHome/lib/<arch>` y fija `Tools.DIRNAME_HOME_JRE` (`lib/<arch>`) (`:149-154`).
3. Construye `LD_LIBRARY_PATH` (`:156-169`):
   `[FFmpeg] : <jreHome>/<dir>/jli : <jreHome>/<dir> : /system/lib64 : /vendor/lib64 :
   /vendor/lib64/hw : <NATIVE_LIB_DIR>`, con `lib` en vez de `lib64` en dispositivos 32-bit.

Nota: la variable Java `JREUtils.LD_LIBRARY_PATH` se guarda en `:169` y se reinyecta en `Os.setenv`
desde `findInLdLibPath` si `Os.getenv` la devuelve nula (`:41-59`).

### 3.3 `setJavaEnvironment`

`JREUtils.java:172-265`. Construye un `ArrayMap` y lo aplica con `Os.setenv(..., true)` (`:249-256`).
Variables relevantes, con cita:

| Variable | Valor / propósito | Línea |
|---|---|---|
| `POJAV_NATIVEDIR`, `JAVA_HOME`, `HOME`, `TMPDIR` | Rutas base | `:174-177` |
| `LIBGL_MIPMAP=3`, `LIBGL_NOERROR=1`, `LIBGL_NOINTOVLHACK=1`, `LIBGL_NORMALIZE=1` | Ajustes de GL4ES | `:178-187` |
| `LIBGL_VGPU_DUMP`, `POJAV_VSYNC_IN_ZINK`, `POJAV_EMUI_ITERATOR_MITIGATE` | Depuración / workarounds | `:189-194` |
| `LIBGL_ES` | Según `ExtraConstants.OPEN_GL_VERSION` o detección GLES (`:226-241`) | `:198,227-240` |
| `FORCE_VSYNC`, `MESA_GLSL_CACHE_DIR`, `MESA_LOADER_DRIVER_OVERRIDE=zink`, `VTEST_SOCKET_NAME` | Zink/VSync | `:200-207` |
| `LD_LIBRARY_PATH`, `PATH=<jreHome>/bin:<PATH>` | Carga nativa | `:209-210` |
| `POJAV_FFMPEG_PATH` | Plugin FFmpeg | `:211-213` |
| `POJAV_RENDERER`, `POJAVEXEC_EGL=libltw.so`, `LIBGL_ES=3` | Selección de renderer (`opengles3_ltw`) | `:215-221` |
| `POJAV_BIG_CORE_AFFINITY` | Marcador de afinidad | `:222` |
| `AWTSTUB_WIDTH/HEIGHT` | Tamaño del stub AWT | `:223-224` |
| `POJAV_LOAD_TURNIP=1` | Si GPU Adreno y no se prefiere driver del sistema | `:243-245` |
| `custom_env.txt` | **Override del usuario, se lee al final** | `:247`, `:267-279` |

`jvmLibraryPath` se calcula mirando `<jreHome>/<dir>/server/libjvm.so` y cayendo a `client`
(`:258-259`); se aplica con el nativo `setLdLibraryPath(jvmLibraryPath + ":" + LD_LIBRARY_PATH)`
(`:262`). Ese nativo (`jni/utils.c:85-105`) hace `dlopen("libdl.so")` y `dlsym` de
`android_update_LD_LIBRARY_PATH` (o `__loader_android_update_LD_LIBRARY_PATH`) — símbolo interno de
bionic, no NDK (ver §9).

### 3.4 `launchJavaVM` y carga previa de bibliotecas

`JREUtils.java:280-337`, en orden:

1. `MultiRTUtils.getRuntimeHome(runtime.name)` (`:281`).
2. `relocateLibPath` (`:283`) y `setJavaEnvironment` (`:285`).
3. `loadGraphicsLibrary()` (`:287`, detalle en §6.2) y `getJavaArgs(...)` (`:288`).
4. **Purga** de args del usuario que romperían el entorno (`:290-303`): `-Xms`, `-Xmx`, `-d32`,
   `-d64`, `-Xint`, `UseTransparentHugePages`, `UseLargePagesInMetaspace`, `UseLargePages`,
   `-Dorg.lwjgl.opengl.libname`, `-Dorg.lwjgl.freetype.libname`, `-XX:ActiveProcessorCount`.
5. Añade `-Xms/-Xmx` desde `PREF_RAM_ALLOCATION` (`:306-307`), el `libname` del renderer (`:308`),
   `-Dorg.lwjgl.freetype.libname=<NATIVE_LIB_DIR>/libfreetype.so` (`:312`) y
   `-XX:ActiveProcessorCount=<cores>` (`:315`).
6. `initJavaRuntime(runtimeHome)` (`:321`): `dlopen` de `libjli.so`, `libjvm.so`,
   `libverify.so`, `libjava.so`, `libnet.so`, `libnio.so`, `libawt.so`,
   `libawt_headless.so`, `libfreetype.so`, `libfontmanager.so`, recursivamente todos los `.so`
   del JRE (`JREUtils.java:76-95`) y `libopenal.so` (`:94`).
7. `setupExitMethod` (`:322` → `stdio_is.c:163-170`), `initializeHooks()` (`:323` →
   `native_hooks/exit_hook.c:77-86`), `chdir(gameDirectory)` (`:324` → `utils.c:119-124`).
8. `userArgs.add(0, "java")` (`:325`), `VMLauncher.launchJVM(...)` (`:327`). Tras el retorno,
   logs, diálogo de error y `Tools.fullyExit()` (`:328-336`).

`getJavaArgs` (`JREUtils.java:345-401`) añade los `-D` «sobrescribibles» si el usuario no los puso:
`-Djava.home`, `-Djava.io.tmpdir`, `-Djna.boot.library.path`, `-Duser.home`, `-Dos.name=Linux`,
`-Dos.version=Android-<release>`, `-Dpojav.path.minecraft`, `-Dglfwstub.windowWidth/Height`,
`-Dglfwstub.initEgl=false`, `-Dext.net.resolvPath`, `-Dlog4j2.formatMsgNoLookups=true`,
`-Dnet.minecraft.clientmodname`, `-Dfml.earlyprogresswindow=false`,
`-Dloader.disable_forked_guis=true` y `-Djdk.lang.Process.launchMechanism=FORK` (`:350-378`). El
parser de args de usuario es `parseJavaArguments` (`:411-456`).

---

## 4. Inventario de funciones exportadas por `libpojavexec.so` y librerías auxiliares

El build está en `jni/Android.mk`:

| Módulo | Fuentes | Línea |
|---|---|---|
| `pojavexec` | `bigcoreaffinity.c`, `egl_bridge.c`, `ctxbridges/*`, `environ/environ.c`, `jvm_hooks/*`, `input_bridge_v3.c`, `jre_launcher.c`, `utils.c`, `stdio_is.c`, `driver_helper/nsbypass.c` | `Android.mk:14-43` |
| `exithook` | `native_hooks/exit_hook.c`, `chmod_hook.c` (enlaza `bytehook` y `pojavexec`) | `Android.mk:45-52` |
| `linkerhook` | `driver_helper/hook.c` (`-z global`) | `Android.mk:55-60` |
| `pojavexec_awt` | `awt_bridge.c` | `Android.mk:62-66` |
| `awt_xawt` | `awt_xawt/xawt_fake.c` (falso `libawt_xawt` sin X11) | `Android.mk:79-87` |
| `awt_headless` | librería vacía para el linker | `Android.mk:74-77` |

`APP_PLATFORM := android-21` (`jni/Application.mk:2`). **`ADRENO_POSSIBLE` se define por
CFLAGS solo para `arm64-v8a`** (`Android.mk:40-42`): aunque en los `.c` aparece comentado
(`egl_bridge.c:100`, `nsbypass.c:33`), en ARM64 el código Turnip sí se compila.

### 4.1 JNI exportadas (`Java_*` / `JavaCritical_*`)

| Símbolo | Archivo:línea | Función |
|---|---|---|
| `Java_com_oracle_dalvik_VMLauncher_launchJVM` | `jre_launcher.c:184` | Puerta de entrada al JLI. |
| `Java_net_kdt_pojavlaunch_utils_JREUtils_setupBridgeSurfaceAWT` | `utils.c:62` | Guarda el surface AWT compartido (`long`). |
| `Java_android_view_Surface_nativeGetBridgeSurfaceAWT` | `utils.c:66` | Devuelve ese surface al JRE. |
| `Java_android_os_OpenJDKNativeRegister_nativeRegisterNatives` | `utils.c:70-83` | `dlsym(RTLD_DEFAULT, símbolo)` y ejecuta el registrador nativo del JRE. |
| `Java_net_kdt_pojavlaunch_utils_JREUtils_setLdLibraryPath` | `utils.c:85` | Actualiza `LD_LIBRARY_PATH` vía símbolo interno de bionic. |
| `Java_net_kdt_pojavlaunch_utils_JREUtils_dlopen` | `utils.c:107` | `dlopen(RTLD_GLOBAL|RTLD_LAZY)` de libs del JRE/renderer. |
| `Java_net_kdt_pojavlaunch_utils_JREUtils_chdir` | `utils.c:119` | `chdir()` al directorio del juego. |
| `Java_net_kdt_pojavlaunch_utils_JREUtils_executeBinary` | `utils.c:126-158` | `dlopen` + `dlsym("main")` y llama `main()` **en el mismo proceso** (instaladores/ffmpeg). `executeForkedBinary` está comentado (`:175-185`). |
| `Java_net_kdt_pojavlaunch_utils_JREUtils_setupBridgeWindow` | `egl_bridge.c:85-88` | `ANativeWindow_fromSurface` + `br_setup_window`. |
| `Java_net_kdt_pojavlaunch_utils_JREUtils_releaseBridgeWindow` | `egl_bridge.c:91-94` | `ANativeWindow_release`. |
| `Java_org_lwjgl_vulkan_VK_getVulkanDriverHandle` | `egl_bridge.c:240-244` | Entrega al LWJGL el handle de Vulkan/Turnip. |
| `Java_net_kdt_pojavlaunch_Logger_begin` | `stdio_is.c:62-101` | Redirige stdout/stderr a un pipe y abre `latestlog.txt`. |
| `Java_net_kdt_pojavlaunch_Logger_appendToLog` | `stdio_is.c:140-149` | Añade texto al log y al listener. |
| `Java_net_kdt_pojavlaunch_Logger_setLogListener` | `stdio_is.c:151-160` | Registra global ref del listener Java. |
| `Java_net_kdt_pojavlaunch_utils_JREUtils_setupExitMethod` | `stdio_is.c:163-170` | Guarda `Context` y `ExitActivity.showExitMessage`. |
| `Java_net_kdt_pojavlaunch_utils_JREUtils_initializeHooks` | `native_hooks/exit_hook.c:77-86` | Inicializa bytehook y `atexit(custom_atexit)`. |
| `Java_org_lwjgl_glfw_GLFW_nglfwSet{Char,CharMods,CursorEnter,CursorPos,Key,MouseButton,Scroll}Callback` | `input_bridge_v3.c:89-104` (macro `ADD_CALLBACK_WWIN`) | Captura el puntero de callback de GLFW en `pojav_environ->GLFW_invoke_*`; devuelve el anterior. |
| `Java_org_lwjgl_glfw_GLFW_nglfwGetCursorPos` / `...GetCursorPosA` / `JavaCritical_...GetCursorPosA` | `input_bridge_v3.c:198-215` | Devuelve `cursorX/cursorY` por `ByteBuffer` directo, array o puntero crítico. |
| `Java_org_lwjgl_glfw_GLFW_glfwSetCursorPos` / `JavaCritical_...glfwSetCursorPos` | `input_bridge_v3.c:217-227` | Fija la posición de cursor compartida. |
| `Java_org_lwjgl_glfw_GLFW_nglfwSetShowingWindow` | `input_bridge_v3.c:448-450` | Guarda el handle de ventana actual. |
| `Java_org_lwjgl_glfw_CallbackBridge_nativeClipboard` | `input_bridge_v3.c:253-280` | Puente de portapapeles JVM → Dalvik, con `AttachCurrentThread`. |
| `Java...CallbackBridge_nativeSetInputReady` (crítico y normal) | `input_bridge_v3.c:282-293` | Marca `isInputReady`; devuelve si se usa cola. |
| `Java...CallbackBridge_nativeSetGrabbing` | `input_bridge_v3.c:295-299` | Notifica `onGrabStateChanged` a la UI. |
| `Java...CallbackBridge_nativeEnableGamepadDirectInput` | `input_bridge_v3.c:301-306` | Activa input directo de gamepad. |
| `Java...CallbackBridge_nativeSetWindowAttrib` | `input_bridge_v3.c:452-476` | Llama a `GLFW.glfwSetWindowAttrib` en el JVM **desde el hilo de UI**. |
| `Java_org_lwjgl_glfw_GLFW_internalGetGamepadDataPointer` | `input_bridge_v3.c:543-546` | Puntero a `pojav_environ->gamepadState`. |
| `Java...CallbackBridge_nativeCreateGamepad{Button,Axis}Buffer` | `input_bridge_v3.c:548-555` | `NewDirectByteBuffer` sobre el estado del gamepad. |
| `Java_org_lwjgl_opengl_PojavRendererInit_nativeInitGl4esInternals` | `ctxbridges/gl_bridge.c:188-203` | Inyecta en GL4ES el callback `set_getmainfbsize`. |
| `JNI_OnLoad` | `input_bridge_v3.c:46-87` | Ver §5.1. (Hay otro `JNI_OnLoad` en `awt_bridge.c:35` para `pojavexec_awt`). |
| «Critical natives» de `CallbackBridge` | `input_bridge_v3.c:477-497,529-541` | Se registran dinámicamente (`RegisterNatives`) con la tabla crítica o la normal según disponibilidad; no son símbolos `Java_*` fijos. |
| Puente AWT (módulo `pojavexec_awt`) | `awt_bridge.c:53,83,127,141,158,162,166,178,190,208` | `nativeSendData`, `renderAWTScreenFrame`, `CTCClipboard.nQuery/nPutClipboardData` (dos paquetes), `CTCDesktopPeer.openFile/openUri`, `nativeClipboardReceived`, `nativeMoveWindow`. |
| Stubs AWT X11 (módulo `awt_xawt`) | `awt_xawt/xawt_fake.c:4-211` | ~26 JNI `initIDs`/GTK/UNIXToolkit no-ops para que Caciocavallo arranque sin X11 (`:161-210`). |

### 4.2 API C exportada (no JNI, consumida por LWJGL mediante punteros)

Declaradas con `EXTERNAL_API __attribute__((used))` (`egl_bridge.c:37`) o visibilidad implícita:

| Símbolo | Archivo:línea | Función |
|---|---|---|
| `pojavInit` | `egl_bridge.c:183-196` | Adjunta `JNIEnv` del JVM al hilo GLFW, configura el `ANativeWindow`, llama `pojavInitOpenGL`. |
| `pojavInitOpenGL` | `egl_bridge.c:158-179` | Selecciona renderer y tabla de callbacks. |
| `pojavTerminate` | `egl_bridge.c:62-83` | Destruye EGL surface/context/display. |
| `pojavGetCurrentContext` | `egl_bridge.c:96-98` | `br_get_current()`. |
| `pojavSetWindowHint` | `egl_bridge.c:198-214` | `GLFW_NO_API` → `RENDERER_VULKAN`. |
| `pojavSwapBuffers` / `pojavMakeCurrent` / `pojavCreateContext` / `pojavSwapInterval` | `egl_bridge.c:216-248` | Delegan en la tabla `br_*`. |
| `pojavPumpEvents` | `input_bridge_v3.c:113-151` | Descarga el ring buffer e invoca callbacks GLFW. |
| `pojavStartPumping` / `pojavStopPumping` | `input_bridge_v3.c:154-196` | Instantánea y cierre de la ventana de eventos. |
| `updateMonitorSize` / `updateWindowSize` | `input_bridge_v3.c:106-111` | Notifican tamaño al JVM vía `GLFW.internal*`. |
| `sendData` | `input_bridge_v3.c:231-243` | Productor del ring buffer. |
| `app__pojav_linkerhook_pass_handles`, `android_dlopen_ext`, `android_load_sphal_library`, `atrace_get_enabled_tags` | `driver_helper/hook.c:22,29,35,55` | Interposición del linker para Vulkan/Turnip (módulo `linkerhook`). |
| `nominal_exit` | `stdio_is.c:103-138` | Salida controlada con diálogo y `System.exit`. |
| `bigcore_set_affinity` | `bigcoreaffinity.c:20-55` | Fija el hilo al core más rápido. **[No confirmado su uso]**: no hay ninguna llamada ni consumo de `POJAV_BIG_CORE_AFFINITY` fuera de `JREUtils.java:222` en este clon (verificado con búsqueda en todo el repo): es código compilado pero inactivo. |

---

## 5. `input_bridge_v3.c`: entrada, `JNI_OnLoad`, ring buffer y `@CriticalNative`

### 5.1 `JNI_OnLoad` de doble VM

`jni/input_bridge_v3.c:46-87`:

- **Primera carga (Dalvik)**: guarda `pojav_environ->dalvikJavaVMPtr = vm` (`:50`), crea global refs
  a `org/lwjgl/glfw/CallbackBridge` (`:53`) y cached `method_accessAndroidClipboard`,
  `method_onGrabStateChanged`, `method_onDirectInputEnable` (`:54-56`), e `isUseStackQueueCall =
  JNI_FALSE` (`:57`).
- **Carga posterior (JVM)**: detecta `dalvikJavaVMPtr != vm` (`:58`), guarda
  `runtimeJavaVMPtr` (`:60`), cached la clase `org/lwjgl/glfw/GLFW` (`:63`), sus métodos
  `glfwSetWindowAttrib`, `internalWindowSizeChanged`, `internalChangeMonitorSize` (`:64-66`) y los
  **buffers directos** `keyDownBuffer` / `mouseDownBuffer` del GLFW parcheado (`:67-72`). Instala los
  tres hooks del JVM (`:73-75`): `hookExec`, `installLwjglDlopenHook`,
  `installEMUIIteratorMititgation`.
- En todas las cargas Dalvik llama `registerFunctions(env)` (`:78-83`) y devuelve
  `JNI_VERSION_1_4` (`:86`).

Los buffers directos del lado JVM se declaran en
`jre_lwjgl3glfw/.../GLFW.java:514-515` (`ByteBuffer.allocateDirect(317)` y `(8)`); el lado C escribe
en ellos directamente (`input_bridge_v3.c:388,402`). `glfwGetKey` y `glfwGetMouseButton` leen de esos
mismos buffers (`GLFW.java:1161-1167`).

### 5.2 Ring buffer

Estructuras en `jni/environ/environ.h`:

- `EVENT_WINDOW_SIZE 8000` (`:13`).
- `GLFWInputEvent {int type; int i1..i4;}` (`:15-21`). Tipos en `input_bridge_v3.c:28-33`
  (`CHAR=1000`, `CHAR_MODS=1001`, `CURSOR_ENTER=1002`, `KEY=1005`, `MOUSE_BUTTON=1006`,
  `SCROLL=1007`).
- Índices en `pojav_environ_s`: `eventCounter` atómico, `events[8000]`, `outEventIndex`,
  `outTargetIndex`, `inEventIndex`, `inEventCount` (`environ.h:41-46`).

Flujo productor/consumidor:

1. **Productor** (hilo de UI, Java → C): `sendData` (`input_bridge_v3.c:231-243`) escribe en
   `events[inEventIndex]`, avanza el índice modularmente y hace
   `atomic_fetch_add_explicit(&eventCounter, 1, memory_order_acquire)` (`:242`).
2. **Instantánea** (hilo de render): `pojavStartPumping` (`:154-178`) lee el contador con
   `memory_order_acquire` (`:155`), calcula `targetIndex = index + counter` módulo 8000 (`:158-160`)
   y cachea `inEventCount` (`:163-164`).
3. **Consumo** (hilo de render): `pojavPumpEvents(window)` (`:113-151`) recorre desde
   `outEventIndex` hasta `outTargetIndex` y llama a los punteros `GLFW_invoke_*` según `event.type`
   (`:127-143`). Antes, aplica coalescing de cursor (`:114-117`, `:167-171`) y tamaño de monitor
   (`:118-120`, `:172-177`).
4. **Cierre**: `pojavStopPumping` (`:181-196`) mueve `outEventIndex = outTargetIndex` y resta
   `inEventCount` del contador con `atomic_fetch_sub_explicit(..., memory_order_acquire)` (`:185`),
   de modo que los eventos llegados *durante* el pump no se pierdan.
5. **Disparo**: `GLFW.glfwPollEvents()` (`GLFW.java:1093-1107`) llama `StartPumping`, itera ventanas
   con `PumpEvents` y `StopPumping`, con guarda reentrante `mGLFWInputPumping` (`:1101-1106`).

**Detalle a revisar para StepRuntime**: productor y consumidor usan `memory_order_acquire` en
`atomic_fetch_add`/`atomic_fetch_sub` (`input_bridge_v3.c:242,185`) en lugar de `release`/`acq_rel`.
No se afirma aquí que sea un bug, pero conviene diseñar la sincronización propia con semántica
explícita (productor `release`, consumidor `acquire`).

### 5.3 Captura de callbacks GLFW y `@CriticalNative`

- Macro `ADD_CALLBACK_WWIN(NAME)` (`input_bridge_v3.c:89-104`) genera las siete funciones
  `Java_org_lwjgl_glfw_GLFW_nglfwSet##NAME##Callback`: guardan el puntero nativo recibido (el
  `GLFWcursorposfun` etc. de Minecraft) en `pojav_environ->GLFW_invoke_##NAME` y devuelven el
  anterior. Sin estos hooks no existe forma de entregar eventos al juego.
- `isUseStackQueueCall` se decide en `MainActivity.java:181-182`: `true` si el JSON tiene
  `arguments` (MC 1.13+). Con `true`, `critical_send_*` encola (`:308-445`); con `false`, invoca el
  callback inmediatamente (`:313,329,371,392,406,438`). Esta dualidad evita el ring buffer en
  versiones antiguas.
- Detección de `@CriticalNative`: `tryCriticalNative` (`input_bridge_v3.c:512-527`) registra un
  método de prueba en `net/kdt/pojavlaunch/CriticalNativeTest` (`CriticalNativeTest.java:9-13`), lo
  invoca con `(0,0)` y decide por los registros (`dvm_testCriticalNative`, `:502-510`). Si está
  disponible, `registerFunctions` (`:529-541`) usa `critical_fcns` (`:477-486`) —**sin `JNIEnv`,
  sin `jclass`, sin transición JNI**, "4.6x faster input" según el log (`:533`)—; si no, usa
  `noncritical_fcns` (`:488-497`).
- Sincronización UI ↔ JVM: la macro `TRY_ATTACH_ENV` (`:35-42`), `nativeSetGrabbing`
  (`:295-299`) y `nativeSetWindowAttrib` (`:452-476`) adjuntan el hilo al VM correspondiente bajo
  demanda. El comentario en `:459-465` explica por qué no se reutiliza el `JNIEnv` del hilo que
  cargó pojavexec: `nativeSetWindowAttrib` se llama desde callbacks de ciclo de vida del hilo de UI.
- Portapapeles entre VMs: `nativeClipboard` (`:253-280`) adjunta a Dalvik, convierte `jbyteArray` →
  `String` → llama `CallbackBridge.accessAndroidClipboard` (`CallbackBridge.java:120-138`) y
  convierte el resultado de vuelta con `convertStringJVM` (`utils.c:51-60`).

---

## 6. `egl_bridge.c` y `ctxbridges/*`: contrato gráfico

### 6.1 Contrato Surface → ANativeWindow → renderer

| Paso | Código |
|---|---|
| Java entrega el `Surface` | `MinecraftGLSurface.java:121/151/389` → `JREUtils.setupBridgeWindow` |
| C obtiene `ANativeWindow` | `egl_bridge.c:85-88`: `ANativeWindow_fromSurface(env, surface)` → `pojav_environ->pojavWindow`; llama `br_setup_window()`. |
| C adquiere y configura | `pojavInit` (`egl_bridge.c:183-195`): `ANativeWindow_acquire`, `getWidth/getHeight`, `setBuffersGeometry(..., AHARDWAREBUFFER_FORMAT_R8G8B8X8_UNORM)` y notifica tamaño al JVM. |
| Estructura compartida | `basic_render_window_t {char state; ANativeWindow *nativeSurface; *newNativeSurface;}` (`ctxbridges/common.h:11-15`); estados `STATE_RENDERER_ALIVE=0`, `STATE_RENDERER_NEW_WINDOW=1` (`common.h:8-9`). Es el **prefijo común** de `gl_render_window_t` (`gl_bridge.h:9-17`) y `osm_render_window_t` (`osm_bridge.h:11-19`), por eso los punteros se castea entre ellos. |
| Tabla de despacho | `ctxbridges/bridge_tbl.h:12-43`: punteros `br_init`, `br_init_context`, `br_make_current`, `br_get_current`, `br_swap_buffers`, `br_setup_window`, `br_swap_interval`; `set_gl_bridge_tbl()` (`:35-43`) y `set_osm_bridge_tbl()` (`:25-33`). |
| Cambio de Surface | `gl_setup_window` (`gl_bridge.c:174-180`) y `osm_setup_window` (`osm_bridge.c:130-136`) marcan `STATE_RENDERER_NEW_WINDOW` y guardan el nuevo `ANativeWindow`; el swap real ocurre en `gl_swap_buffers` (`gl_bridge.c:156-172`) / `osm_swap_buffers` (`osm_bridge.c:112-128`). |
| Liberación | `releaseBridgeWindow` → `ANativeWindow_release` (`egl_bridge.c:91-94`); `pojavTerminate` (`egl_bridge.c:62-83`). |

### 6.2 Selección de renderer

- Java: `headings_array.xml:37-41` define `renderer_values = {opengles2, vulkan_zink, opengles3_ltw}`.
  `Tools.getCompatibleRenderers` (`Tools.java:1364-1389`) filtra por soporte Vulkan (`:1379`),
  existencia del binario Zink (`:1380`) y GLES3 + `libltw.so` (`:1381`). `JREUtils.loadGraphicsLibrary`
  (`JREUtils.java:463-486`) mapea a `libgl4es_114.so`, `libOSMesa.so` o `libltw.so`, con fallback a
  GL4ES (`:479-484`).
- C: `pojavInitOpenGL` (`egl_bridge.c:158-179`) lee `POJAV_RENDERER` (`:165`):
  - `opengles*` → `RENDERER_GL4ES=1` (`egl_bridge.c:58`) + `set_gl_bridge_tbl()` (`:168`).
  - `vulkan_zink` → `RENDERER_VK_ZINK=2` (`:59`), `load_vulkan()`, `GALLIUM_DRIVER=zink`,
    `set_osm_bridge_tbl()` (`:169-174`).
  - `GLFW_NO_API` → `RENDERER_VULKAN=4` (`:60`, `:198-205`); `pojavCreateContext` devuelve
    directamente el `ANativeWindow` (`:225-230`).
  - `FORCE_VSYNC=true` activa `force_vsync` (`:160-162`).
- Carga dinámica: `ctxbridges/egl_loader.c:34-61` (`dlsym_EGL`) usa `POJAVEXEC_EGL` o `libEGL.so`
  y resuelve ~18 funciones vía `eglGetProcAddress`; `ctxbridges/osmesa_loader.c:23-41`
  (`dlsym_OSMesa`) usa `libOSMesa.so.8`/`libOSMesa.so`. `loader_dlopen.c:8-24` intenta el nombre
  primario y luego el secundario.
- Contexto GL (`gl_bridge.c:57-101`): config RGBA8 + depth24 + `EGL_WINDOW_BIT|EGL_PBUFFER_BIT` +
  `EGL_OPENGL_ES2_BIT` (`:60`), `eglBindAPI` desktop vs ES según
  `POJAV_RENDERER=opengles3_desktopgl` (`:80-88`), versión de contexto desde `LIBGL_ES`
  (`:90-93`). Si no hay Surface, crea un pbuffer 1×1 (`:115-120`). GL4ES recibe las dimensiones
  reales vía `set_getmainfbsize(gl4esi_get_display_dimensions)` (`gl_bridge.c:188-203`,
  helper en `:41-55`).
- Contexto OSMesa (`osm_bridge.c:27-40`): `OSMesaCreateContext_p(GL_RGBA, share)`; `osm_swap_buffers`
  hace `ANativeWindow_lock` → `OSMesaMakeCurrent` → `glFinish_p()` → `ANativeWindow_unlockAndPost`
  (`:112-128`, helper `:79-85`). Si no hay Surface usa un buffer ficticio 1×1 (`:12,42-47,65-70`).
- **Turnip/Adreno**: `load_turnip_vulkan` (`egl_bridge.c:101-133`) usa `linker_ns_load`,
  `liblinkerhook.so`, `libvulkan_freedreno.so` y guarda el loader en `VULKAN_PTR` (`:135-156`);
  activo solo si `POJAV_LOAD_TURNIP` (`:103`) y API ≥ 28 (`:142`). El soporte de namespaces está en
  `driver_helper/nsbypass.c:71-126` y el parche de `DT_SONAME` en `:128-163`. Como se indicó,
  `ADRENO_POSSIBLE` sí se define para ARM64 por `Android.mk:40-42`.
- VSync sin EGL: `ctxbridges/swap_interval_no_egl.c:226-245` replica la estructura interna de
  `ANativeWindow` (`:38-223`) y llama `setSwapInterval` directamente, solo si
  `POJAV_VSYNC_IN_ZINK` (`:227`), validando `magic` y `version` (`:231-240`).

---

## 7. Captura de logs y hooks de salida/crash

### 7.1 Logs

- `Logger.begin` (`jni/stdio_is.c:62-101`): `setvbuf(stdout, _IOLBF)`, `setvbuf(stderr, _IONBF)`
  (`:76-77`), `pipe(pfd)` + `dup2(pfd[1], 1/2)` (`:79-82`), abre `latestlog.txt` con
  `O_WRONLY|O_TRUNC` (`:86`) y lanza `logger_thread` (`:95`).
- `logger_thread` (`:40-61`): se adjunta a Dalvik, lee el pipe en bloques de 2050 bytes, llama
  `recordBuffer` y notifica `logListener.onEventLogged(String)` (`:53-57`).
- `recordBuffer` (`:31-38`): escribe y `fdatasync` en `latestlog_fd`; **filtra la línea
  `Session ID is`** (`:32`).
- `Logger.appendToLog` (`:140-149`) y `setLogListener` (`:151-160`).
- Tag por defecto `jrelog` (`jni/log.h:6-8`). `JREUtils.redirectAndPrintJRELog`
  (`JREUtils.java:97-141`) lanza `logcat -v brief -s jrelog LIBGL NativeInput` en un hilo, vuelca
  cada línea a `Logger.appendToLog` (`:118-121`) y reinicia hasta 10 veces (`:123-131`).
  `Tools.printLauncherInfo` registra versión del launcher y gráficos (`Tools.java:1033-1041`).

### 7.2 Salida y crashes

- `abort_waiter_setup` (`jre_launcher.c:92-122`): crea un pipe y un hilo; instala handler solo para
  `SIGABRT` (`:96-97`, `:115-121`); el handler escribe la señal y se bloquea (`:86-90`), el hilo
  llama `nominal_exit(signal, true)` (`:75-84`).
- Antes de `JLI_Launch`, `launchJVM` resetea **todas** las señales de `SIGHUP` a `NSIG` a `SIG_DFL`
  (con `SIG_IGN` para `SIGSEGV` por una restricción de Android, `:131-137`) para que el JVM instale
  las suyas.
- `nominal_exit` (`stdio_is.c:103-138`): adjunta al JVM, si `code != 0` llama
  `ExitActivity.showExitMessage(Context, code, is_signal)` (`:118`), libera global refs y ejecuta
  `System.exit(0)` (`:132-134`); si no puede adjuntar, `killpg(getpgrp(), SIGTERM)` (`:113`).
- Hook de `exit` con ByteHook (`native_hooks/exit_hook.c:20-43`): `custom_exit` solo guarda el
  código (`:22-26`); `atexit(custom_atexit)` dispara `nominal_exit(exit_code, false)` (`:28-34`);
  `bytehook_hook_all(NULL, "exit", ...)` (`:37`). Los hooks de `chmod`/`fchmod` que siempre
  devuelven éxito (`native_hooks/chmod_hook.c:12-32`) se instalan **solo si API < 29**
  (`exit_hook.c:39-43`).
- Hooks del lado JVM (instalados en `input_bridge_v3.c:73-75`):
  - `hookExec` (`jvm_hooks/java_exec_hooks.c:74-88`) reemplaza
    `UNIXProcess/ProcessImpl.forkAndExec`: `xdg-open` se redirige al portapapeles (`:52-55`) y
    `ffmpeg` se sustituye por `POJAV_FFMPEG_PATH` con `LD_LIBRARY_PATH`/`PATH` nuevos (`:56-69`).
    Es el soporte de `java.lang.Runtime.exec` bajo Android.
  - `installLwjglDlopenHook` (`jvm_hooks/lwjgl_dlopen_hook.c:51-66`) intercepta
    `org.lwjgl.system.linux.DynamicLinkLoader.ndlopen`: redirige `libvulkan.so` al driver propio
    (`:31-35`) y usa `dlopen` desde libpojavexec para evitar namespaces restringidos (`:37-45`).
  - `installEMUIIteratorMititgation` (`jvm_hooks/emui_iterator_fix_hook.c:29-45`) devuelve 0 en
    `SharedLibraryUtil.getLibraryPath` para evitar un hang del linker de EMUI.
- Cierre final: `Tools.fullyExit()` → `Process.killProcess(myPid())` (`Tools.java:1029-1031`).

---

## 8. Piezas indispensables para StepRuntime (priorizadas)

No se propone integración con `launcher/`: son patrones a reproducir en C dentro de `StepRuntime/`.

| Prioridad | Pieza | Evidencia | Qué reproducir |
|---|---|---|---|
| **P0** | Arranque in-process del JVM vía JLI | `jre_launcher.c:124-177,184-207` | `dlopen("libjli.so")` + `dlsym("JLI_Launch")` + `argv[0]="java"` (`JREUtils.java:325`); sin `fork/exec`. |
| **P0** | Estado global compartido entre ART y JVM | `environ.c:14-27`, `input_bridge_v3.c:46-86` | Un único `struct` de entorno, recuperado por puntero en variable de entorno; `JNI_OnLoad` distingue VM por identidad. |
| **P0** | Puente de callbacks GLFW | `input_bridge_v3.c:89-104` + `GLFW.java:572-580,598-618` | Capturar punteros de callback nativos y almacenarlos; sin esto Minecraft no recibe teclado/ratón. |
| **P0** | Ring buffer de eventos con pump por frame | `environ.h:13-21,41-46`; `input_bridge_v3.c:113-196`; `GLFW.java:1093-1107` | Productor en hilo de UI, consumidor en hilo de render, instantánea + resta diferencial. Rediseñar la ordenación de memoria. |
| **P0** | Contrato Surface → `ANativeWindow` → EGL/OSMesa | `egl_bridge.c:85-94,183-195`; `bridge_tbl.h:12-43`; `common.h:11-15` | Una tabla de funciones de renderer y un bundle con estado `ALIVE/NEW_WINDOW`; cambiar Surface sin recrear contexto. |
| **P0** | Resolución de JRE por archivo `release` | `MultiRTUtils.java:36-37,150-178`; `Runtime.java:6-9` | Leer `JAVA_VERSION`/`OS_ARCH`, normalizar `1.x`, elegir el más cercano al `javaVersion.majorVersion` del JSON. |
| **P0** | Construcción de classpath y argumentos desde el JSON | `Tools.java:442-519,571-592,871-878`; `JMinecraftVersionList.java:20-37` | `arguments.game`/`jvm` + fallback `minecraftArguments`, sustitución de variables, fusión `inheritsFrom`, `-cp`, `mainClass`. |
| **P1** | JNI crítico para entrada | `input_bridge_v3.c:477-541`; `CriticalNativeTest.java:9-13` | Registrar dinámicamente variantes `@CriticalNative` con detección en runtime. |
| **P1** | Captura de stdout/stderr y latestlog | `stdio_is.c:31-101`; `JREUtils.java:97-141` | `pipe` + `dup2` + hilo lector; imprescindible para diagnosticar crashes del JVM. |
| **P1** | Salida controlada ante `SIGABRT`/`exit` | `jre_launcher.c:75-122`; `stdio_is.c:103-138`; `exit_hook.c:16-86` | waiter de señal, conservar código de salida, mostrar error antes de `System.exit`. |
| **P1** | Purga/inyección de propiedades JVM | `JREUtils.java:290-315,345-401` | `-Dglfwstub.*`, `-Dos.name=Linux`, `-Djdk.lang.Process.launchMechanism=FORK`, `ActiveProcessorCount`. |
| **P1** | Carga dinámica de EGL/OSMesa | `egl_loader.c:34-61`; `osmesa_loader.c:23-41` | Resolver toda la API GL por `eglGetProcAddress`/`OSMesaGetProcAddress` en vez de enlazarla. |
| **P2** | Workarounds de linker | `jvm_hooks/lwjgl_dlopen_hook.c:25-66`; `emui_iterator_fix_hook.c:18-45` | Interceptar `ndlopen`/`getLibraryPath` para drivers de Vulkan. **Revisar frente a API 35 antes de copiar**. |
| **P2** | Hook de `forkAndExec` | `java_exec_hooks.c:44-88` | Necesario solo si se soporta `Runtime.exec` (xdg-open/ffmpeg). |
| **P2** | Selección y descarga de natives `.aar` | `NativesExtractor.java:17-102`; `MinecraftDownloader.java:317-323` | Extraer `jni/<abi>/` con blacklist y verificación CRC32. |
| **P3** | AWT/Caciocavallo | `awt_bridge.c`, `awt_xawt/xawt_fake.c` | Solo si StepRuntime debe ejecutar installers Java (Forge/OptiFine); **no necesario para el juego**. |
| **P3** | Afinidad de big core | `bigcoreaffinity.c:20-55` | Patrón de `sched_setaffinity` por `cpuinfo_max_freq`; en Pojav está inactivo. |

### 8.1 Lo que **no** conviene reproducir tal cual

- `checkRules` reducido a «no OSX» (`Tools.java:815-823`): implementar la semántica completa de
  reglas de Mojang.
- Ignorar `ArgValue` con `rules` en `arguments` (`Tools.java:456-461,503-510`).
- No modelar el campo `natives` (`DependentLibrary.java:7-11`).
- `memory_order_acquire` en el productor del ring buffer (`input_bridge_v3.c:242`).
- Replicar la vtable interna de `ANativeWindow` (`swap_interval_no_egl.c:38-223`) salvo que no
  exista alternativa pública.

---

## 9. Riesgos concretos frente a Android 15 (API 35)

| # | Riesgo | Evidencia | Impacto / recomendación |
|---|---|---|---|
| R1 | `targetSdkVersion 34`, no 35 | `app_pojavlauncher/build.gradle:116-117` | Pojav **no** declara compatibilidad con API 35. StepRuntime debe fijar 35 y revisar edge-to-edge, permisos de notificación y FGS. **[Confirmado por código]** |
| R2 | `.so` ARM64 a 4 KB, no 16 KB | `readelf -lW` sobre `jniLibs/arm64-v8a/*.so`: 11 de 13 tienen `LOAD ... 0x1000` (p. ej. `libOSMesa.so`, `libgl4es_114.so`, `liblwjgl.so`, `libvulkan_freedreno.so`); solo `libjnidispatch.so` y `libunpack200.so` son `0x10000`. | En dispositivos con página de 16 KB, apps que targetean 35 no pueden cargar `.so` alineados a 4 KB. StepRuntime debe recompilar **todos** sus `.so` con `-Wl,-z,max-page-size=16384`. **[Confirmado por comando local]** |
| R3 | Opt-out de pointer tagging | `AndroidManifest.xml:27` (`android:allowNativeHeapPointerTagging="false"`) | Pojav desactiva MTE/top-byte tagging. StepRuntime debe decidir explícitamente si mantiene el opt-out (y documentar por qué) con target 35. **[Confirmado]** |
| R4 | Símbolo bionic interno `android_update_LD_LIBRARY_PATH` | `jni/utils.c:85-105` (`dlopen("libdl.so")` + `dlsym`, con fallback `__loader_android_update_LD_LIBRARY_PATH`); `libdl.so` es un stub desde API 21 | Interfaz no-NDK. En API 35 el linker puede negar el símbolo. Alternativa: construir el entorno antes de `JLI_Launch` desde Java/C con `setenv` y namespaces públicos. **[Riesgo alto; el bloqueo concreto en API 35 no está confirmado en el código, requiere prueba en dispositivo]** |
| R5 | Hooks ByteHook sobre `exit`/`chmod` | `native_hooks/exit_hook.c:36-43,46-75`; `native_hooks/chmod_hook.c:17-32`; carga de `libbytehook.so` en `:47` | PLT hooking de libc es cada vez más restringido; con target 35 puede fallar. Alternativa: `sigaction` + `atexit` sin hook de `exit`. **[Riesgo alto]** |
| R6 | Evasión de namespaces del linker | `driver_helper/nsbypass.c:55-69` (busca un `BL` en el stream ARM64 y `mprotect` RWX), `:83-84` (`dlsym` de `__loader_android_create_namespace` / `__loader_android_link_namespaces`), `:92-112`, `:128-163` (parchea `DT_SONAME` por `mmap`) | Depende de símbolos `__loader_*` internos y de W+X; muy frágil en Android 15. Usa `PAGE_SIZE` (`:58,60,77`), lo cual es correcto para 16 KB, pero el `mprotect` RWX puede ser denegado. **[Confirmado el código; elfallo en API 35 no confirmado]** |
| R7 | Réplica de la vtable de `ANativeWindow` | `ctxbridges/swap_interval_no_egl.c:38-223` y validación `magic`/`version` en `:230-240`; el propio comentario advierte que está tomado de AOSP y «puede estar obsoleto» (`:13-14`) | ABI interna de SurfaceFlinger; un cambio de layout en API 35 rompe el VSync de Zink. Está tras `POJAV_VSYNC_IN_ZINK` (`:227`), por lo que no afecta por defecto. **[Confirmado]** |
| R8 | Mutación de `ApplicationInfo.nativeLibraryDir` | `PojavApplication.java:71-77` | Truco para x86 de 32 bits; propio de un campo de `ApplicationInfo` mutable. No aplica a ARM64, pero es indicativo de dependencias de implementación de Android. **[Confirmado; solo x86]** |
| R9 | JRE máximo 21 | `NewJREUtil.java:144-146` | Si StepRuntime apunta a versiones modernas de Minecraft (Java 25 según análisis previo, `pojav.md:16-17`), necesita un JRE propio; además esos `.so` también deben ser 16 KB. **[Confirmado el tope 21; el requisito 25 depende de la versión de MC]** |
| R10 | Proceso `:game` + FGS `specialUse` | `AndroidManifest.xml:107-112,127-130`; `ContextAwareDoneListener.java:50`; `Tools.java:1029-1031` | Android 15 endurece tipos de foreground service y susubtipo; hay que reverificar `PROPERTY_SPECIAL_USE_FGS_SUBTYPE` y el permiso de notificaciones (`LauncherActivity.java:197-205`). **[Código confirmado; compatibilidad API 35 no confirmada]** |
| R11 | Concurrencia dual VM / `JNIEnv` | `input_bridge_v3.c:35-42,452-476`; `awt_bridge.c:127-155` (attach/detach por llamada) | Adjuntar/desadjuntar hilos en cada callback es costoso y propenso a errores con target 35; StepRuntime debería fijar un `JNIEnv` por hilo con `AttachCurrentThread` una sola vez. **[Patrón confirmado]** |
| R12 | Corrección de argumentos/librerías | `Tools.java:456-461,503-510,815-823`; `DependentLibrary.java:7-11` | No es específico de API 35, pero es una fuente real de fallos con versiones nuevas y modloaders: reglas condicionales y `natives` se ignoran. **[Confirmado]** |
| R13 | Renderer heredado | `JREUtils.java:463-486` (GL4ES 1.1.4 por defecto), `headings_array.xml:37-41` | GL4ES 1.1.4 es un traductor antiguo; Minecraft moderno exige OpenGL superior. La vía Zink/ANGLE (`libOSMesa.so`/`libltw.so`) es la que conviene llevar a StepRuntime. **[Código confirmado; el requisito exacto de versión GL de MC no verificado en este clon]** |

### 9.1 Resumen ejecutivo de riesgos

Los tres bloqueos **duros** para API 35 son: **targetSdk 34** (R1), **alineación 4 KB de los `.so`
ARM64** (R2) y **dependencia de símbolos internos del linker/bionic** (R4, R6). Los tres **blandos**
son ByteHook (R5), la vtable de `ANativeWindow` (R7) y el JRE limitado a 21 (R9). Ninguno de los
fallos en tiempo de ejecución bajo Android 15 está confirmado empíricamente en este repositorio:
requieren prueba en dispositivo con API 35, y así se indica donde corresponde.

---

## 10. Fuentes consultadas (índice rápido)

- Build: `jni/Android.mk`, `jni/Application.mk`, `app_pojavlauncher/build.gradle`,
  `app_pojavlauncher/src/main/AndroidManifest.xml`.
- UI: `fragments/MainMenuFragment.java`, `LauncherActivity.java`, `MainActivity.java`,
  `MinecraftGLSurface.java`, `lifecycle/ContextAwareDoneListener.java`,
  `JavaGUILauncherActivity.java`.
- Lanzamiento: `Tools.java`, `utils/JREUtils.java`, `com/oracle/dalvik/VMLauncher.java`.
- JSON/descarga: `JMinecraftVersionList.java`, `value/DependentLibrary.java`,
  `value/MinecraftLibraryArtifact.java`, `tasks/MinecraftDownloader.java`,
  `tasks/AsyncMinecraftDownloader.java`, `tasks/NativesExtractor.java`,
  `utils/JSONUtils.java`, `utils/DateUtils.java`, `utils/OldVersionsUtils.java`,
  `modloaders/*`, `res/values/headings_array.xml`.
- JRE: `multirt/MultiRTUtils.java`, `multirt/Runtime.java`, `NewJREUtil.java`.
- JNI C: `jni/jre_launcher.c`, `jni/utils.c`, `jni/input_bridge_v3.c`, `jni/egl_bridge.c`,
  `jni/stdio_is.c`, `jni/environ/*`, `jni/ctxbridges/*`, `jni/jvm_hooks/*`,
  `jni/native_hooks/*`, `jni/driver_helper/*`, `jni/awt_bridge.c`, `jni/awt_xawt/xawt_fake.c`,
  `jni/bigcoreaffinity.c`, `jni/log.h`.
- Lado JVM: `jre_lwjgl3glfw/src/main/java/org/lwjgl/glfw/GLFW.java`,
  `jre_lwjgl3glfw/src/main/java/org/lwjgl/opengl/PojavRendererInit.java`.
- Comandos locales: `git rev-parse HEAD`, `readelf -lW app_pojavlauncher/src/main/jniLibs/arm64-v8a/*.so`,
  búsquedas `grep` en el clon (sin modificaciones).
