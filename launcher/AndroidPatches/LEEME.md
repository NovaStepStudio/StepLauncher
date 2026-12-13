# Copia de seguridad de los cambios propios del launcher Android

Estos archivos **no los genera Wails**: son cambios nuestros sobre el proyecto
Android que Wails crea en `build/android/`. Wails no versiona el proyecto
generado como plantilla reutilizable, así que al volver a ejecutar

```bash
wails3 task android:package
```

(o cualquier tarea que regenere `build/android/`) **estos cambios se pierden**.
Si eso pasa, el APK compila, pero:

- StepRuntime deja de poder dibujar Minecraft en la ventana del launcher y de
  comunicarse con el juego (los Java de `app/src/main/java/`).
- La app vuelve a abrirse en vertical, con el icono «W» de Wails y el tema
  azulado de la plantilla en vez del de StepLauncher (`AndroidManifest.xml` y
  `app/src/main/res/`).

## Qué contiene

| Archivo | Qué añade |
|---|---|
| `app/src/main/java/com/wails/app/MainActivity.java` | `SurfaceView` del juego, `setupGameSurface`, `showGameSurface`/`hideGameSurface`, `deliverGameSurface` con reintentos y emisión de `game:surface-ready` / `game:surface-error`. Aplica el margen en dp antes de mostrar la superficie y reenvía el tamaño al motor en `surfaceChanged`. |
| `app/src/main/java/com/wails/app/WailsBridge.java` | Nativo `nativeGameSurface(Surface)`, `setGameSurface(Surface)` y `emitEvent(String, String)`. |
| `app/src/main/java/com/wails/app/WailsJSBridge.java` | `showGameSurface()`, `showGameSurfaceWithMargin(int)` y `hideGameSurface()` expuestos a JavaScript. |
| `app/src/main/java/org/lwjgl/glfw/CallbackBridge.java` | Copia Dalvik de la clase que `libpojavexec.so` necesita en `JNI_OnLoad` (métodos `accessAndroidClipboard`, `onGrabStateChanged`, `onDirectInputEnable`, `sendUpdateWindowSize` y los ocho nativos registrados). Además enruta el ratón y el tamaño al puente SDL3 cuando el marcador `sdl.enabled` existe. |
| `app/src/main/java/org/libsdl/app/*.java` | Puente SDL3 (Amethyst, licencia zlib) adaptado a StepLauncher: `MainActivity.setupSdlIfNeeded()` inicializa `SDL`/`SDLSurface` antes de que arranque la JVM en 26.3+. Sin estos archivos esa versión no abre ventana. |
| `app/src/main/AndroidManifest.xml` | Identidad Android de StepLauncher: `screenOrientation="sensorLandscape"`, `configChanges` ampliado, `allowNativeHeapPointerTagging="false"`, tema `Theme.StepLauncher` y consulta de `ACTION_SEND`. |
| `app/src/main/res/values/strings.xml` | Nombre visible de la app: «StepLauncher». |
| `app/src/main/res/values/colors.xml` | Paleta del launcher (`wails_background` #0A0A0B, `wails_blue` #5AA9E6). |
| `app/src/main/res/values/themes.xml` | `Theme.StepLauncher` (mismo aspecto que `Theme.WailsApp`, con el nombre de la app). |
| `app/src/main/res/mipmap-*` | Icono de StepLauncher en todas las densidades, con `ic_launcher_foreground` e iconos adaptativos (`mipmap-anydpi-v26`). |
| `app/src/main/res/xml/file_paths.xml` | Expone la carpeta externa de la app (`Android/data/<id>/files`) a `FileProvider` para compartir registros. |

## Margen de la ventana del juego y tamaño del Surface

- `MainActivity.showGameSurface(int marginDp)` aplica el margen a la
  `SurfaceView` **antes** de hacerla visible: el `ANativeWindow` nace con el
  tamaño definitivo y `pojavInit` lo lee una sola vez al crear la ventana.
- `surfaceChanged` reenvía el tamaño al motor con
  `CallbackBridge.sendUpdateWindowSize(width, height)`. Es el mismo camino que
  usa Pojav en `MinecraftGLSurface.refreshSize()`: el nativo
  `nativeSendScreenSize` marca `shouldUpdateMonitorSize` y
  `pojavPumpEvents` llama a `GLFW.internalWindowSizeChanged`, que actualiza
  `glfwSetWindowSize` y los callbacks de framebuffer.
- El margen se configura en Ajustes > Juego > Pantalla > **Margen de la
  pantalla** (0–64 dp). El valor se guarda en `launcher_config.json`
  (`minecraftConfig.gameMargin`) y el frontend lo pasa a
  `wails.showGameSurfaceWithMargin(marginDp)` antes de lanzar el juego.

## Manifiesto: identidad y orientación de StepLauncher

`build/android/app/src/main/AndroidManifest.xml` es el manifiesto de la plantilla
de Wails y no trae nada de StepLauncher. Debe quedar así:

```xml
<application
    android:allowBackup="true"
    android:allowNativeHeapPointerTagging="false"
    android:icon="@mipmap/ic_launcher"
    android:roundIcon="@mipmap/ic_launcher_round"
    android:theme="@style/Theme.StepLauncher"
    ...>

    <activity
        android:name=".MainActivity"
        android:screenOrientation="sensorLandscape"
        android:configChanges="orientation|screenSize|screenLayout|smallestScreenSize|keyboardHidden|uiMode|density|fontScale"
        ...>
```

- `screenOrientation="sensorLandscape"`: sin esto la app se abre en vertical.
- `allowNativeHeapPointerTagging="false"`: sin él, Android 16 activa el *heap
  pointer tagging* y el JRE de Pojav muere en `free()` con
  `Pointer tag for 0x… was truncated`. Pojav lo desactiva igual en su manifiesto.
- `theme="@style/Theme.StepLauncher"`: el tema de la plantilla se llama
  `Theme.WailsApp`; el de la app es `Theme.StepLauncher` (definido en
  `res/values/themes.xml`).

Comprobaciones:

```bash
grep -E "screenOrientation|allowNativeHeapPointerTagging|Theme.StepLauncher" \
  build/android/app/src/main/AndroidManifest.xml
```

## Recursos: icono, tema y colores

`build/android/app/src/main/res/` también se regenera con la «W» de Wails. Tras
regenerar hay que restaurar:

- `values/strings.xml` → `app_name` = `StepLauncher`.
- `values/colors.xml` → `wails_background` #0A0A0B, `wails_blue` #5AA9E6,
  `wails_blue_dark` #3A7FB5.
- `values/themes.xml` → `Theme.StepLauncher`.
- `mipmap-*` → iconos de StepLauncher (`ic_launcher`, `ic_launcher_round`,
  `ic_launcher_foreground` y los adaptativos de `mipmap-anydpi-v26`).
- `xml/file_paths.xml` → ruta `external-files-path` del almacenamiento externo.

Los `mipmap-anydpi-v26/*.xml` de esta copia son XML de texto: si se copian los
binarios compilados de un APK, `aapt2` falla con
`not well-formed (invalid token)`.

## Cómo restaurarlos

1. Genera el proyecto Android con Wails (`wails3 task android:package` o
   `wails3 generate android`).
2. Copia cada archivo de esta carpeta sobre **la misma ruta** dentro de
   `build/android/app/src/main/`:

   ```bash
   cp -r AndroidPatches/app/src/main/. build/android/app/src/main/
   ```

3. No copies `WailsForegroundService.java` ni `WailsPathHandler.java`: esos sí
   son de Wails y deben quedarse como los genere la versión actual.

## Cómo saber si la copia está aplicada

- `MainActivity.java` contiene `private void setupGameSurface()`.
- `WailsBridge.java` contiene `nativeGameSurface`.
- `WailsJSBridge.java` contiene `showGameSurface`.
- Existe `build/android/app/src/main/java/org/lwjgl/glfw/CallbackBridge.java`.
- Existe `build/android/app/src/main/java/org/libsdl/app/SDLActivity.java` (y el resto del puente SDL3).
- El manifiesto trae `screenOrientation="sensorLandscape"`,
  `allowNativeHeapPointerTagging="false"` y `Theme.StepLauncher`.
- `res/mipmap-xxxhdpi/ic_launcher.png` es el icono de StepLauncher, no la «W».

Si alguno falta, el lanzamiento puede parecer correcto pero la superficie de
juego no llega al motor y Minecraft se queda sin ventana donde dibujar; y la app
se abre en vertical con el icono de Wails.
