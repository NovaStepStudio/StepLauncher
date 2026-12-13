# `libwails.so` y los símbolos de `libandroid` (ANativeWindow_getWidth)

## Síntoma

Tras añadir `sr_surface_size` a `bridge_android.c`, la app crasheaba al
abrirla, antes de pintar nada:

```
java.lang.UnsatisfiedLinkError: dlopen failed: cannot locate symbol
"ANativeWindow_getWidth" referenced by ".../lib/arm64/libwails.so"
    at com.wails.app.WailsBridge.<clinit>(WailsBridge.java:82)
    at com.wails.app.MainActivity.onCreate(MainActivity.java:136)
```

El proceso se mataba solo (señal 9) y el sistema lo registraba como
`errorType=crash`.

## Causa

`libwails.so` (el binario Go de Wails) **no se enlaza con `-landroid`**. El
resto de `bridge_android.c` evita depender de `libandroid` resolviendo los
símbolos en tiempo de ejecución con `dlsym` (`pojav_environ`,
`JNI_OnLoad`, `Java_net_kdt_pojavlaunch_utils_JREUtils_setupBridgeWindow`).

La primera versión de `sr_surface_size` llamaba **directamente** a
`ANativeWindow_getWidth` / `ANativeWindow_getHeight`, que viven en
`libandroid.so`. El enlazador no los encontraba y `dlopen` fallaba al cargar
la librería.

## Solución

Se resuelven `ANativeWindow_getWidth` y `ANativeWindow_getHeight` en runtime
con `dlsym(RTLD_DEFAULT, ...)`, cacheados en variables estáticas (mismo
patrón que el resto del archivo). Si no se resuelven, `sr_surface_size`
devuelve 0 y el motor cae al tamaño por defecto (854×480), sin crashear.

## Citas

- `launcher/internal/Game/Process/bridge_android.c` (`sr_surface_size`,
  `sr_current_window`, `sr_open_pojavexec`).
- Logcat del dispositivo: `nativeloader: Load ... libwails.so ... dlopen
  failed: cannot locate symbol "ANativeWindow_getWidth"` (2026-12-02).