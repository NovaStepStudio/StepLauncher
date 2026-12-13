package dev.novastep.stepagent;

import java.lang.instrument.Instrumentation;

/**
 * Agente de arranque del motor StepRuntime.
 *
 * <p>El GLFW 3.4.1 parcheado ejecuta {@code GLFWErrorCallback.createPrint()} en
 * su {@code <clinit>} antes de cargar el núcleo de LWJGL con
 * {@code Library.loadNative()}. Ese callback inicializa {@code LibFFI} y sus
 * métodos nativos todavía no están registrados en la JVM, así que el primer
 * acceso a {@code FFI_TYPE_DOUBLE} lanza {@code UnsatisfiedLinkError}.</p>
 *
 * <p>Este agente inicializa {@code org.lwjgl.system.Library} —que carga
 * {@code libpojavexec.so} y el núcleo {@code liblwjgl.so}— y comprueba
 * {@code LibFFI} en {@code premain}, antes de que el juego toque cualquier
 * clase de LWJGL. Es el mismo orden que usa Amethyst al arrancar su runtime,
 * pero sin parchear otra vez los JAR del juego.</p>
 */
public final class StepAgent {

    private StepAgent() {
    }

    public static void premain(String args, Instrumentation inst) {
        String libraryPath = System.getProperty("java.library.path");
        System.err.println("[StepAgent] java.library.path=" + libraryPath);
        try {
            Class<?> library = Class.forName("org.lwjgl.system.Library");
            String coreName = String.valueOf(library.getField("JNI_LIBRARY_NAME").get(null));
            System.err.println("[StepAgent] núcleo LWJGL=" + coreName);
            Class.forName("org.lwjgl.system.libffi.LibFFI");
            System.err.println("[StepAgent] LibFFI enlazado");
        } catch (Throwable error) {
            System.err.println("[StepAgent] no se pudo inicializar LWJGL: " + error);
            error.printStackTrace(System.err);
            throw new IllegalStateException("StepAgent: LWJGL no quedó inicializado", error);
        }
    }
}
