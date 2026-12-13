# StepRuntime

> **Motor de ejecución en C para Minecraft: Java Edition en Android ARM64 (Android 15+).**
> Su objetivo final es que `launcher/` (el launcher Go/Wails del monorepo) pueda
> ejecutar Minecraft en un dispositivo Android.
>
> 🔴 **ESTRICTO: este motor SOLO funciona para Android (ARM64, API 35+).**
> En escritorio (Windows/macOS/Linux) **no se aplica**: el launcher lanza Java
> directamente y StepRuntime nunca se activa.
>
> La integración con `launcher/` ya está implementada para Android mediante un
> ejecutable CLI y un binding Go. El motor aún no gestiona por sí solo descargas
> ni el ciclo completo del JRE: esa es la fase siguiente.

---

## 1. Estado

| Elemento | Estado |
|---|---|
| Esqueleto C (Makefile, `include/`, `src/`) | ✅ Funcional |
| Investigación (Minecraft Java / Pojav / Zalith / Android 15) | ✅ Documentada |
| Informes de los agentes de investigación | ✅ En `research/analisis/` |
| JAR de LWJGL de Pojav vendorizados + hashes | ✅ 11/11 verificados |
| CLI `stepruntime` (`version`, `probe`, `verify`, `launch`) | ✅ Funcional |
| Binding Go + enganche en el spawn del launcher (Android) | ✅ Implementado |
| Parser de manifiesto y JSON de versión en C | ⬜ Pendiente |
| Descargador verificado + caché | ⬜ Pendiente |
| Validador de alineación 16 KB del JRE en el motor | ⬜ Pendiente |
| Motor completo (JRE + natives + bridges) | 🔄 En curso |
| Activación en escritorio | ⛔ No aplica, prohibida |

## 2. Visión

StepRuntime no reescribe Minecraft. Es la **capa de ejecución**: resuelve la
versión, descarga y verifica los archivos, elige un JRE ARM64 y un juego de
natives compatibles, crea la superficie gráfica, traduce la entrada táctil y
recoge logs/crashes. El valor propio está en el **orquestar con contratos
explícitos y compatibles con Android 15+**.

PojavLauncher es la pieza central del ecosistema: Boardwalk → Pojav → Zalith /
Amethyst. Casi todo proyecto que ejecuta Minecraft Java en móvil hereda su
modelo (JRE multiarch, LWJGL parcheado, bridge de input, renderers). Zalith
aporta el eslabón que Pojav no tiene: **Java 25.0.3 ARM64** para las versiones
actuales de Minecraft. **Ambos repos están cerrados** (Pojav descontinuado,
Zalith archivado en abril de 2026), así que se estudian como contratos, no como
fuentes vivas: antes de depender de artefactos hay que verificar Amethyst y
ZalithLauncher2. Ver:

- [`research/analisis/ecosistema-pojav.md`](research/analisis/ecosistema-pojav.md)
- [`research/analisis/pojav-profundo.md`](research/analisis/pojav-profundo.md)
- [`research/analisis/zalith-profundo.md`](research/analisis/zalith-profundo.md)

### Relación con `launcher/` (planificada, no implementada)

```
[ launcher/ ANDROID  Go + Wails ]
        │  LaunchProcessForRuntime()  (solo runtime.GOOS == "android")
        ▼
[ StepRuntime CLI  C ]  verifica JAR → fusiona classpath → execv
        │
        ├── JAR de LWJGL tomados de Pojav (runtime/lwjgl)
        ├── natives del JRE (LD_LIBRARY_PATH)
        └── JVM → Minecraft Java (mismo PID, mismo log, mismos eventos)
```

En **escritorio** este bloque no existe: `LaunchProcessForRuntime` llama directamente
a `LaunchProcess`, igual que antes de la integración.

## 3. Qué NO es StepRuntime

- No es un fork de Pojav ni de Zalith (sus repos se leen, no se editan).
- No es una reimplementación del cliente Minecraft.
- No es una UI de launcher ni un paquete Wails.
- No es un puente, binding ni dependencia de `launcher/` (todavía).

## 4. Restricción técnica principal: Android 15+

Requisito del proyecto: **Android 15 (API 35) en adelante, ARM64**.

- Todo `.so` debe estar alineado a **16 KB**: NDK r28+ o
  `-Wl,-z,max-page-size=16384 -Wl,-z,common-page-size=16384`.
- Verificado: **128 de 132 `.so`** de los binpacks JRE de Zalith no cumplen 16 KB
  (incluido `libjvm.so` de Java 25); solo 3 de 14 `.so` de `jniLibs` pasan →
  **no se pueden usar tal cual**. Ver
  [`research/analisis/auditoria-android15.md`](research/analisis/auditoria-android15.md).
- Google Play rechaza actualizaciones sin soporte 16 KB desde el 1 de febrero
  de 2027.
- También aplican: `targetSdk ≥ 35`, foreground services bien tipados,
  edge-to-edge, foco de audio y restricciones de non-SDK APIs.

Detalle y checklist: [`research/04-dificultades-android/android-15.md`](research/04-dificultades-android/android-15.md)
y [`research/analisis/auditoria-android15.md`](research/analisis/auditoria-android15.md).

## 5. Estructura

```
StepRuntime/
├── AGENTS.md                    Reglas para IAs (visión + prohibición de integración)
├── README.md                    Este archivo
├── Makefile                     make / make run / make clean
├── .gitignore
├── include/stepruntime.h        Identidad y versión
├── src/main.c                   Punto de entrada mínimo
└── research/
    ├── README.md                Índice de investigación y hallazgos clave
    ├── AGENTS.md                Reglas de la zona de investigación
    ├── 01-minecraft-java-x86/   Arranque de MC Java y responsabilidades/dificultad
    ├── 02-pojav-launcher/       Clon de Pojav (solo lectura)
    ├── 03-zalith-launcher/      Clon de Zalith (solo lectura)
    ├── 04-dificultades-android/ 9 documentos + matriz de riesgos
    └── analisis/                Informes: Pojav, Zalith, ecosistema y auditoría 16 KB
```

## 6. Construcción

Requisitos verificados en este entorno: **GCC 16.2.1** y **GNU Make 4.4.1**
(no hay CMake instalado). Todo se ejecuta dentro de `StepRuntime/`:

```sh
make        # compila build/stepruntime
make run    # compila y ejecuta
make clean  # borra build/
```

Esto construye únicamente el esqueleto actual; **no compila ningún motor**.

## 7. Investigación

Índice general: [`research/README.md`](research/README.md).

| Tema | Documento |
|---|---|
| Arranque de Minecraft Java y responsabilidades | [`01-minecraft-java-x86/`](research/01-minecraft-java-x86/) |
| Comunicación interna de Pojav | [`research/analisis/pojav.md`](research/analisis/pojav.md) |
| Proveedores de Java ARM64 de Zalith | [`research/analisis/zalith.md`](research/analisis/zalith.md) |
| Dificultades en Android | [`research/04-dificultades-android/`](research/04-dificultades-android/) |

### Hallazgos que condicionan el diseño

1. Pojav: descontinuado, Java 21 como máximo, `targetSdk 34`, JLI dentro del
   mismo proceso, input por ring buffer nativo.
2. Zalith: hereda Pojav y añade `Internal-25` (OpenJDK 25.0.3 `aarch64`) en
   binpacks `universal` + `bin-arm64`; no es un proveedor comercial
   (`IMPLEMENTOR="N/A"`).
3. Ninguno de los dos es Android 15-ready: `targetSdk 34` y `.so` a 4 KB.
4. Pojav descarta las reglas condicionales del JSON y prioriza
   `minecraftArguments`; Zalith no verifica checksum de sus binpacks.
   StepRuntime debe resolver ambas cosas correctamente en C.
5. La ruta viable es integrar el stack existente y reconstruirlo con 16 KB,
   no reescribir el juego.

## 8. Decisiones técnicas

| Decisión | Razón | Estado |
|---|---|---|
| C17 + Make | Runtime nativo, control de memoria y bajo nivel; sin CMake en el entorno | ✅ |
| Pojav como referencia arquitectónica | Capa de compatibilidad de facto en Android | ✅ Documentado |
| Zalith como fuente de JRE 25 ARM64 | Único con 25.0.3 `aarch64` entre los clones | ✅ Documentado |
| Reconstruir `.so` con NDK r28+ | Requisito Android 15 / Play | ✅ Planificado |
| No reimplementar Minecraft | Coste extremo, sin beneficio | ✅ Decidido |
| Conectar con `launcher/` | Depende de contrato y autorización | ⛔ Diferido |

## 9. Hoja de ruta

1. **Fase 0 — investigación** ✅
2. **Fase 1 — contratos de datos** (binpack, JRE, renderer, input): documentar.
3. **Fase 2 — prototipo C**: manifiesto, JSON de versión, SHA, caché, validador ELF.
4. **Fase 3 — motor**: arranque controlado de JRE/natives, bridges, logs.
5. **Fase 4 — integración con `launcher/`**: **solo con permiso explícito y como
   tarea separada**; no se empieza aquí.

## 10. Convenciones y aislamiento

- Español en documentación y comentarios.
- C17 con `-Wall -Wextra -Wpedantic`; sin warnings nuevos.
- Cambios solo dentro de `StepRuntime/`; clones y `launcher/` en solo lectura.
- Sin secretos, sin estilos/formatos nuevos, sin borrados sin permiso.
- Prohibidos `git reset`, `git clean` y `git checkout .` para "limpiar errores".

La guía operativa completa está en [`AGENTS.md`](AGENTS.md).

## 11. Integración con `launcher/` (solo Android)

### Contrato del CLI

```sh
stepruntime version
stepruntime probe  [--jars-dir DIR]
stepruntime verify [--jars-dir DIR]
stepruntime launch --java RUTA --jars-dir DIR --classpath CP --main-class CLASE \
  [--jvm-arg ARG]... [--game-arg ARG]... [--work-dir DIR] [--native-dir DIR] \
  [--cache-dir DIR] [--renderer auto|gles2|gles3|zink|freedreno|panfrost|virgl] \
  [--classes-jar JAR] [--force-vsync] [--dry-run] [--skip-verify]
```

El intérprete:

1. Valida que Java sea ejecutable, que el classpath y la clase principal no
   estén vacíos, y los 11 JAR por SHA-256.
2. Sustituye `-cp` por el classpath del launcher **más los JAR de Pojav** y, si
   se da `--classes-jar`, antepone las clases GLFW parcheadas.
3. Anexa `--native-dir` a `-Djava.library.path` (ahí viven GL4ES/Zink/OpenAL).
4. Aplica el perfil gráfico de Android y limpia las variables de Mesa/NVIDIA
   que StepLauncher usa en escritorio (`DRI_PRIME`, `__NV_PRIME_RENDER_OFFLOAD`,
   `LIBGL_ALWAYS_SOFTWARE`, …).
5. En escritorio entra en `--work-dir` y ejecuta `execv(java, argv)`.

**En Android se usa otro camino** (comprobado en dispositivo): `execve()` de un
binario en el directorio de datos está bloqueado aunque el modo sea `755` y el
ELF sea PIE. El launcher llama a una capa cgo que hace `fork()` y, en el hijo,
`dlopen("libjli.so")` + `JLI_Launch` dentro del proceso, igual que Pojav. El
hijo hereda el PID y redirige stdout/stderr al log del juego, así que
`waitForExit`, `KillTree` y los eventos siguen intactos. La lógica de classpath
y entorno gráfico del CLI se replicó en `internal/Game/Process/StepRuntime.go`.

`--dry-run` imprime la orden final y el entorno gráfico sin ejecutar nada.

### Registro interno del motor

StepRuntime deja un rastro propio, separado del log del juego. Cada línea lleva
timestamp UTC, nivel, módulo y PID:

```
2026-11-29T21:30:02.766Z [INFO ] [launch] pid=7327 classpath ampliado con 11 JAR de Pojav
2026-11-29T21:30:02.767Z [DEBUG] [graphics] pid=7327 fijando POJAV_RENDERER=vulkan_zink
```

Se registra: arranque y todos los `argv` recibidos, cada opción parseada, la
validación de Java, cada JAR comprobado con su hash esperado y obtenido, el
classpath final, cada argumento JVM y de juego, el `argv` final, cada variable
de entorno fijada o limpiada, el perfil gráfico elegido, el `chdir`, el `execv`
y su errno si falla, y el código de salida.

Las líneas van **siempre a stderr** (el launcher las mete en el log en vivo del
juego) y, cuando se pasa `--log-file RUTA`, también a ese archivo. En Android el
launcher usa `<WorkDir>/stepruntime/stepruntime.log`.

### El trabajo pesado: OpenGL → Android

Minecraft llama a **OpenGL de escritorio** vía LWJGL; Android ofrece GLES/EGL y
Vulkan. El módulo `src/graphics.c` ya selecciona el traductor y fija el entorno:

| Perfil | Traductor | Variables principales |
|---|---|---|
| `gles2` (por defecto) | GL4ES 1.1.4 | `POJAV_RENDERER=opengles2`, `LIBGL_ES=2` |
| `gles3` | ANGLE | `POJAV_RENDERER=opengles3_ltw`, `POJAVEXEC_EGL=libltw.so` |
| `zink` | Mesa Zink (Vulkan) | `MESA_LOADER_DRIVER_OVERRIDE=zink`, `LIBGL_ES=3` |
| `freedreno` | Turnip (Adreno) | `POJAV_LOAD_TURNIP=1` |
| `panfrost` | Mesa Panfrost | `GALLIUM_DRIVER=panfrost` |
| `virgl` | VirGL | `VTEST_SOCKET_NAME=<cache>/.virgl_test` |

**Pendiente real**: el puente nativo `Surface → ANativeWindow → EGL` y los
callbacks de GLFW (el `libpojavexec.so` de Pojav hace esto con JNI). El CLI
prepara todo el entorno y el classpath, pero ese puente nativo aún no existe en
StepRuntime. Es el siguiente bloque de trabajo.

### Java

La respuesta a "qué Java se necesita y quién lo provee" está en
[`runtime/JAVA.md`](runtime/JAVA.md): OpenJDK multiarch (IMPLEMENTOR=N/A),
binpack `Internal-25` = Java 25.0.3 aarch64 para Minecraft 26.1+.

### Archivos del launcher involucrados

- `internal/Game/Process/StepRuntime.go`: resuelve rutas, detecta disponibilidad
  y contiene `LaunchProcessForRuntime`.
- `internal/Game/Launcher.go`: un único cambio, la llamada al spawn pasa por
  `LaunchProcessForRuntime(..., adv.RuntimeDir)`.
- `internal/App/Services/stepruntime.go`: servicio Wails con `Info()` e
  `IsEnabled()`; no hace I/O de red ni mantiene bloqueos.
- `main.go`: registro del servicio junto a los otros diez.

### Despliegue en Android

El motor espera estos archivos bajo el directorio de trabajo del launcher:

```
<WorkDir>/stepruntime/stepruntime     ejecutable arm64
<WorkDir>/stepruntime/lwjgl/*.jar     los 11 JAR + SHA256SUMS
<WorkDir>/stepruntime/natives/        bibliotecas nativas (LD_LIBRARY_PATH)
```

Si falta el ejecutable o el manifiesto, o si la plataforma no es Android, se
usa el lanzamiento directo de Java. **No hay activación desktop.**

⚠️ **Almacenamiento compartido sin `exec`**: comprobado en un dispositivo real
con `/storage/emulated/0/Download/Apk/Step`: chmod no basta, `fork/exec` devuelve
`permission denied`. El launcher copia el JRE a un directorio privado ejecutable
antes de lanzarlo (`internal/Game/Launch/Stage.go`).

### Contenido ya empaquetado en el APK

`launcher/internal/App/Services/stepruntime_assets/` se embebe en el binario Go
(`go:embed`) y se extrae al arrancar en Android a `<privado>/StepLauncher/stepruntime/`:

- `bin/arm64/stepruntime`: este CLI compilado con NDK r26d (estático).
- `lwjgl/`: los 11 JAR de Pojav + `SHA256SUMS`.
- `classes/pojav-patched.jar`: GLFW/CallbackBridge/GLFWNativeEGL y el shim `android/util` (ArrayMap y compañía) compilados con `javac 21 --release 8` (29 clases, bytecode Java 8, compatible con el JRE 17 de Pojav y con OpenJDK 8).
- `classes/exit-guard.jar`: `steplauncher.runtime.ExitGuard`, un SecurityManager mínimo compilado desde `StepRuntime/java/ExitGuard` que evita que el `System.exit()` de Minecraft cierre toda la app.
- `natives/`: GL4ES, ANGLE, Turnip, `libpojavexec.so` (puente JNI) y auxiliares.
- `MANIFEST.json`: procedencia y límites.

El classpath anteponía las clases parcheadas y `lwjglx` al de Mojang, para que
las versiones antiguas con LWJGL 2 (p. ej. 1.7.10) usen el stack de LWJGL 3.

La JVM se lanza dentro del proceso de la app para compartir la SurfaceView. Por
eso `ExitGuard` viaja en el bootclasspath: si Minecraft llama a `System.exit()`
al cerrar o al crashear, la JVM termina de forma ordenada y el proceso del
launcher sigue vivo para volver al menú. Antes de crear la JVM,
`WarmStepRuntimeJava` precarga en paralelo con la extracción de nativos
`libpojavexec`, `libjli` y las dependencias del JRE.

**Límite real**: el puente `Surface → ANativeWindow/EGL` ya está implementado y
la SurfaceView se entrega antes de arrancar la JVM; queda validar el arranque
de todas las versiones compatibles (1.12.2, 1.7.10 y 1.4.5) en dispositivo real.

### Verificación realizada

- `make` compila el núcleo y el CLI sin warnings.
- `make verify-jars` y `stepruntime verify`: 11/11 hashes correctos.
- `stepruntime probe`: 11/11 JAR presentes.
- `stepruntime launch` con un JVM falso: exit code propagado y classpath
  fusionado con los 11 JAR.
- `go build ./...` en `launcher/`: correcto.
- Compilación cruzada de los paquetes tocados con `GOOS=android GOARCH=arm64`:
  correcta.
- Falta verificación en dispositivo Android real (sin dispositivo 16 KB en este
  entorno), así como el empaquetado del ejecutable en el APK.
