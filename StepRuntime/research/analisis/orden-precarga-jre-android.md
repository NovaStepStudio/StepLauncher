# Orden de precarga del JRE en Android: `libnet.so` y el namespace `clns-N`

## Resumen

Con el JRE 17 de Pojav ya instalado en la carpeta privada, la JVM arranca y
GL4ES se inicializa, pero Minecraft muere al cargar `libnio.so`:

```
java.lang.UnsatisfiedLinkError: .../lib/libnio.so: dlopen failed:
library "libnet.so" not found: needed by .../lib/libnio.so in namespace clns-9
```

No falta ningún archivo: `libnet.so` está en la misma carpeta que `libnio.so`.
El fallo es de **orden de precarga**. `libjava.so` se intentaba antes de que
`libjvm.so` (que vive en `lib/server`) estuviera cargado; al fallar
`libjava.so`, fallaban también `libnet.so` y `libnio.so` en cadena.

## Dependencias reales (`readelf -d`)

| Biblioteca | `NEEDED` |
|---|---|
| `libjava.so` | `libjvm.so`, `libdl.so`, `libc.so` |
| `libnet.so` | `libjvm.so`, `libjava.so`, `libdl.so`, `libc.so` |
| `libnio.so` | `libjava.so`, `libnet.so`, `libdl.so`, `libc.so` |
| `libawt.so` | `libjvm.so`, `libjava.so`, `libm.so`, … |
| `libfontmanager.so` | `libfreetype.so`, `libawt.so`, `libawt_headless.so`, `libjava.so`, `libjvm.so`, … |

## Evidencia en el dispositivo

El registro del juego (`logs/game/StepLauncher-1.8.9-…log`) mostraba la
precarga en este orden:

```
StepRuntime: AVISO: android_update_LD_LIBRARY_PATH no disponible
StepRuntime: base cargada libjli.so
StepRuntime: base cargada libjsig.so
StepRuntime: base cargada libfreetype.so
StepRuntime: base cargada libjvm.so
StepRuntime: NO se pudo precargar libnet.so: … library "libjava.so" not found …
StepRuntime: precargada libjava.so
StepRuntime: NO se pudo precargar libnio.so: … library "libnet.so" not found …
StepRuntime: linker_ns_load(…) = 1
```

`libjava.so` se cargó **después** de `libnet.so`; el intento de `libnet.so` ya
había fallado y nadie lo reintentó. `linker_ns_load` no arregla esto: crea el
namespace `pojav-driver` para el renderer, no añade el JRE al namespace de la
app (`clns-N`).

## Segundo fallo (binpack OpenJDK de Zalith): `libc++_shared.so`

Con OpenJDK 17/21/25 de Zalith el patrón cambia. El log de 1.7.10 muestra
(`logs/game/StepLauncher-1.7.10-2026-12-02.log`):

```
StepRuntime: AVISO: android_update_LD_LIBRARY_PATH no disponible
StepRuntime: NO se pudo precargar libjava.so: ... library "libc++_shared.so" not found ...
StepRuntime: NO se pudo precargar libnet.so:  ... library "libc++_shared.so" not found ...
StepRuntime: NO se pudo precargar libnio.so:  ... library "libc++_shared.so" not found ...
StepRuntime: NO se pudo precargar libjli.so:  ... library "libc++_shared.so" not found ...
StepRuntime: precargada libc++_shared.so   ← demasiado tarde, desde natives
...
java.lang.UnsatisfiedLinkError: .../libnio.so: dlopen failed:
library "libnet.so" not found: needed by .../libnio.so in namespace clns-9
```

Los `.so` del binpack de Zalith tienen `NEEDED libc++_shared.so` (el JRE de
Pojav no); `readelf -d` del `bin-arm64.tar.xz` de `jre-25` lo confirma. Esa
biblioteca vive en `stepruntime/natives`, no en `runtime/.../lib`, y se cargaba
al final de la precarga: todos los intentos del JRE fallaban antes y no se
reintentaban. El error final de `libnet` es solo el último eslabón.

**Corrección**: `sr_preload_cxx_runtime` carga `libc++_shared.so` **antes** de
`libpojavexec` y de cualquier `.so` del JRE; `libc++_shared.so` encabeza también
`sr_preload_priority`. Además, la preparación se recuerda por ruta
(`sr_environment_matches`) y no con un booleano, para que cambiar de Java tras
un intento fallido vuelva a precargar el conjunto correcto.

## Tercer detalle: `libvulkan_freedreno.so`

El motor intenta precargar `libvulkan_freedreno.so` y falla porque necesita
`libcutils.so`, que no está en el namespace de la app. Es ruido de diagnóstico:
el renderer por defecto es GL4ES y no usa esa biblioteca. No bloquea el
arranque.

## Solución

Precargar en el orden de Pojav (`JREUtils.initJavaRuntime`), con
`libc++_shared` delante, y buscar cada biblioteca en **todas** las carpetas del
JRE antes de pasar a la siguiente:

`libc++_shared` → `libjli` → `libjvm` → `libverify` → `libjava` → `libnet` →
`libnio` → `libawt` → `libawt_headless` → `libfreetype` → `libfontmanager` →
resto.

El código está en `launcher/internal/Game/Process/jvm_launcher_android.go`
(`sr_preload_cxx_runtime` + `sr_preload_priority` + `sr_load_in_dirs`).
`libjvm.so` está en `lib/server`, así que recorrer carpeta por carpeta no sirve:
hay que agotar las rutas para cada nombre.

## Cómo verificar

- `StepRuntime: base cargada libc++_shared.so`, `libjvm.so`, `libjava.so`,
  `libnet.so` y `libnio.so` antes de `JLI_Launch`.
- El juego pasa de `net.minecraft.client.main.Main` y ya no muestra
  `library "libc++_shared.so" not found` ni `library "libnet.so" not found`.
