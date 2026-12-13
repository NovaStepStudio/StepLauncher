# Dificultad: entrada táctil → ratón/teclado

## El problema

Minecraft Java espera eventos **GLFW** de ratón y teclado (con modifiers,
scancodes, scroll, grab de cursor). Android entrega eventos **táctiles, IME y gamepad**.

## Patrón de Pojav

1. `MinecraftGLSurface` recibe `MotionEvent` / `KeyEvent`.
2. `org.lwjgl.glfw.CallbackBridge` expone `sendCursorPos`, `sendKeycode`,
   `sendMouseKeycode`, `sendScroll`, `sendUpdateWindowSize`
   (`CallbackBridge.java:42-110`).
3. JNI (`input_bridge_v3.c`):
   - Intercepta `nglfwSet<Name>Callback` y guarda el puntero nativo en
     `pojav_environ->GLFW_invoke_<Name>` (`:89-104`).
   - Encola `GLFWInputEvent` en un **ring buffer** con atomics.
   - `pojavPumpEvents()` (`:113-151`) los entrega a los callbacks de LWJGL
     durante el frame; `pojavStartPumping`/`pojavStopPumping` gestionan el consumo.
   - `JNI_OnLoad` mantiene `JNIEnv` de Dalvik y de la JVM y global refs a
     `CallbackBridge`/`GLFW` (`:45-86`) para comunicación en ambos sentidos.
   - `JavaCritical_*` para llamadas críticas de baja latencia (`:205` en adelante).
4. `Choreographer` para eventos con retardo (click simulado, `CallbackBridge.java:44`).

## Complicaciones

| Problema | Detalle |
|---|---|
| Sin botón derecho | Requiere control en pantalla o gesto largo |
| Modificadores (Shift/Ctrl/Alt) | Estado global (`holdingShift`, etc.) y sincronización con la JVM |
| Texto / IME | Chat y campos de texto necesitan un `EditText` y reenviar caracteres (`nativeSendChar`, `sendChar`) |
| Scroll rueda | Gestos de dos dedos o control dedicado |
| Grab de cursor | `isGrabbing()` evita mover la vista cuando el juego captura el ratón |
| Latencia | El ring buffer debe bombearse por frame; demasiados eventos = lag o pérdida |
| Multitouch | Varios controles simultáneos (moverse + mirar + saltar) |
| Gamepad | `DirectGamepadEnableHandler`, buffers directos de botones/ejes |
| Edge-to-edge | La barra de gestos puede tapar controles en Android 15 |
| Rotación | Reconfigurar coords y `sendUpdateWindowSize` |

## Para StepRuntime

Copiar **el patrón**, no el código: un ring buffer C con pump por frame y un
pequeño contrato JNI (`send_key`, `send_mouse`, `send_char`, `set_grab`).
Los perfiles de control deben ser datos (JSON), no lógica hardcodeada.
