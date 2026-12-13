package steplauncher.runtime;

import java.security.Permission;

/**
 * Guardián de salida del juego en Android.
 *
 * <p>StepRuntime arranca la JVM de Minecraft dentro del proceso de la app
 * (con {@code JLI_Launch}) para compartir la SurfaceView. Por eso un
 * {@code System.exit()} de Minecraft —al cerrar o al crashear— mataría toda la
 * aplicación. Este SecurityManager convierte esa salida en una
 * {@link SecurityException}: la JVM termina de forma ordenada, el proceso del
 * launcher sigue vivo y el menú vuelve solo.</p>
 *
 * <p>Solo se intercepta {@code checkExit}. El resto de comprobaciones de
 * permisos se dejan pasar para no alterar el comportamiento del juego, de
 * LWJGL ni de sus librerías.</p>
 */
public final class ExitGuard extends SecurityManager {

    @Override
    public void checkPermission(Permission perm) {
        // Intencionadamente vacío: este guardián no restringe permisos.
    }

    @Override
    public void checkPermission(Permission perm, Object context) {
        // Intencionadamente vacío: este guardián no restringe permisos.
    }

    @Override
    public void checkExit(int status) {
        throw new SecurityException(
                "StepLauncher: salida del juego interceptada (" + status + ")");
    }
}
