# Por qué PojavLauncher es el centro de Minecraft Java en Android y cómo se encadena el ecosistema

Fecha del análisis: 2026-11-29. Alcance: solo `StepRuntime/research/`; los clones
`02-pojav-launcher/` y `03-zalith-launcher/` se han leído, **nunca modificado**.
Las rutas de las citas son relativas a `research/`. Convenio: **[V]** = verificado
en fuente citada; **[H]** = hipótesis/inferencia (no verificada directamente).

Fuentes principales: README de los clones y sus ficheros de build/código; fuentes
web solo para confirmar linaje y estado de repos no clonados
(`https://github.com/zhuowei/Boardwalk`, `https://github.com/AngelAuraMC/Amethyst-Android`,
`https://github.com/ZalithLauncher/ZalithLauncher`; webfetch, 2026-11-29).
Análisis previos que se dan por leídos: [`pojav.md`](pojav.md) y [`zalith.md`](zalith.md).

---

## 0. Tesis

PojavLauncher no es solamente "una app": es la **pila de compatibilidad de facto**
que hace que Minecraft Java corra en Android. Un fork puede cambiar la interfaz, el
gestor de versiones o los renderers, pero para arrancar el juego necesita los mismos
cuatro componentes que Pojav consolidó:

1. **JRE ARM64** empaquetado y seleccionable ([V] `02-pojav-launcher/README.md:88-90`;
   `analisis/zalith.md:33-47`).
2. **Natives parcheados** (LWJGL3/GLFW/OpenAL y hooks de carga) ([V]
   `02-pojav-launcher/jre_lwjgl3glfw/build.gradle:9-13`;
   `02-pojav-launcher/app_pojavlauncher/src/main/jni/jvm_hooks/lwjgl_dlopen_hook.c:22,42`).
3. **Entrada táctil** convertida en eventos GLFW desde JNI ([V]
   `analisis/pojav.md:93-94`; `02-pojav-launcher/app_pojavlauncher/src/main/jni/input_bridge_v3.c:53-65`).
4. **Renderer** que traduce OpenGL a lo que el móvil tiene (GL4ES/Zink/ANGLE) ([V]
   `02-pojav-launcher/app_pojavlauncher/src/main/res/values/headings_array.xml:37-41`;
   `analisis/pojav.md:100-111`).

**[H, con evidencia fuerte]** Cualquier proyecto nuevo que quiera ejecutar Minecraft
Java en ARM64 termina reimplementando — o heredando — esa pila; por eso Pojav es el
nodo central del grafo incluso estando descontinuado. La evidencia directa disponible
en este repositorio cubre dos forks (Zalith, Amethyst) y sus proveedores comunes; la
generalización a "casi cualquier proyecto" es una inferencia, no un censo.

---

## 1. Grafo de linaje verificado

```text
Boardwalk (zhuowei/Boardwalk, "not actively developed")
   │  [V] "From Boardwalk's ashes here comes PojavLauncher!"
   │      Pojav README:11 — "based on Boardwalk" README:39; Zalith README:18
   ▼
PojavLauncher (PojavLauncherTeam/PojavLauncher, DESCONTINUADO)
   │  [V] README:19: "has been discontinued ... successor ... Amethyst"
   │  [V] clone HEAD b12ad048 (2025-09-23) "Discontinued"
   ├──────────────► PojavLauncher_iOS  [V] Pojav README:13,42
   ├──────────────► Amethyst-Android  [V] fork declarado en GitHub + README:19
   │                   └──► Amethyst-iOS [V] README web (Introduction)
   │                   └──► 522 forks [V] página GitHub (fragmentación)
   └──────────────► ZalithLauncher    [V] Zalith README:14,18 ("community remake")
                       ├──► ZalithLauncher2 [V] aviso de archivo en GitHub
                       └──► 399 forks [V] página GitHub

Donantes laterales (NO son forks de Pojav):
  BoardwalkApp/boardwalk-lwjgl, boardwalk-glshim  [V] Boardwalk README web
  HMCL (código parcial en Zalith)                 [V] Zalith README:62
  Proveedores bajo PojavLauncherTeam/AngelAuraMC: openjdk-multiarch-jdk8u,
  android-openjdk-build-multiarch, lwjgl3, lwjglx, gl4es, virglrenderer,
  exp4j, portrait-sdp/ssp  [V] Pojav README:67,69,127-137; build.gradle:213-224
  MobileGlues, Krypton Wrapper, ANGLE, OpenAL-Soft/oboe/pffft, SDL3/sdl2-compat
                                               [V] Amethyst README web
```

### 1.1 Qué dice cada fuente

| Nodo | Herencia / estado citada literalmente | Fuente |
|---|---|---|
| **Boardwalk** | "a Minecraft Java Edition launcher for Android"; rama `master` usa la JVM de Android, `boardwalk-2.0` usa el port de OpenJDK; "not actively developed"; licencia Apache-2.0. Componentes derivados: `boardwalk-lwjgl`, `boardwalk-glshim`. | [V] `https://github.com/zhuowei/Boardwalk` (README y About) |
| **PojavLauncher** | "From Boardwalk's ashes here comes PojavLauncher!"; "based on Boardwalk"; lanza `rd-132211` → 1.21 snapshots, Forge/Fabric; **"has been discontinued and is no longer supported"**; sucesor = Amethyst. | [V] `02-pojav-launcher/README.md:11,19,39-42`; [V] `git -C 02-pojav-launcher log -1` → `b12ad048`, 2025-09-23, "Discontinued" |
| **Amethyst** | GitHub lo marca "forked from PojavLauncherTeam/PojavLauncher"; "based on Boardwalk and PojavLauncher"; conserva módulo `app_pojavlauncher` y rama `v3_openjdk`; alcance hasta `26.3-snapshot-1`; licencia LGPLv3. | [V] `https://github.com/AngelAuraMC/Amethyst-Android` (webfetch, 2026-11-29) |
| **ZalithLauncher** | "based on PojavLauncher"; aviso: "This project is only a **community remake**, just like PojavLauncher is developed based on Boardwalk"; GPLv3; clon HEAD `ed8a5c8` (2026-04-12). **Archivado el 11-04-2026**, deriva en ZalithLauncher2. | [V] `03-zalith-launcher/README.md:14,18,40`; [V] `git -C 03-zalith-launcher log -1`; [V] `https://github.com/ZalithLauncher/ZalithLauncher` (webfetch) |
| **HMCL** | "uses some source code" (GPL-3.0): donante de código para Zalith, **no** eslabón de la cadena Boardwalk→Pojav. | [V] `03-zalith-launcher/README.md:62` |

**[H]** No hay evidencia en los clones de que Zalith derive de Amethyst ni de que
Amethyst incorpore código de Zalith: son dos ramas hermanas de Pojav. Tampoco hay
evidencia de que ZalithLauncher2 esté clonado o auditado aquí: solo consta su
existencia como proyecto sucesor.

---

## 2. Inventario de dependencias upstream

Extraído de `02-pojav-launcher/README.md:125-138` ("Credits & Dependencies"), de
`app_pojavlauncher/build.gradle`, de `jre_lwjgl3glfw/build.gradle` y de
`app_pojavlauncher/src/main/jni/Android.mk`. La columna "irremplazable" es una
valoración técnica **[H]** salvo cuando se apoya directamente en una cita.

| Dependencia | Qué aporta (evidencia) | Por qué es irremplazable hoy |
|---|---|---|
| **OpenJDK multiarch** (`openjdk-multiarch-jdk8u`, artefacto `jre8-pojav`, CI `android-openjdk-build-multiarch`) | JVM ARM32/ARM64/x86/x86_64 para Java 8/17/21 [V] `README.md:67,88-90,130`; el JRE se elige por `release` (`JAVA_VERSION`, `OS_ARCH`) [V] `analisis/pojav.md:72-75`; Java 25.0.3 `aarch64` solo aparece en Zalith [V] `analisis/zalith.md:33-47` | Es el único linaje que entrega **JRE ya compilado para Android ARM64** con `libjvm.so`/`libjli.so`; los binpacks son "build propio" (`IMPLEMENTOR="N/A"`) [V] `analisis/zalith.md:41-43`, no hay vendor comercial equivalente citado. Sin él no hay bytecode que ejecutar. |
| **LWJGL3 fork** (`PojavLauncherTeam/lwjgl3`) + módulo `jre_lwjgl3glfw` | JARs `lwjgl*.jar` y glue GLFW empaquetados como `lwjgl-glfw-classes.jar` [V] `jre_lwjgl3glfw/build.gradle:9-13,32-33`; init de GL4ES [V] `.../org/lwjgl/opengl/PojavRendererInit.java:28-38`; parche de carga de librerías [V] `.../jvm_hooks/lwjgl_dlopen_hook.c:22,42` | Minecraft enlaza GLFW/OpenGL/OpenAL **a través de LWJGL**; el LWJGL de escritorio no sabe cargar natives desde el classloader de Android ni resolver el namespace del linker [V] `lwjgl_dlopen_hook.c:42`. No hay sustituto en el clon. |
| **LWJGLX** (`PojavLauncherTeam/lwjglx`) | Capa de compatibilidad LWJGL2 sobre LWJGL3 [V] `README.md:132`; JAR `lwjgl-lwjglx.jar` [V] `jre_lwjgl3glfw/libs/` | Las versiones ≤1.12.2 siguen llamando a la API LWJGL2 [V] `README.md:95`; sin la capa, esas versiones no arrancan. Licencia declarada como "unknown" [V] `README.md:132` → revisar antes de copiar código. |
| **GL4ES** (`PojavLauncherTeam/gl4es`, MIT) | Renderer por defecto `opengles2` = "gl4es_extra 1.1.4 with OpenGL ES 2/'3'" [V] `README.md:129`; `JREUtils.java:470-483` fija `libgl4es_114.so`; [V] `app_pojavlauncher/src/main/jniLibs/arm64-v8a/libgl4es_114.so` | Traduce las llamadas GL de Minecraft a GLES 2/3, lo único que ofrece la Surface de Android [V] `analisis/pojav.md:100-107`. Es la vía rápida por defecto; hoy no hay recreación propia equivalente en StepRuntime. |
| **Mesa 3D / OSMesa** (MIT) | Contexto GL software y puente de superficie [V] `README.md:133`; `ctxbridges/osmesa_loader.c:24` carga `libOSMesa.so.8`/`libOSMesa.so`; `ctxbridges/osm_bridge.c` en `Android.mk:26` | [H] Necesaria como *fallback* cuando no hay EGL del sistema usable y para el renderer `vulkan_zink`; Zalith multiplica variantes (`libOSMesa_8/2121/2300d.so`) [V] `03-zalith-launcher/ZalithLauncher/src/main/jniLibs/arm64-v8a/`. |
| **virglrenderer + Zink (+ Turnip en Adreno)** | Renderer `vulkan_zink` = "virglrenderer with OpenGL ES 3" [V] `headings_array.xml:39`; `MESA_LOADER_DRIVER_OVERRIDE=zink` y `POJAV_LOAD_TURNIP=1` [V] `JREUtils.java:206,243-244`; Turnip = `libvulkan_freedreno.so` [V] `.../strings.xml:322`; `egl_bridge.c:101-110` [V] `analisis/pojav.md:110-111` | Da OpenGL sobre Vulkan en GPUs sin driver GL nativo; en Snapdragon el driver libre Turnip es la única vía Vulkan probada por el proyecto. Cubre el requisito OpenGL 4.4 de Minecraft [V] `04-dificultades-android/matriz-riesgos.md:9`. |
| **ANGLE** (`libltw.so`) | Tercer renderer `opengles3_ltw` [V] `headings_array.xml:40`; `POJAVEXEC_EGL=libltw.so` [V] `JREUtils.java:217-219`; Zalith incluye `libEGL_angle.so`/`libGLESv2_angle.so` [V] `jniLibs/arm64-v8a/` | [H] Camino GLES3 alternativo cuando GL4ES o Zink fallan; Amethyst lo mantiene como dependencia declarada [V] README web. |
| **bhook / bytehook** (MIT) | Captura de `exit()` y `chmod()` [V] `README.md:135`; `com.bytedance:bytehook:1.0.9` [V] `build.gradle:226`; prefab en `Android.mk:11,48`; hooks [V] `native_hooks/exit_hook.c:8,37-63`, `stdio_is.c:128` | El JVM puede llamar `exit()` y tumbar la app sin este trap; es la pieza que permite capturar código de salida y logs. Alternativa actual (non-SDK) es frágil [V] `04-dificultades-android/android-15.md:66`. |
| **pro-grade** (Apache-2.0) | Security manager sandbox [V] `README.md:134`; `assets/components/security/pro-grade.jar` + `java_sandbox.policy` [V] `find .../assets/components`; se inyecta con `-Xbootclasspath/a` [V] `JavaGUILauncherActivity.java:369-373` | Aísla instaladores de mods no confiables que se ejecutan dentro del JRE. No hay equivalente nativo en Android en el clon. |
| **libepoxy** (MIT) | Declarada como dependencia [V] `README.md:136`, repetida por Zalith [V] `03-zalith-launcher/README.md:57` | **[H]** Rol probable: resolución/redispatch de punteros de funciones GL para la pila Mesa/GL4ES. No se localizó uso directo en el código de los clones; tratar como crédito de licencia hasta verificarlo. |
| **Caciocavallo / AWT stub** | `assets/components/caciocavallo/`, `caciocavallo17/` [V] `find .../assets/components`; puente `awt_bridge.c` y `libawt_xawt` falso [V] `Android.mk:63-87` | Necesario para que los instaladores con GUI (AWT/Cacio) funcionen sin X11 en Android [V] `README.md:91-92`. |
| **arc_dns_injector / forge_installer** | Módulos incluidos [V] `settings.gradle:21-22`; `analisis/pojav.md:28-29` | [H] Cache DNS dentro del JRE e instalación de Forge sin escritorio; piezas auxiliares del ciclo "descargar → instalar → lanzar". |
| **OpenAL / OpenAL-Soft** | Audio dentro del JRE [V] `README.md:94`; `libopenal.so` en `jniLibs/arm64-v8a/` | [H] Minecraft usa OpenAL para sonido; sin el native no hay audio. Amethyst añade OpenAL-Soft/oboe [V] README web. |
| **Soporte Android, xz, exp4j, portrait-sdp/ssp, gamepad/virtual joystick** | Dependencias de UI y utilidades [V] `build.gradle:201-226`; replicadas en Zalith [V] `ZalithLauncher/build.gradle.kts:231-267`; comentario `exp4j` [V] `build.gradle:223-224` | Capa de *launcher* (no del juego). Importantes para clonar la experiencia, **no** irremplazables para StepRuntime, que es C17 sin UI Android. |

**Licencias a respetar si se reutiliza código o binarios** [V]: Pojav LGPLv3
(`02-pojav-launcher/README.md:123`), Zalith GPLv3 (`03-zalith-launcher/README.md:40`),
Boardwalk Apache-2.0 (README web), OpenJDK GPLv2+CE, LWJGL3 BSD-3, GL4ES/Mesa/bhook/libepoxy
MIT, LWJGLX "unknown". **[H, no dictamen legal]** Heredar *patrones de diseño* no
arrastra las mismas obligaciones que copiar fuentes o distribuir `.so`; revisar caso
por caso con el owner antes de incorporar artefactos.

---

## 3. Por qué casi todo proyecto móvil de Minecraft Java acaba apoyándose en Pojav

### 3.1 Evidencia de herencia real en los clones

1. **Paquetes `net.kdt.pojavlaunch` dentro de Zalith** [V]: los layouts siguen
   referenciando las clases de Pojav — `net.kdt.pojavlaunch.customcontrols.ControlLayout`,
   `MinecraftGLSurface`, `Touchpad`, `TouchCharInput`
   (`03-zalith-launcher/ZalithLauncher/src/main/res/layout/activity_game.xml:36,41,48,57`);
   el selector de color usa `net.kdt.pojavlaunch.colorselector.*`
   (`.../res/layout/dialog_color_selector.xml:16,27,54,63`).
2. **Código Java del núcleo con el mismo paquete** [V]: `JREUtils.java`,
   `MultiRTUtils`, `CallbackBridge`, `ZipUtils`, `MinecraftDownloader`, `value/*`,
   `utils/*` siguen en `net.kdt.pojavlaunch`
   (`03-zalith-launcher/ZalithLauncher/src/main/java/net/kdt/pojavlaunch/utils/JREUtils.java:1-43`;
   `.../utils/ZipUtils.java:1`; `.../tasks/MinecraftDownloader.java:1-19`). Incluso código
   propio de Zalith importa esos paquetes
   (`.../java/com/movtery/zalithlauncher/utils/skin/SkinFileDownloader.kt:7-8`;
   `.../java/org/lwjgl/glfw/CallbackBridge.java:10-12`).
3. **Módulos compartidos** [V]: ambos repos incluyen `jre_lwjgl3glfw`
   (`02-pojav-launcher/settings.gradle:18` y `03-zalith-launcher/settings.gradle.kts:18`),
   bytehook como prefab (`Android.mk:11` en ambos), y las mismas dependencias
   `portrait-sdp`/`portrait-ssp` y el comentario de `exp4j`
   (`app_pojavlauncher/build.gradle:213-214,223-224` vs
   `ZalithLauncher/build.gradle.kts:243-244,260-261`).
4. **El `libpojavexec.so` es el mismo núcleo C** [V]: comparten
   `bigcoreaffinity.c`, `egl_bridge.c`, `gl_bridge.c`, `osm_bridge.c`, `egl_loader.c`,
   `osmesa_loader.c`, `swap_interval_no_egl.c`, `environ/environ.c`,
   `input_bridge_v3.c`, `jre_launcher.c`, `utils.c`, `stdio_is.c`
   (`02-pojav-launcher/.../jni/Android.mk:21-38` vs
   `03-zalith-launcher/ZalithLauncher/src/main/jni/Android.mk:20-36`). Zalith solo
   añade/cambia `br_loader.c`, `virgl_bridge.c`, `driver_helper` y `linkerhook`.
5. **Créditos explícitos** [V]: Zalith titula su sección "Code Libraries Used by
   PojavLauncher" y reproduce la lista completa (`03-zalith-launcher/README.md:46-58`);
   Amethyst acredita PojavLauncher en sus "Credits & Dependencies" (README web).
6. **Arquitectura idéntica** [V]: UI Android → `libpojavexec.so` (JNI) → JRE instalado
   → LWJGL3 parcheado + GL4ES/Zink/ANGLE → `net.minecraft.client.main.Main`
   (`analisis/pojav.md:33-49`); el JVM se lanza **dentro del proceso** vía `JLI_Launch`
   (`analisis/pojav.md:77-85`).

### 3.2 Interpretación

**[H, fundado en 3.1]** Pojav es la "capa de compatibilidad de facto" porque resuelve
el problema de forma integral y nadie más en el ecosistema observado ofrece un
paquete equivalente: JRE multiarquitectura + natives ya compilados + input táctil +
renderer con fallback + instaladores. Los forks compiten en **superficie** (UI,
gestor de archivos, plugins de renderer, mods — `03-zalith-launcher/README.md:23-30`;
Amethyst README web) pero **no sustituyen el núcleo**: lo conservan, renombran o
reempaquetan. Incluso el sucesor oficial mantiene el módulo `app_pojavlauncher` y la
misma cadena Boardwalk→OpenJDK→LWJGL (README web), lo que confirma que la
descontinuación del proyecto no eliminó la dependencia técnica.

---

## 4. Qué debe heredar StepRuntime y qué debe mejorar

### 4.1 Hechos verificados → heredar SÍ o SÍ (patrones, no código)

| Hecho verificado en los clones | Aplicación recomendada en StepRuntime (C17) |
|---|---|
| Binpack `universal.tar.xz` + `bin-arm64.tar.xz` + `version` + archivo `release` [V] `analisis/zalith.md:31-38,61-63` | Contrato de descarga:_manifiesto con `javaVersion`, `arch`, `sha256`, `pageSizeAligned`; descargar solo el binpack ARM64 y validar antes de arrancar [V] `04-dificultades-android/java-arm64.md:45-49`. |
| Selección del runtime por `JAVA_VERSION`/`OS_ARCH` y `findNearest...` según el JSON de Minecraft [V] `analisis/pojav.md:72-75`; `analisis/zalith.md:72` | Parser de `release` en C + comparación con `javaVersion` del JSON de versión; nada de fijar un JRE a mano. |
| Ring buffer de eventos + `pojavPumpEvents()` por frame [V] `analisis/pojav.md:93-94`; `input_bridge_v3.c:89-151` | Desacoplar hilo de UI/hilo de juego con una cola acotada y *pump* por frame; medir latencia (riesgo 11). |
| Un único `.so` C como bisagra Android↔JVM [V] `analisis/pojav.md:118`; `Android.mk:18` | Un único módulo nativo con límites claros: ventana/EGL, entrada, logs, lifecycle. |
| Configuración por variables de entorno (`POJAV_RENDERER`, `LIBGL_ES`, `POJAV_LOAD_TURNIP`) [V] `JREUtils.java:198-244`; `analisis/pojav.md:119` | Mantener un contrato de entorno documentado y validado, con override del usuario controlado (`custom_env.txt` [V] `analisis/pojav.md:69-70`). |
| Captura de stdout/stderr y trap de `exit()`/`SIGABRT` [V] `analisis/pojav.md:97-98`; `stdio_is.c:62-164`; `exit_hook.c:37-63` | Logs y diagnóstico de crash desde el primer día; imprescindible para depurar ART+JVM. |
| Renderers con detección de GPU y fallback [V] `JREUtils.java:226-244`; `headings_array.xml:37-41` | Selección automática de renderer por capacidades GLES/Vulkan con override explícito. |

### 4.2 Hechos verificados → mejorar (no copiar tal cual)

| Hecho verificado | Mejora recomendada para StepRuntime |
|---|---|
| Pojav `targetSdk 34`, `ndkVersion 25.2.9519653`, `minSdk 21` [V] `app_pojavlauncher/build.gradle:93,116-117,161`; Zalith `targetSdk 34` [V] `ZalithLauncher/build.gradle.kts:73-74,161` | Diseñar para **targetSdk ≥ 35** y NDK r28+ desde el primer `.so`; check de 16 KB en CI [V] `04-dificultades-android/android-15.md:5-36,72-78`. |
| `.so` de Zalith a `0x1000` (4 KB), incluido `libjvm.so` de Java 25 [V] `analisis/zalith.md:99-114` | Reconstruir/verificar todos los binpacks (`readelf`/`llvm-readelf`, `zipalign -c -P 16`); no reutilizar los `.so` tal cual [V] `matriz-riesgos.md:7`. |
| JLI se ejecuta en el mismo proceso [V] `analisis/pojav.md:82-85` | Aislar el JVM (`fork()+execve`) o watchdog; un crash del juego no debe tumbar el launcher [V] `matriz-riesgos.md:11`; `java-arm64.md:27-31`. |
| Hooks con bytehook/linker namespace/non-SDK [V] `Android.mk:11,48`; `exit_hook.c:47-63`; `android-15.md:66` | Sustituir hooks por APIs públicas siempre que sea posible; si no, documentar el riesgo y acotarlo [V] `matriz-riesgos.md:15`. |
| Java 25 solo en Zalith (25.0.3), Pojav se queda en 21 [V] `analisis/pojav.md:15,127`; `analisis/zalith.md:38,47` | Tomar el binpack Java 25 como **referencia de versión**, nunca como artefacto final sin reconstruir; vigilar Amethyst/Zalith2 como fuente viva [V] `java-arm64.md:49-51`. |
| Caciocavallo, arc_dns, forge_installer y UI Android son piezas Java [V] `settings.gradle:18-22`; `Android.mk:63-87` | StepRuntime es C17: reimplementar solo el contrato (descarga verificada, instalación, lanzamiento), sin arrastrar Activities ni AWT. |
| Play rechazará updates sin 16 KB desde 2027-02-01 [V] `04-dificultades-android/android-15.md:9-11` | Gate de release: ningún binario "Android 15+" sin alineación en verde [V] `matriz-riesgos.md:34-35`. |

---

## 5. Riesgo estratégico: señales a vigilar

| Señal | Evidencia | Umbral / acción recomendada |
|---|---|---|
| **Proyecto madre descontinuado** | Pojav README:19; commit `b12ad048` "Discontinued" (2025-09-23); riesgo 19 en `matriz-riesgos.md:25` | No fijar StepRuntime a Pojav como fuente de código vivo; usarlo como referencia histórica. |
| **El fork que parecía vivo también ha muerto** | Zalith archivado el 2026-04-11; sucesor ZalithLauncher2 (página GitHub, webfetch) | **[H]** `analisis/zalith.md:118` dice "fuente prioritaria de runtime", pero ese binpack pertenece a un repo archivado: tratarlo solo como *input* a reconstruir, vigilar Zalith2. |
| **Sucesor activo pero muy bifurcado** | Amethyst = fork con 522 forks y rama `v3_openjdk` (GitHub); Zalith tuvo 399 forks | Elegir **una** fuente canónica y fijar SHA del artefacto; no seguir "el fork de moda". |
| **Documentación coherente pero incompleta** | Amethyst dice soportar hasta `26.3-snapshot-1` pero su "Current Status" solo lista OpenJDK 8/17/21 (README web); Zalith sí trae Java 25 [V] `analisis/zalith.md:38` | **[H]** Posible JRE descargado dinámicamente o README desactualizado: verificar el binpack real antes de depender; no asumir que Amethyst ya entrega Java 25. |
| **Upstream móvil (API 35 / 16 KB)** | targetSdk 34 en ambos [V] `build.gradle:117`; `ZalithLauncher/build.gradle.kts:74`; alineación 4 KB [V] `analisis/zalith.md:99-106`; Play 2027-02-01 [V] `android-15.md:9-11` | Revisar `targetSdk`, `ndkVersion`, `readelf` y FGS/edge-to-edge en cada actualización de la fuente. |
| **Restricciones non-SDK** | Hooks de bytehook/linker en `native_hooks/` y `driver_helper/` [V] `Android.mk:11,48,56-59`; `android-15.md:66` | Cada update de Android puede romper el arranque; priorizar sustitución por APIs públicas. |
| **URLs y identidad de proyectos** | Amethyst mueve sus forks a `AngelAuraMC/*` (README web vs Pojav README:67,69) ; Zalith advierte de dominio `.com` falso [V] `03-zalith-launcher/README.md:19` | Verificar siempre org, rama y SHA; no confiar en buscadores ni dominios espejo. |
| **Licencias mezcladas** | LGPLv3 / GPLv3 / GPLv2+CE / "unknown" en LWJGLX [V] `README.md:123,130-132`; Zalith README:40,53 | No copiar binarios ni fuentes sin revisar licencia; documentar atribución. |
| **Cadencia de mantenimiento** | Pojav último commit "Discontinued"; Zalith último commit 2026-04-12 justo tras el archivado [V] comandos `git -C ... log -1`; Amethyst 7.575 commits y CI activa (GitHub) | Vigilar fecha de último commit, releases/CI y si el repo está archivado antes de añadir una dependencia. |

**Regla práctica** [H]: StepRuntime debe depender de *contratos* (formato de binpack,
`release`, variables de entorno, eventos de entrada), no de *repositorios*. Así un
cambio de sucesor (Pojav → Amethyst → ? , Zalith → Zalith2) no obliga a reescribir el
runtime; solo a sustituir y reverificar el artefacto.

---

## 6. Fuentes consultadas

- [V] `02-pojav-launcher/README.md` (introducción, estado, build, Credits & Dependencies).
- [V] `02-pojav-launcher/settings.gradle`, `app_pojavlauncher/build.gradle`,
  `jre_lwjgl3glfw/build.gradle`, `app_pojavlauncher/src/main/jni/Android.mk`,
  `Application.mk`, `src/main/java/net/kdt/pojavlaunch/utils/JREUtils.java`,
  `JavaGUILauncherActivity.java`, `src/main/jni/native_hooks/exit_hook.c`,
  `stdio_is.c`, `ctxbridges/osmesa_loader.c`, `res/values/headings_array.xml`.
- [V] `03-zalith-launcher/README.md`, `settings.gradle.kts`,
  `ZalithLauncher/build.gradle.kts`, `ZalithLauncher/src/main/jni/Android.mk`, layouts,
  paquetes `net.kdt.pojavlaunch` y `jniLibs/arm64-v8a/`.
- [V] Comandos de solo lectura: `git -C 02-pojav-launcher remote -v`, `git -C ...
  log -1`; `git -C 03-zalith-launcher ...`; `find ... -name Android.mk`; `ls jniLibs`.
- [V] Analíticas previas: [`pojav.md`](pojav.md), [`zalith.md`](zalith.md),
  `01-minecraft-java-x86/README.md`, `04-dificultades-android/*.md`.
- [V] Web (webfetch, 2026-11-29): `https://github.com/zhuowei/Boardwalk`,
  `https://github.com/PojavLauncherTeam/PojavLauncher` (linaje implícito),
  `https://github.com/AngelAuraMC/Amethyst-Android` (rama `v3_openjdk`),
  `https://github.com/ZalithLauncher/ZalithLauncher`.
