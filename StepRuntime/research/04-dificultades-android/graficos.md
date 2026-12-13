# Dificultad: gráficos (OpenGL de escritorio → Android)

## El problema de fondo

Minecraft Java llama a **OpenGL de escritorio** a través de LWJGL; Android ofrece
**OpenGL ES / Vulkan** y una superficie (`ANativeWindow`), sin X11 ni `libGL`.

La wiki indica que la versión actual pide **OpenGL 4.4**; los dispositivos Android
típicamente ofrecen GLES 3.2. No es una traducción 1:1.

## Lo que hace Pojav (referencia)

- Módulo `jre_lwjgl3glfw`: GLFW y LWJGL parcheados con `GLFWNativeEGL.java`,
  `PojavRendererInit.java` y `CallbackBridge.java`.
- `jni/egl_bridge.c:85-88`: `JREUtils_setupBridgeWindow` usa
  `ANativeWindow_fromSurface(env, surface)` y `br_setup_window()`.
- `jni/ctxbridges/gl_bridge.c`: crea `EGLDisplay`, `EGLContext` y `EGLSurface`
  (`eglGetDisplay_p`, `eglInitialize_p`, ...).
- `jni/ctxbridges/osm_bridge.c`: alternativa con OSMesa, copia el framebuffer con
  `ANativeWindow_lock()` / `unlockAndPost()` y `glFinish_p()`.
- `egl_bridge.c:58-60`: `RENDERER_GL4ES`, `RENDERER_VK_ZINK`, `RENDERER_VULKAN`.
- `headings_array.xml`: `opengles2` (GL4ES 1.1.4), `vulkan_zink`, `opengles3_ltw` (ANGLE).
- En Adreno carga Turnip (`libvulkan_freedreno.so`) con `linker_ns_dlopen`
  (`egl_bridge.c:101-110`) y activa `MESA_LOADER_DRIVER_OVERRIDE=zink`.

## Lista de complicaciones

| Problema | Detalle | Mitigación |
|---|---|---|
| Traducción GL → GLES | Extensiones, shaders GLSL 4.4 vs ES 3.x | GL4ES / Zink / ANGLE, con fallback |
| Ciclo de vida de Surface | `SurfaceCreated/Changed/Destroyed`, rotación, multi-ventana | Reconectar `EGLSurface` en `gl_bridge` |
| VSync y latencia | `FORCE_VSYNC`, `POJAV_VSYNC_IN_ZINK`, swap interval | `swap_interval_no_egl.c` con `ANativeWindow` |
| Tamaño/resolución | `AWTSTUB_WIDTH/HEIGHT`, `PREF_SCALE_FACTOR` | Escalar y reportar tamaño a GLFW |
| Drivers de GPU | Adreno/Mali/PowerVR con bugs distintos | Detectar GPU y elegir renderer |
| Vulkan | No siempre disponible; Zink puede ser más lento | Comprobar con `GLInfoUtils` antes de ofrecerlo |
| Memoria de framebuffers | Doble/Triple buffer en 16 KB pages | Alinear y liberar con `madvise` |
| `.so` 16 KB | GL4ES/Zink prebuilt pueden ser 4 KB | Reconstruir con NDK r28+ |
| Contest / suspend | Al volver del background el contexto se pierde | Recrear contexto y recargar texturas |

## Conclusión

Es el área de mayor dificultad (4/5). La única vía práctica es **reutilizar un stack
de render existente** y centrar StepRuntime en seleccionarlo y configurarlo, no en
escribir un traductor OpenGL propio.
