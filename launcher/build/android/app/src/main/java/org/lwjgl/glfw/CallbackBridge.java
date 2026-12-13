package org.lwjgl.glfw;

import android.view.MotionEvent;

import org.libsdl.app.SDLActivity;

/**
 * Copia de Dalvik de {@code org.lwjgl.glfw.CallbackBridge}.
 *
 * <p>{@code libpojavexec.so} declara un {@code JNI_OnLoad} que necesita cargar
 * esta clase desde el JavaVM de Android para distinguir el VM de Dalvik del VM
 * del juego. Pojav la incluye en su APK; StepRuntime no usa todavía controles
 * táctiles, así que aquí solo existe lo mínimo que ese {@code JNI_OnLoad}
 * busca: los tres métodos estáticos de retorno y los nativos que registra.</p>
 *
 * <p>No debe cargar la biblioteca en un bloque estático: la apertura y el
 * {@code JNI_OnLoad} los hace el backend Go sobre la ruta desplegada.</p>
 */
public final class CallbackBridge {
    private CallbackBridge() { }

    /** Posición virtual del ratón que comparten la entrada táctil y el juego. */
    public static volatile float mouseX, mouseY;
    public static volatile int windowWidth, windowHeight;
    /** Lo activa el motor cuando Minecraft captura el ratón (modo juego). */
    private static volatile boolean isGrabbing = false;
    /** Minecraft 26.3 abre la ventana con SDL3 en vez de GLFW. */
    public static volatile boolean sdlEnabled = false;
    /** Estado de los botones del ratón para SDL (MotionEvent.getButtonState). */
    private static volatile int sdlMouseButtonState = 0;

    /**
     * Activa el puente SDL3. Lo llama MainActivity cuando el motor ha dejado
     * el marcador de SDL antes de arrancar la JVM (26.x con lwjgl-sdl).
     */
    public static void setSdlEnabled(boolean enabled) {
        sdlEnabled = enabled;
        if (!enabled) {
            sdlMouseButtonState = 0;
        }
    }

    /* Usados por JNI_OnLoad (input_bridge_v3.c). */
    public static String accessAndroidClipboard(int type, String copy) {
        return null;
    }

    public static void onGrabStateChanged(boolean grabbing) {
        isGrabbing = grabbing;
    }

    public static boolean isGrabbing() {
        return isGrabbing;
    }

    public static void onDirectInputEnable() { }

    /**
     * Reenvía al motor el tamaño actual del Surface del juego. Pojav lo usa
     * al cambiar la ventana (MinecraftGLSurface.refreshSize) para que GLFW
     * actualice su viewport; sin esto el juego se queda con el tamaño con el
     * que nació aunque la ventana cambie.
     */
    public static void sendUpdateWindowSize(int width, int height) {
        windowWidth = width;
        windowHeight = height;
        nativeSendScreenSize(width, height);
        if (sdlEnabled && SDLActivity.getSDLSurface() != null) {
            SDLActivity.getSDLSurface().nativeResize(width, height);
        }
    }

    /** Mueve el cursor virtual y lo entrega al juego (GLFW o SDL3). */
    public static void sendCursorPos(float x, float y) {
        float deltaX = x - mouseX;
        float deltaY = y - mouseY;
        mouseX = x;
        mouseY = y;
        nativeSendCursorPos(x, y);
        if (!sdlEnabled) {
            return;
        }
        if (isGrabbing) {
            SDLActivity.onNativeMouse(0, MotionEvent.ACTION_MOVE, deltaX, deltaY, true);
        } else {
            SDLActivity.onNativeMouse(0, MotionEvent.ACTION_MOVE, x, y, false);
        }
    }

    /** Pulsa o suelta un botón del ratón (0 izquierdo, 1 derecho). */
    public static void sendMouseButton(int button, boolean isDown) {
        nativeSendMouseButton(button, isDown ? 1 : 0, 0);
        if (!sdlEnabled) {
            return;
        }
        int sdlButton;
        switch (button) {
            case 0:
                sdlButton = MotionEvent.BUTTON_PRIMARY;
                break;
            case 1:
                sdlButton = MotionEvent.BUTTON_SECONDARY;
                break;
            case 2:
                sdlButton = MotionEvent.BUTTON_TERTIARY;
                break;
            default:
                return;
        }
        if (isDown) {
            sdlMouseButtonState |= sdlButton;
        } else {
            sdlMouseButtonState &= ~sdlButton;
        }
        SDLActivity.onNativeMouse(
            sdlMouseButtonState,
            isDown ? MotionEvent.ACTION_DOWN : MotionEvent.ACTION_UP,
            mouseX, mouseY, false);
    }

    /** Rueda del ratón: la versión SDL entra por el mismo evento de ratón. */
    public static void sendScroll(float xoffset, float yoffset) {
        nativeSendScroll(xoffset, yoffset);
        if (sdlEnabled) {
            SDLActivity.onNativeMouse(0, MotionEvent.ACTION_SCROLL, xoffset, yoffset, false);
        }
    }

    /* Registrados por registerFunctions() en JNI_OnLoad. */
    private static native void nativeSetUseInputStackQueue(boolean useStackQueue);
    private static native boolean nativeSendChar(char codepoint);
    private static native boolean nativeSendCharMods(char codepoint, int mods);
    private static native void nativeSendKey(int key, int scancode, int action, int mods);
    private static native void nativeSendCursorPos(float x, float y);
    private static native void nativeSendMouseButton(int button, int action, int mods);
    private static native void nativeSendScroll(double xoffset, double yoffset);
    private static native void nativeSendScreenSize(int width, int height);
}
