package com.wails.app;

import android.util.Log;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import com.wails.app.BuildConfig;

/**
 * WailsJSBridge provides the JavaScript interface that allows the web frontend
 * to communicate with the Go backend. This is exposed to JavaScript as the
 * `window.wails` object.
 *
 * Similar to iOS's WKScriptMessageHandler but using Android's addJavascriptInterface.
 */
public class WailsJSBridge {
    private static final String TAG = "WailsJSBridge";
    private static final boolean DEBUG = BuildConfig.DEBUG;
    // Pooled threads avoid unbounded thread creation under high call volume.
    private static final ExecutorService executor = Executors.newCachedThreadPool();

    private final WailsBridge bridge;
    private final WebView webView;
    private final MainActivity activity;

    public WailsJSBridge(WailsBridge bridge, WebView webView, MainActivity activity) {
        this.bridge = bridge;
        this.webView = webView;
        this.activity = activity;
    }

    /**
     * Abre el selector de carpetas del sistema (SAF) en Android. El resultado
     * llega al frontend como evento "directory:picked" (o "directory:pick-error").
     * Llamado desde JS: wails.pickDirectory()
     */
    /** Muestra la superficie de juego de StepRuntime. Llamado desde JS. */
    @JavascriptInterface
    public void showGameSurface() {
        if (activity != null) activity.showGameSurface();
    }

    /**
     * Muestra la superficie con un margen horizontal en dp y el lado en el
     * que se recorta (both, left o right). La altura siempre es el 100 %.
     * Llamado desde JS: wails.showGameSurfaceWithMargin(marginDp, side).
     */
    @JavascriptInterface
    public void showGameSurfaceWithMargin(int marginDp, String side) {
        if (activity != null) activity.showGameSurface(marginDp, side);
    }

    /** Oculta la superficie de juego cuando la partida termina. */
    @JavascriptInterface
    public void hideGameSurface() {
        if (activity != null) activity.hideGameSurface();
    }

    /**
     * Marca el Surface como "juego en marcha" cuando Go confirma que la JVM
     * arrancó. Llamado desde JS: wails.setGameSurfaceRunning().
     */
    @JavascriptInterface
    public void setGameSurfaceRunning() {
        if (activity != null) activity.setGameSurfaceRunning();
    }

    /**
     * Reinicia la app en un proceso nuevo. Necesario en Android porque
     * HotSpot solo admite una JVM por proceso: tras cerrar Minecraft, una
     * segunda partida exige un proceso limpio. Llamado desde JS:
     * wails.restartApp().
     */
    @JavascriptInterface
    public void restartApp() {
        if (activity != null) activity.restartApp();
    }

    @JavascriptInterface
    public void pickDirectory() {
        if (activity != null) {
            activity.launchDirectoryPicker();
        }
    }

    /**
     * Send a message to Go and return the response synchronously.
     * Called from JavaScript: wails.invoke(message)
     *
     * @param message The message to send (JSON string)
     * @return The response from Go (JSON string)
     */
    @JavascriptInterface
    public String invoke(String message) {
        if (DEBUG) Log.d(TAG, "Invoke called: " + message);
        return bridge.handleMessage(message);
    }

    /**
     * Send a message to Go asynchronously.
     * The response will be sent back via a callback.
     * Called from JavaScript: wails.invokeAsync(callbackId, message)
     *
     * @param callbackId The callback ID to use for the response
     * @param message The message to send (JSON string)
     */
    @JavascriptInterface
    public void invokeAsync(final String callbackId, final String payload) {
        if (DEBUG) Log.d(TAG, "InvokeAsync called: " + payload);

        // Handle off the JS thread so we don't block the WebView.
        executor.execute(() -> {
            try {
                String response = bridge.handleRuntimeCall(payload);
                sendCallback(callbackId, response, null);
            } catch (Exception e) {
                Log.e(TAG, "Error in async invoke", e);
                sendCallback(callbackId, null, e.getMessage());
            }
        });
    }

    /**
     * Log a message from JavaScript to Android's logcat
     * Called from JavaScript: wails.log(level, message)
     *
     * @param level The log level (debug, info, warn, error)
     * @param message The message to log
     */
    @JavascriptInterface
    public void log(String level, String message) {
        switch (level.toLowerCase()) {
            case "debug":
                Log.d(TAG + "/JS", message);
                break;
            case "info":
                Log.i(TAG + "/JS", message);
                break;
            case "warn":
                Log.w(TAG + "/JS", message);
                break;
            case "error":
                Log.e(TAG + "/JS", message);
                break;
            default:
                Log.v(TAG + "/JS", message);
                break;
        }
    }

    /**
     * Get the platform name
     * Called from JavaScript: wails.platform()
     *
     * @return "android"
     */
    @JavascriptInterface
    public String platform() {
        return "android";
    }

    /**
     * Check if we're running in debug mode
     * Called from JavaScript: wails.isDebug()
     *
     * @return true if debug build, false otherwise
     */
    @JavascriptInterface
    public boolean isDebug() {
        return BuildConfig.DEBUG;
    }

    /**
     * Send a callback response to JavaScript
     */
    private void sendCallback(String callbackId, String result, String error) {
        final String js;
        if (error != null) {
            js = String.format(
                    "window._wailsAndroidCallback && window._wailsAndroidCallback('%s', null, '%s');",
                    escapeJsString(callbackId),
                    escapeJsString(error)
            );
        } else {
            js = String.format(
                    "window._wailsAndroidCallback && window._wailsAndroidCallback('%s', '%s', null);",
                    escapeJsString(callbackId),
                    escapeJsString(result != null ? result : "")
            );
        }

        webView.post(() -> webView.evaluateJavascript(js, null));
    }

    private String escapeJsString(String str) {
        if (str == null) return "";
        return str.replace("\\", "\\\\")
                .replace("'", "\\'")
                .replace("\n", "\\n")
                .replace("\r", "\\r")
                // JS line terminators (U+2028/U+2029) must be escaped too; built via
                // (char) casts so the Java lexer does not reinterpret them as newlines.
                .replace(String.valueOf((char) 0x2028), "\\u2028")
                .replace(String.valueOf((char) 0x2029), "\\u2029");
    }
}
