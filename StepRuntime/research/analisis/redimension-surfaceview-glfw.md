# Redimensionar el Surface del juego y GLFW en Android

## Resumen

El stub de GLFW de Pojav no cambia de tamaño solo porque cambie la
`SurfaceView`: `glfwCreateWindow` ignora los argumentos `width`/`height` y usa
`mGLFWWindowWidth` / `mGLFWWindowHeight`, que `pojavInit` fija **una sola vez**
leyendo el `ANativeWindow`:

```c
pojav_environ->savedWidth = ANativeWindow_getWidth(pojav_environ->pojavWindow);
pojav_environ->savedHeight = ANativeWindow_getHeight(pojav_environ->pojavWindow);
ANativeWindow_setBuffersGeometry(...);
updateMonitorSize(savedWidth, savedHeight);
```

Si la ventana de Android cambia de tamaño después de arrancar el juego (o si la
superficie nació con un tamaño menor, como ocurrió en la prueba: 854×720 dentro
de una ventana de 1600×720), el juego se queda con el viewport anterior. Pojav
lo resuelve enviando el tamaño nuevo desde la actividad.

## Cadena en Pojav

1. `MinecraftGLSurface.refreshSize()` mide la vista
   (`getWidth()`/`getHeight()`, con el factor de escala de la preferencia) y
   llama a `CallbackBridge.sendUpdateWindowSize(windowWidth, windowHeight)`.
2. `CallbackBridge.sendUpdateWindowSize` llama al nativo
   `nativeSendScreenSize(width, height)`.
3. En `input_bridge_v3.c`, `critical_send_screen_size` (o su variante
   `noncritical_send_screen_size`) guarda `savedWidth` / `savedHeight`, pone
   `monitorSizeConsumed = false` y `shouldUpdateMonitorSize = true`. No toca
   `mGLFWWindowWidth` todavía.
4. En el siguiente `glfwPollEvents`, `GLFW.glfwPollEvents` llama a
   `pojavStartPumping()`. Allí, si `shouldUpdateMonitorSize` está activo, se
   ejecuta `updateMonitorSize(savedWidth, savedHeight)`:
   `GLFW.internalChangeMonitorSize(width, height)` actualiza
   `mGLFWWindowWidth` / `mGLFWWindowHeight` y el `GLFWVidMode`.
5. `pojavPumpEvents(window)` ve `shouldUpdateMonitorSize` y llama a
   `updateWindowSize(window)`:
   `GLFW.internalWindowSizeChanged(window)` ejecuta
   `glfwSetWindowSize(window, mGLFWWindowWidth, mGLFWWindowHeight)` e invoca
   los callbacks de framebuffer y de tamaño de ventana. Minecraft reconstruye
   su framebuffer y su GUI con el tamaño nuevo.
6. `pojavStopPumping()` limpia el flag cuando el tamaño ya se consumió.

## Qué hacíamos mal en StepLauncher

- La `SurfaceView` se creaba con `MATCH_PARENT`, pero nadie enviaba el tamaño
  al motor cuando cambiaba la ventana. `pojavInit` leía el tamaño del
  `ANativeWindow` al arrancar y no volvía a consultarlo.
- En la prueba, el juego se lanzó con una superficie de 854×720 y la app pasó
  después a 1600×720. El juego siguió dibujando en 854×720; el resto de la
  pantalla se quedó sin pintar.
- Los `-Dglfwstub.windowWidth=854` y `-Dglfwstub.windowHeight=480` no eran la
  causa: el stub declara esas propiedades pero `glfwCreateWindow` no las lee;
  el tamaño real sale de `mGLFWWindowWidth` / `mGLFWWindowHeight`.

## Solución aplicada

- `CallbackBridge` (copia Dalvik que carga `libpojavexec.so`) expone
  `sendUpdateWindowSize(int width, int height)` y llama a
  `nativeSendScreenSize`.
- `MainActivity` reenvía el tamaño en `surfaceCreated` (después de registrar
  la superficie en el puente) y en `surfaceChanged` (cuando cambia la ventana,
  la rotación, el margen o el modo multiventana).
- El margen de la ventana del juego se aplica a la `SurfaceView` **antes** de
  hacerla visible. Así el `ANativeWindow` nace ya con el tamaño definitivo y
  `pojavInit` lo lee correctamente; no depende de un redimensionado posterior.
- El margen es **solo horizontal** (eje X) con un lado configurable
  (`both`/`left`/`right`); la altura se mantiene al 100 % para esquivar la
  cámara frontal/notch sin perder imagen. Se configura en
  Ajustes > Juego > Pantalla (0–64 dp) y se guarda como
  `minecraftConfig.gameMargin` + `minecraftConfig.gameMarginSide` en
  `launcher_config.json`.
- El motor ya no fija `-Dglfwstub.windowWidth/Height` a 854×480: lee el tamaño
  real del `ANativeWindow` (`GameSurfaceSize` en
  `launcher/internal/Game/Process/bridge_android.c`) y lo usa para el stub de
  GLFW y para `AWTSTUB_WIDTH/HEIGHT`. Así el splash de carga también nace a
  pantalla completa.
- El aviso `game:surface-ready` al frontend se emite **después del layout**
  (tamaño final), no en `surfaceCreated`.

## Cómo verificar

- Arrancar el juego con margen 0: debe ocupar toda la ventana (1600×720 en el
  dispositivo de prueba), no solo 854×720, y el splash de carga también.
- Poner un margen de, por ejemplo, 24 dp y elegir lado izquierdo/derecho/ambos:
  el juego debe dibujarse dentro del área con el recorte horizontal elegido y
  el launcher debe verse en la franja libre.
- Cambiar el tamaño de la ventana de la app mientras el juego corre (multiventana)
  y comprobar en el registro que llega `surfaceChanged` y que el juego se
  redimensiona sin quedarse con el viewport anterior.

## Citas

- `StepRuntime/research/02-pojav-launcher/jre_lwjgl3glfw/src/main/java/org/lwjgl/glfw/GLFW.java`
  (`glfwCreateWindow`, `internalChangeMonitorSize`, `internalWindowSizeChanged`).
- `StepRuntime/research/02-pojav-launcher/app_pojavlauncher/src/main/java/net/kdt/pojavlaunch/MinecraftGLSurface.java`
  (`refreshSize`).
- `StepRuntime/research/02-pojav-launcher/app_pojavlauncher/src/main/java/org/lwjgl/glfw/CallbackBridge.java`
  (`sendUpdateWindowSize`).
- `StepRuntime/research/02-pojav-launcher/app_pojavlauncher/src/main/jni/input_bridge_v3.c`
  (`critical_send_screen_size`, `updateMonitorSize`, `updateWindowSize`,
  `pojavStartPumping`, `pojavPumpEvents`).
- `StepRuntime/research/02-pojav-launcher/app_pojavlauncher/src/main/jni/egl_bridge.c`
  (`pojavInit`).
