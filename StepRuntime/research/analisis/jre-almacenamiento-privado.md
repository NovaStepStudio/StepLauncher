# JRE en almacenamiento privado: por qué `/sdcard` no puede cargarse

## Resumen

El JRE de Android **no puede vivir en el almacenamiento compartido** (`/sdcard`,
`/storage/emulated/0`, `Android/data/...`). Aunque la app pueda leer y escribir
esos archivos, el enlazador de Android (`linker`) los rechaza al hacer `dlopen`
porque no están en las rutas permitidas del *namespace* del proceso. El error
que imprime es engañoso (`library "libjli.so" not found`), pero la advertencia
previa del linker da la causa real: `is not accessible for the namespace
"clns-9"`.

La solución es instalar el JRE bajo el directorio privado de la app
(`/data/user/0/<paquete>/...`), que sí está en `permitted_paths`.

## Síntoma observado en el dispositivo

Log del motor en un lanzamiento real (Android, paquete
`dev.github.novastepstudio.steplauncher`):

```
WARNING: linker: library "/sdcard/Android/data/dev.github.novastepstudio.steplauncher/files/.StepLauncher/runtime/pojav-android/pojav-android-jre17/lib/libjli.so" (...) needed or dlopened by "/data/app/~~.../lib/arm64/libwails.so" is not accessible for the namespace: [name="clns-9", ld_library_paths="", default_library_paths="/data/app/.../lib/arm64:...", permitted_paths="/data:/mnt/expand:/data/data/dev.github.novastepstudio.steplauncher"]
StepRuntime: linker_ns_load(/sdcard/.../lib:/sdcard/.../lib/server:/data/user/0/.../stepruntime/natives) = 1
StepRuntime: dlopen libjli.so: dlopen failed: library "libjli.so" not found
```

Fuente: `stepruntime-2026-12-01_22-53-45.jvm.log` (líneas 2 y últimas) y
`stepruntime-2026-12-01_22-53-27.jvm.log`, en los logs del dispositivo.

Hechos que se extraen de ese log:

1. El archivo **existe** y la ruta es correcta: el propio linker la imprime.
2. El namespace del proceso es `clns-9` y sus `permitted_paths` son
   `/data`, `/mnt/expand` y `/data/data/<paquete>`.
3. `/sdcard` es un montaje FUSE sobre `/storage/emulated/0` y **no** aparece en
   `permitted_paths`.
4. `linker_ns_load(...) = 1` significa que la llamada de Pojav terminó bien,
   pero esa función **solo enlaza namespaces entre sí**; no añade rutas
   prohibidas al namespace de la app.
5. `dlopen` cae al nombre corto `libjli.so` y el linker responde "not found"
   porque no puede abrir la ruta absoluta; el mensaje no distingue "no existe"
   de "no accesible".

## Por qué pasa

Android crea un *linker namespace* por proceso (y por biblioteca en algunos
casos). Cada namespace tiene una lista cerrada de directorios accesibles
(`permitted_paths`) y una lista de búsqueda (`ld_library_paths`). El namespace
de una app normal solo permite:

- `/data` (y por tanto `/data/user/0/<paquete>` y `/data/data/<paquete>`),
- `/mnt/expand` (almacenamiento adoptable),
- el directorio privado del paquete.

`/sdcard` no forma parte de esa lista. Además, el montaje de almacenamiento
compartido se hace sin permiso de ejecución (`noexec`) en la mayoría de
dispositivos, así que ni siquiera tendría sentido intentarlo. El resultado es
que **cualquier `.so` que la JVM necesite (`libjli.so`, `libjava.so`,
`libjvm.so`, `libnet.so`, `libfreetype.so`, …) falla al cargarse desde
`/sdcard`**, aunque `stat()` y `read()` funcionen.

## Cómo lo resuelve PojavLauncher

Pojav instala sus runtimes en el directorio privado de datos, no en el
almacenamiento visible:

- `Tools.java:182-183`: `DIR_DATA = ctx.getFilesDir().getParent();` y
  `MULTIRT_HOME = DIR_DATA + "/runtimes";` → `/data/user/0/<paquete>/runtimes`.
- `JREUtils.java:351`: pasa `-Djava.home=<runtimeHome>` a la JVM.
- `jre_launcher.c:124-125`: `launchJVM` hace
  `dlopen("libjli.so", RTLD_LAZY | RTLD_GLOBAL)` con el namespace ya preparado.
- `jre_launcher.c:127-137`: antes de `JLI_Launch`, resetea las señales de
  `SIGHUP` a `NSIG` a `SIG_DFL` (con `SIG_IGN` para `SIGSEGV`) para que la JVM
  instale sus propios manejadores.

Es decir: Pojav nunca depende de que `/sdcard` sea ejecutable; todo lo que se
carga con `dlopen` vive en `/data`.

## Solución aplicada en StepLauncher

- `launcher/internal/System/Utils/PrivateExec.go:98-105`: `JavaRuntimeRoot`
  devuelve, en Android, `<raíz privada>/StepLauncher/runtime`; fuera de Android
  sigue usando `<WorkDir>/runtime`.
- `launcher/internal/System/Utils/PrivateExec.go:29-86`: `PrivateExecRoot`
  resuelve `/data/user/0/<paquete>/files` (y alternativas) leyendo el paquete
  de `/proc/self/cmdline`, y descarta explícitamente `/storage/`.
- `launcher/internal/App/Engine/Engine.go:259`: el gestor de Java se construye
  con `utils.JavaRuntimeRoot(cfg.WorkDir)`, así que las instalaciones de los
  proveedores (`runtime/<proveedor>/<id>/`) también caen en la raíz privada.
- `launcher/internal/App/Engine/Java.go:140-188`: `EnsureAndroidJava` ignora un
  Java configurado que no esté dentro de la raíz privada (`InsidePrivateRoot`),
  busca una instalación de `pojav-android` ya descargada y, si no existe, la
  descarga y la selecciona como Java administrado.
- El motor (`stepruntime/natives`, `libpojavexec.so`, LWJGL) ya se desplegaba
  en la raíz privada; el único elemento que quedaba en `/sdcard` era el JRE.

Con esto, el `WorkDir` visible para el usuario (`/sdcard/.../.StepLauncher`)
sigue guardando el juego, los mods y las capturas, pero **el JRE y los `.so`
que se cargan con `dlopen` viven en `/data`**.

## Verificación esperada

En el próximo lanzamiento, el log del motor debe mostrar:

- una ruta de JRE del tipo
  `/data/user/0/dev.github.novastepstudio.steplauncher/files/StepLauncher/runtime/pojav-android/pojav-android-jre17/...`;
- ausencia de `is not accessible for the namespace "clns-9"` para los `.so` del
  JRE;
- que `StepRuntime: dlopen libjli.so` ya no devuelve error y `JLI_Launch`
  continúa (la JVM tarda más que la ventana de arranque de 2 s, o imprime su
  propio error dentro del `.jvm.log`).

## Hipótesis pendientes (sin verificar en dispositivo)

- **JLI_Launch en proceso desde Go**: el JRE se localiza con
  `GetApplicationHomeFromDll` (`src/java.base/unix/native/libjli/java_md_common.c:97-109`
  de OpenJDK 17, consultado en `openjdk/jdk17u`), que usa `dladdr` sobre
  `libjli.so`; por eso no hace falta `-Djava.home` para que el lanzador
  encuentre `libjava.so`. Queda por comprobar si los manejadores de señales de
  Go interfieren con los que instala HotSpot al crear la VM.
- **Java 8**: el comentario de `launcher/internal/Game/Process/StepRuntime.go:342-345`
  afirma que OpenJDK 8 aarch64 muere en `JNI_CreateJavaVM` por los compressed
  oops; no se ha vuelto a probar en esta sesión. La ruta Android usa JRE 17.
- **`libvulkan_freedreno.so`**: el log muestra que no se puede precargar porque
  depende de `libcutils.so`, que no está en el namespace. No afecta al perfil
  GL4ES (`opengles2`), que es el que se usa por defecto.
