package com.wails.app;

import android.annotation.SuppressLint;
import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.res.Configuration;
import android.database.Cursor;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.Uri;
import android.os.BatteryManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.provider.MediaStore;
import android.provider.OpenableColumns;
import android.provider.DocumentsContract;
import android.util.Base64;
import android.util.Log;
import android.view.MotionEvent;
import android.view.SurfaceHolder;
import android.view.SurfaceView;
import android.view.View;
import android.view.ViewGroup;
import android.view.ViewTreeObserver;
import android.widget.FrameLayout;
import android.view.Window;
import android.webkit.ConsoleMessage;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebChromeClient.FileChooserParams;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import androidx.annotation.Nullable;
import androidx.appcompat.app.AppCompatActivity;
import androidx.core.content.ContextCompat;
import androidx.core.content.FileProvider;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import androidx.webkit.WebViewAssetLoader;

import org.json.JSONObject;
import org.libsdl.app.SDL;
import org.libsdl.app.SDLActivity;
import org.libsdl.app.SDLSurface;
import org.lwjgl.glfw.CallbackBridge;

import java.io.File;
import java.io.FileOutputStream;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.List;

/**
 * MainActivity hosts the WebView and manages the Wails application lifecycle.
 * It uses WebViewAssetLoader to serve assets from the Go library without
 * requiring a network server.
 */
public class MainActivity extends AppCompatActivity {
    private static final String TAG = "WailsActivity";
    private static final boolean DEBUG = BuildConfig.DEBUG;
    private static final String WAILS_SCHEME = "https";
    private static final String WAILS_HOST = "wails.localhost";
    private static final int FILE_PICKER_REQUEST = 7001;
    // Selector de carpetas (SAF) para la ubicación de almacenamiento del launcher.
    private static final int DIRECTORY_PICKER_REQUEST = 7005;

    private WebView webView;
    private SurfaceView gameSurfaceView;
    /** Puente SDL3: solo se crea cuando la versión abre ventana con SDL. */
    private SDLSurface sdlSurface;
    private WailsBridge bridge;
    // Margen máximo de la ventana del juego (Ajustes > Juego > Pantalla).
    private static final int MAX_GAME_MARGIN_DP = 64;
    private int gameMarginDp = 0;
    // Lado en el que se recorta el ancho: both, left o right. La altura
    // siempre es el 100 % para esquivar la cámara frontal sin perder imagen.
    private String gameMarginSide = "both";
    // El puente JNI solo puede recibir tamaños cuando el Surface ya está
    // registrado (JNI_OnLoad ejecutado).
    private boolean gameBridgeReady = false;
    // Se avisa al frontend una sola vez por lanzamiento, después de que el
    // layout haya fijado el tamaño definitivo del Surface.
    private boolean gameSurfaceReadyEmitted = false;
    // Último puntero táctil que controla el botón izquierdo.
    private int activePointerId = -1;
    private float lastTouchX = 0f;
    private float lastTouchY = 0f;
    // Reintentos de entrega del Surface al puente nativo (el servicio Go puede
    // tardar en desplegar libpojavexec).
    private final Handler uiHandler = new Handler(Looper.getMainLooper());
    // Battery: system-event receivers are registered only while the activity is
    // in the foreground (onStart) and torn down in onStop, so background battery/
    // network/screen broadcasts don't wake the app.
    private boolean systemReceiversRegistered = false;
    private WebViewAssetLoader assetLoader;

    // The Go-side dialog ID of the in-flight file picker (-1 when idle)
    private int pendingFilePickerCallbackID = -1;
    private static final int PHOTO_CAPTURE_REQUEST = 7002;
    private static final int VIDEO_CAPTURE_REQUEST = 7003;
    private static final int CAMERA_PERMISSION_REQUEST = 7010;

    // In-flight callback for an HTML <input type="file"> chooser opened by the
    // WebView's WebChromeClient (null when idle).
    private static final int WEBVIEW_FILE_CHOOSER_REQUEST = 7004;
    private ValueCallback<Uri[]> webViewFileChooserCallback;
    private File pendingCaptureFile;
    private boolean pendingCaptureIsVideo;

    // System-event sources (battery/power, screen lock, network). Registered in
    // onCreate, torn down in onDestroy. Each forwards a "system:*" event to JS
    // via the bridge.
    private BroadcastReceiver batteryReceiver;
    private BroadcastReceiver screenReceiver;
    private BroadcastReceiver powerSaveReceiver;
    private ConnectivityManager connectivityManager;
    private ConnectivityManager.NetworkCallback networkCallback;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_main);

        // Initialize the native Go library
        bridge = new WailsBridge(this);
        bridge.initialize();

        setupGameSurface();

        // Set up WebView
        setupWebView();

        // Load the application
        loadApplication();
    }

    /**
     * Oculta barra de estado y botones de navegacion del sistema. La app se
     * muestra a pantalla completa en horizontal (el ajuste "Pantalla completa"
     * del launcher es otra cosa: no existe dentro de una APK).
     */
    private void hideSystemControls() {
        Window window = getWindow();
        if (window == null) return;
        WindowCompat.setDecorFitsSystemWindows(window, false);
        WindowInsetsControllerCompat controller =
                WindowCompat.getInsetsController(window, window.getDecorView());
        if (controller != null) {
            controller.hide(WindowInsetsCompat.Type.systemBars());
            controller.setSystemBarsBehavior(
                    WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        }
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideSystemControls();
    }

    /** SurfaceView donde StepRuntime dibuja Minecraft dentro de la misma app. */
    private void setupGameSurface() {
        gameSurfaceView = new SurfaceView(this);
        gameSurfaceView.setZOrderOnTop(true);
        gameSurfaceView.setClickable(true);
        gameSurfaceView.setFocusable(true);
        setupGameTouch();
        gameSurfaceView.getHolder().addCallback(new SurfaceHolder.Callback() {
            @Override
            public void surfaceCreated(SurfaceHolder holder) {
                deliverGameSurface(holder, 0);
            }
            @Override
            public void surfaceChanged(SurfaceHolder holder, int format, int width, int height) {
                // La ventana puede cambiar de tamaño (multiventana, rotación o
                // margen): el motor debe recibir el tamaño nuevo o el juego se
                // queda con el viewport anterior.
                if (gameBridgeReady) {
                    sendGameSurfaceSize(width, height);
                }
                maybeEmitGameSurfaceReady();
            }
            @Override
            public void surfaceDestroyed(SurfaceHolder holder) {
                gameSurfaceReadyEmitted = false;
            }
        });
        // El layout es quien fija el tamaño real del Surface; el aviso al
        // frontend se pospone hasta que ese tamaño existe (si no, la JVM
        // nace con el viewport anterior y el splash no ocupa la pantalla).
        gameSurfaceView.getViewTreeObserver().addOnGlobalLayoutListener(
                new ViewTreeObserver.OnGlobalLayoutListener() {
                    @Override
                    public void onGlobalLayout() {
                        maybeEmitGameSurfaceReady();
                    }
                });
        FrameLayout container = findViewById(R.id.main_container);
        container.addView(gameSurfaceView, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        gameSurfaceView.setVisibility(View.GONE);
    }

    /**
     * Prepara el puente SDL3 cuando StepRuntime ha dejado el marcador: la
     * ventana de Minecraft 26.3+ la abre SDL, no GLFW. Se hace aquí y no desde
     * la JVM porque SDL debe inicializar sus clases Java en el hilo de UI.
     */
    private void setupSdlIfNeeded() {
        File marker = new File(getFilesDir(), "StepLauncher/stepruntime/sdl.enabled");
        if (!marker.exists()) {
            CallbackBridge.setSdlEnabled(false);
            return;
        }
        if (sdlSurface != null) {
            CallbackBridge.setSdlEnabled(true);
            return;
        }
        try {
            File base = new File(getFilesDir(), "StepLauncher/stepruntime/natives34");
            System.load(new File(base, "libSDL3.so").getAbsolutePath());
            System.load(new File(base, "libSDL2.so").getAbsolutePath());
            SDL.initialize();
            SDL.setContext(this);
            CallbackBridge.setSdlEnabled(true);
            sdlSurface = new SDLSurface(this);
            FrameLayout container = findViewById(R.id.main_container);
            SDLActivity.externalInitialize(
                sdlSurface, container, gameSurfaceView.getHolder().getSurface());
            Log.i(TAG, "Puente SDL3 inicializado para esta partida");
        } catch (Throwable failure) {
            Log.e(TAG, "No se pudo inicializar el puente SDL3", failure);
            CallbackBridge.setSdlEnabled(false);
        }
    }

    public void showGameSurface() {
        showGameSurface(0, "both");
    }

    public void showGameSurface(int marginDp) {
        showGameSurface(marginDp, "both");
    }

    /**
     * Muestra la SurfaceView del juego con un margen horizontal en dp. El
     * margen se aplica antes de hacerla visible para que el ANativeWindow
     * nazca ya con el tamaño definitivo (el motor lee el tamaño al crear la
     * ventana). La altura se mantiene al 100 %.
     */
    public void showGameSurface(int marginDp, String side) {
        runOnUiThread(() -> {
            if (gameSurfaceView == null) return;
            gameMarginDp = Math.max(0, Math.min(MAX_GAME_MARGIN_DP, marginDp));
            gameMarginSide = normalizeMarginSide(side);
            gameSurfaceReadyEmitted = false;
            setupSdlIfNeeded();
            // Antes de que la JVM arranque se deja ver el launcher a través del
            // Surface; el fondo negro se pone cuando el juego ya está en marcha.
            gameSurfaceView.setBackgroundColor(Color.TRANSPARENT);
            applyGameSurfaceMargin();
            gameSurfaceView.setVisibility(View.VISIBLE);
            gameSurfaceView.bringToFront();
            gameSurfaceView.requestLayout();
        });
    }

    private String normalizeMarginSide(String side) {
        if ("left".equals(side) || "right".equals(side)) return side;
        return "both";
    }

    /** Aplica el margen horizontal actual a la SurfaceView (altura 100 %). */
    private void applyGameSurfaceMargin() {
        if (gameSurfaceView == null) return;
        ViewGroup.LayoutParams raw = gameSurfaceView.getLayoutParams();
        if (!(raw instanceof FrameLayout.LayoutParams)) return;
        FrameLayout.LayoutParams params = (FrameLayout.LayoutParams) raw;
        int marginPx = Math.round(gameMarginDp * getResources().getDisplayMetrics().density);
        int left = 0;
        int right = 0;
        if (marginPx > 0) {
            if ("left".equals(gameMarginSide)) {
                left = marginPx;
            } else if ("right".equals(gameMarginSide)) {
                right = marginPx;
            } else {
                left = marginPx;
                right = marginPx;
            }
        }
        params.setMargins(left, 0, right, 0);
        gameSurfaceView.setLayoutParams(params);
    }

    /** Reenvía el tamaño del Surface al motor (GLFW ajusta su viewport). */
    private void sendGameSurfaceSize(int width, int height) {
        if (width <= 0 || height <= 0) return;
        try {
            org.lwjgl.glfw.CallbackBridge.sendUpdateWindowSize(width, height);
        } catch (Throwable failure) {
            Log.w(TAG, "No se pudo enviar el tamaño del Surface al juego", failure);
        }
    }

    public void hideGameSurface() {
        runOnUiThread(() -> {
            gameSurfaceReadyEmitted = false;
            if (gameSurfaceView != null) gameSurfaceView.setVisibility(View.GONE);
        });
    }

    /**
     * Marca el Surface como "juego en marcha": pinta su fondo de negro para
     * que, mientras el juego aún no ha dibujado su primer frame, no asome el
     * launcher por los huecos del margen. Se llama cuando Go confirma que la
     * JVM arrancó, no al mostrar el Surface.
     */
    public void setGameSurfaceRunning() {
        runOnUiThread(() -> {
            if (gameSurfaceView != null) {
                gameSurfaceView.setBackgroundColor(Color.BLACK);
            }
        });
    }

    /**
     * Reinicia la app en un proceso nuevo. HotSpot solo permite una JVM por
     * proceso: al cerrar Minecraft este proceso queda usado y una segunda
     * partida lo mataría con SIGSEGV. La reapertura se programa con
     * AlarmManager (sobrevive a la muerte del proceso) y el arranque retoma la
     * partida pendiente que anotó el backend.
     */
    public void restartApp() {
        runOnUiThread(() -> {
            try {
                Intent intent = new Intent(this, MainActivity.class);
                intent.addFlags(Intent.FLAG_ACTIVITY_CLEAR_TASK | Intent.FLAG_ACTIVITY_NEW_TASK);
                int pendingFlags = PendingIntent.FLAG_CANCEL_CURRENT;
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                    pendingFlags |= PendingIntent.FLAG_IMMUTABLE;
                }
                PendingIntent relaunch = PendingIntent.getActivity(this, 0, intent, pendingFlags);
                AlarmManager alarms = (AlarmManager) getSystemService(Context.ALARM_SERVICE);
                if (alarms == null) {
                    Log.e(TAG, "Sin AlarmManager: no se puede reiniciar la app");
                    return;
                }
                // set() no exige el permiso de alarmas exactas de Android 12+.
                alarms.set(AlarmManager.RTC, System.currentTimeMillis() + 400L, relaunch);
            } catch (Exception failure) {
                Log.e(TAG, "No se pudo programar el reinicio de la app", failure);
                return;
            }
            // Da tiempo a registrar la alarma antes de cerrar el proceso.
            uiHandler.postDelayed(() -> {
                android.os.Process.killProcess(android.os.Process.myPid());
                System.exit(0);
            }, 150L);
        });
    }

    /**
     * Envía el tamaño definitivo al motor y avisa al frontend solo cuando el
     * Surface ya está registrado y el layout ha fijado su tamaño. Así el
     * splash de Minecraft nace a pantalla completa (o con el margen elegido)
     * en vez de arrancar con un viewport provisional.
     */
    private void maybeEmitGameSurfaceReady() {
        if (!gameBridgeReady || gameSurfaceReadyEmitted) return;
        if (gameSurfaceView == null || gameSurfaceView.getVisibility() != View.VISIBLE) return;
        int width = gameSurfaceView.getWidth();
        int height = gameSurfaceView.getHeight();
        if (width <= 0 || height <= 0) return;
        sendGameSurfaceSize(width, height);
        gameSurfaceReadyEmitted = true;
        try {
            JSONObject payload = new JSONObject();
            payload.put("ok", true);
            payload.put("width", width);
            payload.put("height", height);
            bridge.emitEvent("game:surface-ready", payload.toString());
        } catch (Exception ignored) {
            bridge.emitEvent("game:surface-ready", "{\"ok\":true}");
        }
    }

    /**
     * Traduce el dedo en el Surface a un ratón de GLFW: cursor absoluto en
     * menús y relativo mientras Minecraft tiene el ratón capturado. Un dedo
     * controla el botón izquierdo; un segundo dedo, el derecho.
     */
    @SuppressLint("ClickableViewAccessibility")
    private void setupGameTouch() {
        gameSurfaceView.setOnTouchListener((view, event) -> handleGameTouch(event));
    }

    private boolean handleGameTouch(MotionEvent event) {
        if (gameSurfaceView == null) return false;
        switch (event.getActionMasked()) {
            case MotionEvent.ACTION_DOWN: {
                activePointerId = event.getPointerId(0);
                lastTouchX = event.getX(0);
                lastTouchY = event.getY(0);
                if (!org.lwjgl.glfw.CallbackBridge.isGrabbing()) {
                    org.lwjgl.glfw.CallbackBridge.sendCursorPos(lastTouchX, lastTouchY);
                }
                org.lwjgl.glfw.CallbackBridge.sendMouseButton(0, true);
                return true;
            }
            case MotionEvent.ACTION_MOVE: {
                int index = event.findPointerIndex(activePointerId);
                if (index < 0) index = 0;
                float x = event.getX(index);
                float y = event.getY(index);
                if (org.lwjgl.glfw.CallbackBridge.isGrabbing()) {
                    // En modo capturado Minecraft usa el delta del cursor. La
                    // coordenada virtual NO se recorta: al llegar al borde el
                    // dedo sigue moviendo la cámara en la misma dirección
                    // (comportamiento toroidal visto desde el juego). Recortar
                    // el valor detenía el giro; envolverlo de golpe al otro
                    // lado producía un delta del ancho completo y un salto de
                    // cámara, que es justo lo que hay que evitar.
                    float nextX = CallbackBridge.mouseX + (x - lastTouchX);
                    float nextY = CallbackBridge.mouseY + (y - lastTouchY);
                    org.lwjgl.glfw.CallbackBridge.sendCursorPos(nextX, nextY);
                } else {
                    org.lwjgl.glfw.CallbackBridge.sendCursorPos(x, y);
                }
                lastTouchX = x;
                lastTouchY = y;
                return true;
            }
            case MotionEvent.ACTION_UP:
                org.lwjgl.glfw.CallbackBridge.sendMouseButton(0, false);
                activePointerId = -1;
                return true;
            case MotionEvent.ACTION_CANCEL:
                org.lwjgl.glfw.CallbackBridge.sendMouseButton(0, false);
                activePointerId = -1;
                return true;
            case MotionEvent.ACTION_POINTER_DOWN: {
                int index = event.getActionIndex();
                if (index == 1) {
                    org.lwjgl.glfw.CallbackBridge.sendCursorPos(event.getX(index), event.getY(index));
                    org.lwjgl.glfw.CallbackBridge.sendMouseButton(1, true);
                }
                return true;
            }
            case MotionEvent.ACTION_POINTER_UP: {
                int index = event.getActionIndex();
                if (index == 1) {
                    org.lwjgl.glfw.CallbackBridge.sendMouseButton(1, false);
                }
                return true;
            }
            default:
                return true;
        }
    }

    /**
     * Entrega el Surface del juego al puente nativo y avisa al frontend solo
     * cuando la ventana nativa está registrada. Antes se hacía con un
     * setTimeout(150) en JS: si el Surface llegaba tarde, la JVM arrancaba con
     * pojavWindow = NULL y moría al inicializar GLFW/EGL.
     */
    private void deliverGameSurface(SurfaceHolder holder, int attempt) {
        if (gameSurfaceView == null || gameSurfaceView.getVisibility() != View.VISIBLE) {
            return;
        }
        android.view.Surface surface = holder.getSurface();
        if (surface == null || !surface.isValid()) {
            return;
        }
        if (bridge != null && bridge.setGameSurface(surface)) {
            gameBridgeReady = true;
            Log.i(TAG, "Superficie del juego registrada en el puente nativo");
            // El aviso sale del layout (maybeEmitGameSurfaceReady): el tamaño
            // que ve la JVM al nacer debe ser el definitivo, no el anterior
            // a aplicar el margen.
            maybeEmitGameSurfaceReady();
            return;
        }
        if (attempt >= 40) {
            Log.e(TAG, "No se pudo registrar la superficie del juego");
            if (bridge != null) bridge.emitEvent("game:surface-error", "{}");
            return;
        }
        // El servicio Go despliega libpojavexec al arrancar; hasta entonces la
        // entrega devuelve false. Se reintenta sin bloquear el hilo de UI.
        uiHandler.postDelayed(() -> deliverGameSurface(holder, attempt + 1), 250);
    }

    @SuppressLint("SetJavaScriptEnabled")
    private void setupWebView() {
        webView = findViewById(R.id.webview);
        bridge.setWebView(webView);
        // Fondo opaco del mismo color que el tema: evita el destello blanco
        // mientras el WebView pinta el primer frame del frontend.
        webView.setBackgroundColor(ContextCompat.getColor(this, R.color.wails_background));

        // Configure WebView settings
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);

        // Enable debugging in debug builds
        if (DEBUG) {
            WebView.setWebContentsDebuggingEnabled(true);
        }

        // Set up asset loader for serving local assets
        assetLoader = new WebViewAssetLoader.Builder()
                .setDomain(WAILS_HOST)
                .addPathHandler("/", new WailsPathHandler(bridge))
                .build();

        // Set up WebView client to intercept requests
        webView.setWebViewClient(new WebViewClient() {
            @Nullable
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                // Handle wails.localhost requests
                if (request.getUrl().getHost() != null &&
                        request.getUrl().getHost().equals(WAILS_HOST)) {

                    // For wails API calls (runtime, capabilities, etc.) pass the
                    // full URL including the query string, because
                    // WebViewAssetLoader.PathHandler strips query params
                    String path = request.getUrl().getPath();
                    if (path != null && path.startsWith("/wails/")) {
                        String fullPath = path;
                        String query = request.getUrl().getQuery();
                        if (query != null && !query.isEmpty()) {
                            fullPath = path + "?" + query;
                        }
                        if (DEBUG) Log.d(TAG, "Wails API call: " + fullPath);

                        byte[] data = bridge.serveAsset(fullPath, request.getMethod(), "{}");
                        if (data != null && data.length > 0) {
                            java.io.InputStream inputStream = new java.io.ByteArrayInputStream(data);
                            java.util.Map<String, String> headers = new java.util.HashMap<>();
                            headers.put("Access-Control-Allow-Origin", "*");
                            headers.put("Cache-Control", "no-cache");
                            headers.put("Content-Type", "application/json");

                            // Detect error envelopes: if the body starts with
                            // {"ok":false, return HTTP 500 so the fallback
                            // transport's fetch() rejects the promise.
                            int status = 200;
                            String reason = "OK";
                            if (data.length > 12) {
                                String prefix = new String(data, 0, Math.min(data.length, 20),
                                        java.nio.charset.StandardCharsets.UTF_8);
                                if (prefix.contains("\"ok\":false")) {
                                    status = 500;
                                    reason = "Internal Error";
                                }
                            }

                            return new WebResourceResponse(
                                "application/json",
                                "UTF-8",
                                status,
                                reason,
                                headers,
                                inputStream
                            );
                        }
                        // Return error response if data is null
                        return new WebResourceResponse(
                            "application/json",
                            "UTF-8",
                            500,
                            "Internal Error",
                            new java.util.HashMap<>(),
                            new java.io.ByteArrayInputStream("{}".getBytes())
                        );
                    }

                    // Stream captured photos/videos from the cache with HTTP Range
                    // support so <video> can seek/stream a clip of any length.
                    if (path != null && path.startsWith("/__capture__/")) {
                        return serveCaptureFile(path.substring("/__capture__/".length()), request);
                    }

                    // For regular assets, use the asset loader
                    return assetLoader.shouldInterceptRequest(request.getUrl());
                }

                return super.shouldInterceptRequest(view, request);
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                if (DEBUG) Log.d(TAG, "Page loaded: " + url);
                bridge.onPageFinished(url);
                // Now that JS listeners are mounted, push a snapshot of the
                // current battery / network / theme so the UI starts populated.
                emitSystemSnapshot();
            }
        });

        // Add JavaScript interface for Go communication
        webView.addJavascriptInterface(new WailsJSBridge(bridge, webView, this), "wails");

        // A WebChromeClient is required for HTML <input type="file"> elements to
        // work; without onShowFileChooser the WebView silently ignores clicks on
        // file inputs. It also forwards JS console messages to logcat for
        // debugging. Note: in-page permission prompts (geolocation, getUserMedia)
        // require an onPermissionRequest override which is not provided here;
        // those requests will be denied by the default implementation until a
        // scoped permissions handler is added.
        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onConsoleMessage(ConsoleMessage msg) {
                if (DEBUG) {
                    Log.d(TAG, "[WebView] " + msg.messageLevel() + ": " + msg.message()
                            + " (" + msg.sourceId() + ":" + msg.lineNumber() + ")");
                }
                return true;
            }

            @Override
            public boolean onShowFileChooser(WebView view,
                                             ValueCallback<Uri[]> filePathCallback,
                                             FileChooserParams fileChooserParams) {
                // Cancel any previous, still-pending chooser before starting a new one.
                if (webViewFileChooserCallback != null) {
                    webViewFileChooserCallback.onReceiveValue(null);
                }
                webViewFileChooserCallback = filePathCallback;

                Intent intent = fileChooserParams.createIntent();
                try {
                    startActivityForResult(intent, WEBVIEW_FILE_CHOOSER_REQUEST);
                } catch (android.content.ActivityNotFoundException e) {
                    webViewFileChooserCallback = null;
                    filePathCallback.onReceiveValue(null);
                    return false;
                }
                return true;
            }
        });
    }

    private void loadApplication() {
        String url = WAILS_SCHEME + "://" + WAILS_HOST + "/";
        if (DEBUG) Log.d(TAG, "Loading URL: " + url);
        webView.loadUrl(url);
    }

    /**
     * Launch the system camera to capture a photo (video=false) or a video
     * (video=true). The capture is written to a FileProvider URI in the cache and
     * the result is delivered to JS as a "common:capture" event.
     */
    public void launchCameraCapture(boolean video) {
        if (checkSelfPermission("android.permission.CAMERA") != PackageManager.PERMISSION_GRANTED) {
            pendingCaptureIsVideo = video;
            requestPermissions(new String[]{"android.permission.CAMERA"}, CAMERA_PERMISSION_REQUEST);
            return;
        }
        try {
            File dir = new File(getCacheDir(), "captures");
            if (!dir.exists()) dir.mkdirs();
            pendingCaptureFile = new File(dir, "capture_" + System.currentTimeMillis() + (video ? ".mp4" : ".jpg"));
            pendingCaptureIsVideo = video;
            Uri uri = FileProvider.getUriForFile(this, getPackageName() + ".fileprovider", pendingCaptureFile);
            Intent intent = new Intent(video ? MediaStore.ACTION_VIDEO_CAPTURE : MediaStore.ACTION_IMAGE_CAPTURE);
            intent.putExtra(MediaStore.EXTRA_OUTPUT, uri);
            intent.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
            // Don't pre-check with resolveActivity(): Android 11+ package visibility
            // hides other apps' intents unless declared in <queries>, so it can
            // return null even when a camera app exists. Just launch and handle a miss.
            startActivityForResult(intent, video ? VIDEO_CAPTURE_REQUEST : PHOTO_CAPTURE_REQUEST);
        } catch (android.content.ActivityNotFoundException e) {
            bridge.emitEvent("common:capture", "{\"error\":\"no camera app available\"}");
        } catch (Exception e) {
            Log.e(TAG, "launchCameraCapture failed", e);
            bridge.emitEvent("common:capture", "{\"error\":\"capture failed\"}");
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == CAMERA_PERMISSION_REQUEST) {
            if (grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED) {
                launchCameraCapture(pendingCaptureIsVideo);
            } else {
                bridge.emitEvent("common:capture", "{\"error\":\"camera permission denied\"}");
            }
            return;
        }
        if (bridge != null) {
            bridge.onRequestPermissionsResult(requestCode, grantResults);
        }
    }

    private void handleCaptureResult(int resultCode, @Nullable Intent data) {
        File file = pendingCaptureFile;
        final boolean video = pendingCaptureIsVideo;
        pendingCaptureFile = null;
        if (resultCode != RESULT_OK) {
            bridge.emitEvent("common:capture", "{\"cancelled\":true}");
            return;
        }
        // Some camera apps (commonly for video) ignore EXTRA_OUTPUT and instead
        // return a content URI in the result data; copy that into our cache.
        if ((file == null || !file.exists() || file.length() == 0)
                && data != null && data.getData() != null) {
            String copied = copyUriToCache(data.getData());
            if (copied != null) file = new File(copied);
        }
        final File f = file;
        if (f == null || !f.exists() || f.length() == 0) {
            bridge.emitEvent("common:capture", "{\"cancelled\":true}");
            return;
        }
        new Thread(() -> {
            try {
                JSONObject o = new JSONObject();
                o.put("type", video ? "video" : "photo");
                o.put("path", f.getAbsolutePath());
                o.put("size", f.length());
                if (!video) {
                    String thumb = makePhotoThumbnail(f);
                    if (thumb != null) o.put("thumb", thumb);
                }
                // Stream URL works for both: <video>/<img> load it from the cache
                // via shouldInterceptRequest (Range-enabled), no size limit.
                o.put("streamUrl", captureStreamUrl(f));
                bridge.emitEvent("common:capture", o.toString());
            } catch (Exception e) {
                Log.e(TAG, "handleCaptureResult failed", e);
                bridge.emitEvent("common:capture", "{\"error\":\"result processing failed\"}");
            }
        }).start();
    }

    /** Downscale a captured photo into a base64 JPEG data URL for display in the webview. */
    @Nullable
    private String makePhotoThumbnail(File file) {
        try {
            BitmapFactory.Options bounds = new BitmapFactory.Options();
            bounds.inJustDecodeBounds = true;
            BitmapFactory.decodeFile(file.getAbsolutePath(), bounds);
            int sample = 1;
            while (Math.max(bounds.outWidth, bounds.outHeight) / sample > 640) sample *= 2;
            BitmapFactory.Options opts = new BitmapFactory.Options();
            opts.inSampleSize = sample;
            Bitmap bmp = BitmapFactory.decodeFile(file.getAbsolutePath(), opts);
            if (bmp == null) return null;
            ByteArrayOutputStream baos = new ByteArrayOutputStream();
            bmp.compress(Bitmap.CompressFormat.JPEG, 70, baos);
            bmp.recycle();
            return "data:image/jpeg;base64," + Base64.encodeToString(baos.toByteArray(), Base64.NO_WRAP);
        } catch (Exception e) {
            return null;
        }
    }

    /**
     * Build a same-origin URL the webview can stream a capture from. Served by
     * serveCaptureFile (via shouldInterceptRequest); the path is relative to the
     * cache dir so both camera files (captures/) and copied content URIs
     * (wails-picker/) resolve.
     */
    private String captureStreamUrl(File file) {
        String base = getCacheDir().getAbsolutePath() + File.separator;
        String abs = file.getAbsolutePath();
        String rel = abs.startsWith(base) ? abs.substring(base.length()) : file.getName();
        return "/__capture__/" + Uri.encode(rel, "/");
    }

    /**
     * Serve a captured file (under the app cache) to the webview with HTTP Range
     * support, so &lt;video&gt; can stream and seek a clip of any length without
     * inlining it as a data URL.
     */
    private WebResourceResponse serveCaptureFile(String relPath, WebResourceRequest request) {
        try {
            File cache = getCacheDir();
            File file = new File(cache, Uri.decode(relPath));
            // Path-traversal guard: only ever serve files under the cache dir.
            if (!file.getCanonicalPath().startsWith(cache.getCanonicalPath() + File.separator)
                    || !file.exists() || !file.isFile()) {
                return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found",
                        new java.util.HashMap<>(), new java.io.ByteArrayInputStream(new byte[0]));
            }
            String name = file.getName().toLowerCase();
            String mime = name.endsWith(".mp4") ? "video/mp4"
                    : name.endsWith(".mov") ? "video/quicktime"
                    : name.endsWith(".jpg") || name.endsWith(".jpeg") ? "image/jpeg"
                    : name.endsWith(".png") ? "image/png" : "application/octet-stream";
            long length = file.length();
            java.util.Map<String, String> reqHeaders = request.getRequestHeaders();
            String range = reqHeaders != null ? reqHeaders.get("Range") : null;
            if (range == null && reqHeaders != null) range = reqHeaders.get("range");

            java.util.Map<String, String> headers = new java.util.HashMap<>();
            headers.put("Accept-Ranges", "bytes");
            headers.put("Cache-Control", "no-store");

            if (range != null && range.startsWith("bytes=")) {
                long start = 0, end = length - 1;
                String spec = range.substring(6).trim();
                int dash = spec.indexOf('-');
                if (dash >= 0) {
                    try {
                        if (dash > 0) start = Long.parseLong(spec.substring(0, dash).trim());
                        String e = spec.substring(dash + 1).trim();
                        if (!e.isEmpty()) end = Long.parseLong(e);
                    } catch (NumberFormatException ignored) { }
                }
                if (start < 0) start = 0;
                if (end >= length) end = length - 1;
                if (start > end) { start = 0; end = length - 1; }
                long count = end - start + 1;
                java.io.InputStream in = new java.io.FileInputStream(file);
                long toSkip = start;
                while (toSkip > 0) {
                    long s = in.skip(toSkip);
                    if (s <= 0) break;
                    toSkip -= s;
                }
                headers.put("Content-Range", "bytes " + start + "-" + end + "/" + length);
                headers.put("Content-Length", String.valueOf(count));
                return new WebResourceResponse(mime, null, 206, "Partial Content",
                        headers, new LimitedInputStream(in, count));
            }
            headers.put("Content-Length", String.valueOf(length));
            return new WebResourceResponse(mime, null, 200, "OK", headers,
                    new java.io.FileInputStream(file));
        } catch (Exception e) {
            Log.e(TAG, "serveCaptureFile failed", e);
            return new WebResourceResponse("text/plain", "UTF-8", 500, "Error",
                    new java.util.HashMap<>(), new java.io.ByteArrayInputStream(new byte[0]));
        }
    }

    /** Wraps a stream to yield at most a fixed number of bytes (for Range responses). */
    private static final class LimitedInputStream extends java.io.FilterInputStream {
        private long remaining;
        LimitedInputStream(java.io.InputStream in, long limit) {
            super(in);
            this.remaining = limit;
        }
        @Override public int read() throws java.io.IOException {
            if (remaining <= 0) return -1;
            int b = super.read();
            if (b >= 0) remaining--;
            return b;
        }
        @Override public int read(byte[] b, int off, int len) throws java.io.IOException {
            if (remaining <= 0) return -1;
            int n = super.read(b, off, (int) Math.min(len, remaining));
            if (n > 0) remaining -= n;
            return n;
        }
    }

    /**
     * Abre el selector de carpetas del sistema (SAF) para elegir dónde vive el
     * launcher. El permiso se conserva y la ruta del sistema de archivos se
     * resuelve a partir del ID del documento (primary o volumen de microSD).
     * El resultado se entrega al frontend como evento "directory:picked".
     */
    public void launchDirectoryPicker() {
        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE);
        intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION
                | Intent.FLAG_GRANT_WRITE_URI_PERMISSION
                | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);
        try {
            startActivityForResult(intent, DIRECTORY_PICKER_REQUEST);
        } catch (Exception e) {
            emitDirectoryPickError("No se pudo abrir el selector de carpetas");
        }
    }

    private void handleDirectoryPickerResult(int resultCode, @Nullable Intent data) {
        if (resultCode != RESULT_OK || data == null || data.getData() == null) {
            emitDirectoryPickError("cancelado");
            return;
        }
        Uri uri = data.getData();
        try {
            getContentResolver().takePersistableUriPermission(uri,
                    Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
        } catch (Exception ignored) {
            // Algunos proveedores no conceden permiso persistente: la ruta
            // todavía puede ser escribible durante esta sesión.
        }
        String path = resolveTreePath(uri);
        File dir = path == null ? null : new File(path);
        if (dir == null || !dir.isDirectory() || !dir.canWrite()) {
            emitDirectoryPickError("Esa carpeta no es escribible por el launcher. Elige una carpeta de tu almacenamiento o de la microSD.");
            return;
        }
        try {
            JSONObject o = new JSONObject();
            o.put("path", dir.getAbsolutePath());
            bridge.emitEvent("directory:picked", o.toString());
        } catch (Exception e) {
            emitDirectoryPickError("No se pudo usar la carpeta elegida");
        }
    }

    @Nullable
    private String resolveTreePath(Uri uri) {
        try {
            String docId = DocumentsContract.getTreeDocumentId(uri);
            if (docId == null) return null;
            int colon = docId.indexOf(':');
            String volume = colon > 0 ? docId.substring(0, colon) : "primary";
            String relative = colon > 0 ? docId.substring(colon + 1) : docId;
            String base = "primary".equals(volume) ? "/storage/emulated/0" : "/storage/" + volume;
            if (relative.isEmpty()) return base;
            return base + File.separator + relative;
        } catch (Exception e) {
            return null;
        }
    }

    private void emitDirectoryPickError(String message) {
        try {
            JSONObject o = new JSONObject();
            o.put("error", message);
            bridge.emitEvent("directory:pick-error", o.toString());
        } catch (Exception ignored) {
        }
    }

    /**
     * Launch the system document picker. Results are copied into the app's
     * cache directory so Go receives real filesystem paths. Called by
     * WailsBridge on the main thread.
     */
    public void launchFilePicker(int callbackID, boolean multiple) {
        synchronized (this) {
            if (pendingFilePickerCallbackID != -1) {
                // Only one picker can be in flight
                bridge.filePickerDone(callbackID);
                return;
            }
            pendingFilePickerCallbackID = callbackID;
        }

        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("*/*");
        intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION
                | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);
        intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, multiple);
        try {
            startActivityForResult(intent, FILE_PICKER_REQUEST);
        } catch (Exception e) {
            Log.e(TAG, "Failed to launch file picker", e);
            pendingFilePickerCallbackID = -1;
            bridge.filePickerDone(callbackID);
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, @Nullable Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == PHOTO_CAPTURE_REQUEST || requestCode == VIDEO_CAPTURE_REQUEST) {
            handleCaptureResult(resultCode, data);
            return;
        }
        if (requestCode == WEBVIEW_FILE_CHOOSER_REQUEST) {
            if (webViewFileChooserCallback == null) {
                return;
            }
            Uri[] results = null;
            if (resultCode == RESULT_OK && data != null) {
                if (data.getClipData() != null) {
                    // Multiple selection (<input type="file" multiple>) is
                    // returned as ClipData. FileChooserParams.parseResult only
                    // reads getData(), so it would drop all but one (and return
                    // null when getData() is empty) — read every item explicitly.
                    int count = data.getClipData().getItemCount();
                    java.util.List<Uri> validated = new java.util.ArrayList<>(count);
                    for (int i = 0; i < count; i++) {
                        Uri uri = data.getClipData().getItemAt(i).getUri();
                        if (isFileChooserUriSafe(uri)) validated.add(uri);
                    }
                    if (!validated.isEmpty()) {
                        results = validated.toArray(new Uri[0]);
                    }
                } else if (data.getData() != null) {
                    Uri uri = data.getData();
                    if (isFileChooserUriSafe(uri)) {
                        results = new Uri[]{ uri };
                    }
                }
            }
            if (results == null) {
                // Fallback for pickers that report the result differently.
                results = FileChooserParams.parseResult(resultCode, data);
            }
            webViewFileChooserCallback.onReceiveValue(results);
            webViewFileChooserCallback = null;
            return;
        }
        if (requestCode == DIRECTORY_PICKER_REQUEST) {
            handleDirectoryPickerResult(resultCode, data);
            return;
        }
        if (requestCode != FILE_PICKER_REQUEST) {
            return;
        }
        final int callbackID = pendingFilePickerCallbackID;
        pendingFilePickerCallbackID = -1;
        if (callbackID == -1) {
            return;
        }

        final List<Uri> uris = new ArrayList<>();
        if (resultCode == RESULT_OK && data != null) {
            if (data.getClipData() != null) {
                for (int i = 0; i < data.getClipData().getItemCount(); i++) {
                    uris.add(data.getClipData().getItemAt(i).getUri());
                }
            } else if (data.getData() != null) {
                uris.add(data.getData());
            }
        }

        // Copy the documents off the main thread, then notify Go. Si la copia
        // falla se avisa al frontend: antes se interpretaba como cancelación
        // y el usuario no sabía por qué su fondo/música no se añadía.
        new Thread(() -> {
            boolean copied = false;
            for (Uri uri : uris) {
                try {
                    getContentResolver().takePersistableUriPermission(uri, Intent.FLAG_GRANT_READ_URI_PERMISSION);
                } catch (Exception ignored) {
                    // El archivo se copia a la caché de la app igualmente.
                }
                String path = copyUriToCache(uri);
                if (path != null) {
                    bridge.filePickerResult(callbackID, path);
                    copied = true;
                }
            }
            if (!copied && !uris.isEmpty()) {
                bridge.emitEvent("common:file-picker-error",
                        "{\"error\":\"No se pudo leer el archivo elegido. Prueba con otro archivo o libera espacio.\"}");
            }
            bridge.filePickerDone(callbackID);
        }).start();
    }

    /**
     * Validate that a file-chooser URI is safe to pass to the WebView.
     * Rejects file:// URIs pointing at the app's own private data (a malicious
     * third-party picker could return such URIs to exfiltrate sensitive files).
     * Only content:// URIs (the standard document-picker output) are accepted.
     */
    private boolean isFileChooserUriSafe(Uri uri) {
        if (uri == null) return false;
        String scheme = uri.getScheme();
        // content:// URIs are the standard, safe output of document pickers.
        if ("content".equals(scheme)) return true;
        // Reject file:// URIs — they can point at app-private data.
        // Also reject anything else (null scheme, unknown schemes).
        if (DEBUG) Log.w(TAG, "Rejected unsafe file-chooser URI: " + uri);
        return false;
    }

    /**
     * Copy a content URI into the app cache and return its filesystem path.
     */
    @Nullable
    private String copyUriToCache(Uri uri) {
        String name = "document";
        try (Cursor cursor = getContentResolver().query(uri, null, null, null, null)) {
            if (cursor != null && cursor.moveToFirst()) {
                int idx = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME);
                if (idx >= 0 && cursor.getString(idx) != null) {
                    name = new File(cursor.getString(idx)).getName();
                }
            }
        } catch (Exception ignored) {
        }

        try {
            File dir = new File(getCacheDir(), "wails-picker/" + System.nanoTime());
            if (!dir.mkdirs()) {
                return null;
            }
            File out = new File(dir, name);
            try (InputStream in = getContentResolver().openInputStream(uri);
                 OutputStream os = new FileOutputStream(out)) {
                if (in == null) {
                    return null;
                }
                byte[] buf = new byte[64 * 1024];
                int n;
                while ((n = in.read(buf)) > 0) {
                    os.write(buf, 0, n);
                }
            }
            return out.getAbsolutePath();
        } catch (Exception e) {
            Log.e(TAG, "Failed to copy picked document", e);
            return null;
        }
    }

    /**
     * Execute JavaScript in the WebView from the Go side
     */
    public void executeJavaScript(final String js) {
        runOnUiThread(() -> {
            if (webView != null) {
                webView.evaluateJavascript(js, null);
            }
        });
    }

    // ---- System events ---------------------------------------------------
    // Battery/power, screen lock and network connectivity are surfaced to JS as
    // "system:*" events. The OS broadcasts used here (ACTION_BATTERY_CHANGED,
    // SCREEN_OFF, USER_PRESENT, POWER_SAVE_MODE_CHANGED) are protected system
    // broadcasts, so dynamic registration needs no RECEIVER_* export flag.

    private void registerSystemEventReceivers() {
        // Battery + charging state (sticky broadcast: the current value is
        // delivered to the receiver immediately on registration).
        batteryReceiver = new BroadcastReceiver() {
            @Override public void onReceive(Context context, Intent intent) {
                emitBattery(intent);
            }
        };
        registerReceiver(batteryReceiver, new IntentFilter(Intent.ACTION_BATTERY_CHANGED));

        // Low-power (battery saver) mode toggles → re-emit battery with the flag.
        powerSaveReceiver = new BroadcastReceiver() {
            @Override public void onReceive(Context context, Intent intent) {
                emitBattery(registerSticky(Intent.ACTION_BATTERY_CHANGED));
            }
        };
        registerReceiver(powerSaveReceiver,
                new IntentFilter(PowerManager.ACTION_POWER_SAVE_MODE_CHANGED));

        // Screen lock / unlock. SCREEN_OFF ≈ locked; USER_PRESENT = unlocked.
        screenReceiver = new BroadcastReceiver() {
            @Override public void onReceive(Context context, Intent intent) {
                String action = intent.getAction();
                if (Intent.ACTION_SCREEN_OFF.equals(action)) {
                    emitLock(true);
                } else if (Intent.ACTION_USER_PRESENT.equals(action)) {
                    emitLock(false);
                }
            }
        };
        IntentFilter screenFilter = new IntentFilter();
        screenFilter.addAction(Intent.ACTION_SCREEN_OFF);
        screenFilter.addAction(Intent.ACTION_USER_PRESENT);
        registerReceiver(screenReceiver, screenFilter);

        // Network connectivity / transport type / cellular signal strength.
        connectivityManager = (ConnectivityManager) getSystemService(Context.CONNECTIVITY_SERVICE);
        if (connectivityManager != null) {
            networkCallback = new ConnectivityManager.NetworkCallback() {
                @Override public void onAvailable(Network network) { emitNetwork(network); }
                @Override public void onLost(Network network) { emitNetworkDisconnected(); }
                @Override public void onCapabilitiesChanged(Network network, NetworkCapabilities caps) {
                    emitNetwork(network);
                }
            };
            try {
                connectivityManager.registerDefaultNetworkCallback(networkCallback);
            } catch (Exception e) {
                Log.e(TAG, "registerDefaultNetworkCallback failed", e);
            }
        }
    }

    private void unregisterSystemEventReceivers() {
        safeUnregister(batteryReceiver);
        batteryReceiver = null;
        safeUnregister(powerSaveReceiver);
        powerSaveReceiver = null;
        safeUnregister(screenReceiver);
        screenReceiver = null;
        if (connectivityManager != null && networkCallback != null) {
            try {
                connectivityManager.unregisterNetworkCallback(networkCallback);
            } catch (Exception ignored) {
            }
            networkCallback = null;
        }
    }

    private void safeUnregister(BroadcastReceiver r) {
        if (r != null) {
            try {
                unregisterReceiver(r);
            } catch (Exception ignored) {
            }
        }
    }

    /** Read the current sticky value for an action without a standing receiver. */
    @Nullable
    private Intent registerSticky(String action) {
        return registerReceiver(null, new IntentFilter(action));
    }

    /** Push current battery / network / theme so a freshly-loaded UI is populated. */
    private void emitSystemSnapshot() {
        emitBattery(registerSticky(Intent.ACTION_BATTERY_CHANGED));
        if (connectivityManager != null) {
            Network active = connectivityManager.getActiveNetwork();
            if (active != null) {
                emitNetwork(active);
            } else {
                emitNetworkDisconnected();
            }
        }
        emitTheme();
    }

    private void emitBattery(@Nullable Intent batteryStatus) {
        try {
            float level = -1f;
            String state = "unknown";
            if (batteryStatus != null) {
                int lvl = batteryStatus.getIntExtra(BatteryManager.EXTRA_LEVEL, -1);
                int scale = batteryStatus.getIntExtra(BatteryManager.EXTRA_SCALE, -1);
                if (lvl >= 0 && scale > 0) {
                    level = lvl / (float) scale;
                }
                switch (batteryStatus.getIntExtra(BatteryManager.EXTRA_STATUS, -1)) {
                    case BatteryManager.BATTERY_STATUS_CHARGING: state = "charging"; break;
                    case BatteryManager.BATTERY_STATUS_FULL: state = "full"; break;
                    case BatteryManager.BATTERY_STATUS_DISCHARGING:
                    case BatteryManager.BATTERY_STATUS_NOT_CHARGING: state = "unplugged"; break;
                    default: state = "unknown"; break;
                }
            }
            boolean lowPower = false;
            PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
            if (pm != null) {
                lowPower = pm.isPowerSaveMode();
            }
            JSONObject o = new JSONObject();
            o.put("level", (double) level);
            o.put("state", state);
            o.put("lowPowerMode", lowPower);
            if (bridge != null) bridge.emitSystemEvent("android:BatteryChanged", o.toString());
        } catch (Exception e) {
            Log.e(TAG, "emitBattery failed", e);
        }
    }

    private void emitNetwork(@Nullable Network network) {
        try {
            boolean connected = false;
            String type = "none";
            boolean metered = false;
            Integer signal = null;
            if (connectivityManager != null && network != null) {
                NetworkCapabilities caps = connectivityManager.getNetworkCapabilities(network);
                if (caps != null) {
                    connected = caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET);
                    if (caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)) {
                        type = "wifi";
                    } else if (caps.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR)) {
                        type = "cellular";
                    } else if (caps.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET)) {
                        type = "wired";
                    } else {
                        type = "other";
                    }
                    metered = !caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_NOT_METERED);
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                        int s = caps.getSignalStrength();
                        if (s != Integer.MIN_VALUE) {
                            signal = s; // dBm; closer to 0 is a stronger signal
                        }
                    }
                }
            }
            JSONObject o = new JSONObject();
            o.put("connected", connected);
            o.put("type", type);
            o.put("metered", metered);
            if (signal != null) {
                o.put("signal", (int) signal);
            }
            if (bridge != null) bridge.emitSystemEvent("android:NetworkChanged", o.toString());
        } catch (Exception e) {
            Log.e(TAG, "emitNetwork failed", e);
        }
    }

    private void emitNetworkDisconnected() {
        try {
            JSONObject o = new JSONObject();
            o.put("connected", false);
            o.put("type", "none");
            o.put("metered", false);
            if (bridge != null) bridge.emitSystemEvent("android:NetworkChanged", o.toString());
        } catch (Exception ignored) {
        }
    }

    private void emitLock(boolean locked) {
        // Lock/unlock are signals (no payload); name carries the state.
        if (bridge != null) {
            bridge.emitSystemEvent(locked ? "android:ScreenLocked" : "android:ScreenUnlocked", "{}");
        }
    }

    private void emitTheme() {
        try {
            int mode = getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK;
            JSONObject o = new JSONObject();
            // "isDarkMode" matches the context key the desktop platforms use.
            o.put("isDarkMode", mode == Configuration.UI_MODE_NIGHT_YES);
            if (bridge != null) bridge.emitSystemEvent("android:ThemeChanged", o.toString());
        } catch (Exception ignored) {
        }
    }

    @Override
    public void onConfigurationChanged(Configuration newConfig) {
        super.onConfigurationChanged(newConfig);
        // Fires for light/dark switches because the manifest lists uiMode in
        // android:configChanges (otherwise the activity would be recreated).
        emitTheme();
    }

    @Override
    protected void onStart() {
        super.onStart();
        // Battery: only monitor system events while the app is visible.
        if (!systemReceiversRegistered) {
            registerSystemEventReceivers();
            systemReceiversRegistered = true;
        }
        if (bridge != null) {
            bridge.onStart();
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (bridge != null) {
            bridge.onResume();
        }
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (bridge != null) {
            bridge.onPause();
        }
    }

    @Override
    protected void onStop() {
        super.onStop();
        if (systemReceiversRegistered) {
            unregisterSystemEventReceivers();
            systemReceiversRegistered = false;
        }
        if (bridge != null) {
            bridge.onStop();
        }
    }

    @Override
    public void onLowMemory() {
        super.onLowMemory();
        if (bridge != null) {
            bridge.onLowMemory();
        }
    }

    @Override
    protected void onDestroy() {
        super.onDestroy();
        unregisterSystemEventReceivers();
        if (bridge != null) {
            bridge.shutdown();
        }
        if (webView != null) {
            webView.destroy();
        }
    }

    @Override
    @Deprecated
    public void onBackPressed() {
        // El launcher no es un navegador: Atras cierra primero el modal o
        // desplegable que haya arriba (pila de Escape del frontend, con el
        // menu principal como ultimo recurso). Si no hay nada abierto NO se
        // hace nada: la app nunca se cierra desde este boton.
        if (webView == null) return;
        webView.evaluateJavascript(
                "(function(){try{return typeof window.__steplauncherBack==='function'"
                        + " && window.__steplauncherBack() ? 'true' : 'false';}"
                        + "catch(e){return 'false';}})()",
                null);
    }
}
