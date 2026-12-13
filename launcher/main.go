package main

import (
	"embed"
	"log"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"sync/atomic"

	app "StepLauncher/internal/App"
	engine "StepLauncher/internal/App/Engine"
	services "StepLauncher/internal/App/Services"
	engineconfig "StepLauncher/internal/Config/Engine"

	"github.com/wailsapp/wails/v3/pkg/application"
	"github.com/wailsapp/wails/v3/pkg/services/notifications"
)

// Wails embebe los archivos del frontend compilado dentro del binario.
// Cualquier archivo de frontend/dist se incrusta y queda disponible para el
// frontend. Ver https://pkg.go.dev/embed para más información.

// Identificador único de instancia (igual que productIdentifier de
// build/config.yml): la segunda ejecución avisa a la primera y se cierra.
const singleInstanceID = "dev.github.novastepstudio.steplauncher"

//go:embed all:frontend/dist
var assets embed.FS

//go:embed build/apptray.png
var trayIcon []byte

//go:embed all:News
var newsFS embed.FS

// backgroundFileHandler sirve imágenes y vídeos de fondo desde el
// directorio del launcher sin convertirlos a base64 (evita el consumo
// excesivo de RAM de los data URL). Las rutas que no son de fondo caen
// al servidor de assets embebidos.
type backgroundFileHandler struct {
	base http.Handler
	root atomic.Value
}

func (h *backgroundFileHandler) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	if strings.HasPrefix(r.URL.Path, "/bgfile/") {
		rel, err := urlPathUnescape(strings.TrimPrefix(r.URL.Path, "/bgfile/"))
		if err != nil {
			http.NotFound(w, r)
			return
		}
		rel = strings.TrimPrefix(rel, "/")
		root, _ := h.root.Load().(string)
		if rel == "" || root == "" {
			http.NotFound(w, r)
			return
		}
		clean := filepath.Clean(filepath.FromSlash(rel))
		if clean == "." || clean == ".." || strings.HasPrefix(clean, ".."+string(filepath.Separator)) {
			http.NotFound(w, r)
			return
		}
		allowed := false
		for _, prefix := range []string{"cache" + string(filepath.Separator) + "backgrounds", "backgrounds"} {
			if clean == prefix || strings.HasPrefix(clean, prefix+string(filepath.Separator)) {
				allowed = true
				break
			}
		}
		if !allowed {
			http.NotFound(w, r)
			return
		}
		abs := filepath.Join(root, clean)
		if !strings.HasPrefix(abs, root+string(filepath.Separator)) {
			http.NotFound(w, r)
			return
		}
		stats, err := os.Stat(abs)
		if err != nil || !stats.Mode().IsRegular() {
			http.NotFound(w, r)
			return
		}
		file, err := os.Open(abs)
		if err != nil {
			http.NotFound(w, r)
			return
		}
		defer file.Close()
		// Extensión desconocida para el sistema (mp4/webm/mkv: el registro de
		// tipos de Windows no siempre la trae): el webview rechaza vídeos sin
		// Content-Type y el fondo nunca llega a canplay. Se fija a mano.
		if contentType := backgroundContentType(filepath.Ext(abs)); contentType != "" {
			w.Header().Set("Content-Type", contentType)
		}
		http.ServeContent(w, r, stats.Name(), stats.ModTime(), file)
		return
	}
	h.base.ServeHTTP(w, r)
}

func urlPathUnescape(value string) (string, error) {
	decoded, err := url.PathUnescape(value)
	if err != nil {
		return "", err
	}
	return decoded, nil
}

// backgroundContentType devuelve el Content-Type según la extensión del
// fondo. Vacío = no se fuerza (el que decida el sistema vale).
func backgroundContentType(ext string) string {
	switch strings.ToLower(ext) {
	case ".mp4":
		return "video/mp4"
	case ".webm":
		return "video/webm"
	case ".gif":
		return "image/gif"
	case ".mov":
		return "video/quicktime"
	case ".png":
		return "image/png"
	case ".jpg", ".jpeg":
		return "image/jpeg"
	case ".webp":
		return "image/webp"
	case ".bmp":
		return "image/bmp"
	default:
		return ""
	}
}

func main() {
	// En Android la integración de Wails sirve los assets embebidos directamente
	// desde el puente Java (WailsPathHandler). El wrapper de fondos y las
	// opciones de escritorio (instancia única, WebView2, bandeja) no aplican y
	// pueden hacer que el WebView recargue en bucle. Por eso se monta un arranque
	// distinto y mínimo para la APK.
	isAndroid := runtime.GOOS == "android"
	if !isAndroid {
		cleanupLegacyWebviewData()
	}
	// Ruta estable para los datos del WebView2 (<workDir>/WebView2). Solo Windows.
	var webviewDataDir string
	if !isAndroid {
		webviewDataDir = stableWebviewDataDir(defaultConfigDir())
	}
	// La fábrica se asigna tras crear la app; el aviso de segunda instancia
	// la usa para recrear la ventana si fue destruida (cierre sin bandeja).
	var wailsApp *application.App
	var openMainWindow func()

	assetsHandler := http.Handler(application.AssetFileServerFS(assets))
	var bgFileServer *backgroundFileHandler
	if !isAndroid {
		// En escritorio además servimos los fondos importados sin base64.
		bgFileServer = &backgroundFileHandler{base: assetsHandler}
		assetsHandler = bgFileServer
	}

	opts := application.Options{
		Name:        "StepLauncher",
		Description: "Launcher de Minecraft de StepNick",
		Flags: map[string]any{
			"version": engineconfig.AppVersion,
		},
		Assets: application.AssetOptions{
			Handler: assetsHandler,
		},
	}
	if !isAndroid {
		opts.SingleInstance = &application.SingleInstanceOptions{
			UniqueID: singleInstanceID,
			ExitCode: 0,
			OnSecondInstanceLaunch: func(application.SecondInstanceData) {
				bringMainWindowToFront(wailsApp, openMainWindow)
			},
		}
		opts.Windows = application.WindowsOptions{
			DisableQuitOnLastWindowClosed: true,
			WebviewUserDataPath:           webviewDataDir,
			AdditionalBrowserArgs:         []string{"--autoplay-policy=no-user-gesture-required"},
		}
		opts.Linux = application.LinuxOptions{DisableQuitOnLastWindowClosed: true}
	}
	wailsApp = application.New(opts)

	// Inicializar Engine y Handler compartidos (misma lógica que App.NewApp).
	eng, handler := createEngineAndHandler()
	if bgFileServer != nil && eng != nil && eng.ConfigManager() != nil {
		bgFileServer.root.Store(eng.ConfigManager().RootDir())
	}

	// Inyectar icono del tray al SystemService (evita go:embed con .. en el servicio).
	services.SetAppIcon(trayIcon)
	// Inyectar la carpeta News/ embebida: las noticias del launcher se leen
	// de aquí, así funcionan sin red y sin servidor de desarrollo.
	services.SetLocalNewsFS(newsFS)

	// Servicio de notificaciones del sistema (Windows/macOS/Linux): lo crea Wails
	// y lo registra para que arranque con la app; el SystemService lo usa para
	// los avisos de instalación y de arranque de Minecraft.
	if !isAndroid {
		notifyService := notifications.New()
		wailsApp.RegisterService(application.NewService(notifyService))
		services.SetNotificationService(notifyService)
	}

	// Registro de servicios por dominio (nueva API). El callback de raíz
	// permite que los fondos importados sigan sirviéndose desde el WorkDir
	// nuevo cuando el usuario mueve la carpeta sin cerrar la app.
	registerDomainServices(wailsApp, eng, handler, func(root string) {
		if bgFileServer != nil && root != "" {
			bgFileServer.root.Store(root)
		}
	})

	// Fábrica de la ventana principal: crea la inicial y permite
	// recrearla desde el tray si fue destruida (cierre sin bandeja).
	// También la usa el aviso de segunda instancia.
	windowOpts := application.WebviewWindowOptions{
		Name:             "main",
		Title:            "StepLauncher",
		BackgroundColour: application.NewRGB(0, 0, 0),
		BackgroundType:   application.BackgroundTypeSolid,
		URL:              "/",
	}
	if !isAndroid {
		windowOpts.Width = 1024
		windowOpts.Height = 600
		windowOpts.MinWidth = 950
		windowOpts.MinHeight = 600
	}
	openMainWindow = func() {
		wailsApp.Window.NewWithOptions(windowOpts)
	}
	openMainWindow()
	services.SetMainWindowFactory(openMainWindow)

	// Run bloquea hasta que la aplicación se cierra. Si ocurre un error,
	// se registra y se sale.
	if err := wailsApp.Run(); err != nil {
		log.Fatal(err)
	}
}

// bringMainWindowToFront muestra y enfoca la ventana principal ante una
// segunda ejecución: restaura si está minimizada y la recrea si fue
// destruida. Sin E/S ni locks (la llama una goroutine secundaria).
func bringMainWindowToFront(wailsApp *application.App, reopen func()) {
	if wailsApp == nil {
		return
	}
	if win, ok := wailsApp.Window.Get("main"); ok && win != nil {
		if win.IsMinimised() {
			win.Restore()
		}
		win.Show()
		win.Focus()
		return
	}
	if reopen == nil {
		return
	}
	reopen()
	if win, ok := wailsApp.Window.Get("main"); ok && win != nil {
		win.Show()
		win.Focus()
	}
}

func defaultConfigDir() string {
	return engineconfig.LoadBootstrap().ResolveWorkDir()
}

// stableWebviewDataDir devuelve la carpeta fija de datos del WebView2
// (<workDir>/WebView2) y la crea. Vacío = ruta por defecto de Wails
// (solo si falla la creación, para no impedir el arranque).
func stableWebviewDataDir(workDir string) string {
	if workDir == "" {
		return ""
	}
	dir := filepath.Join(workDir, "WebView2")
	if err := os.MkdirAll(dir, 0755); err != nil {
		log.Printf("[webview] no se pudo crear %s: %v (se usa la ruta por defecto)", dir, err)
		return ""
	}
	return dir
}

// cleanupLegacyWebviewData borra las carpetas huérfanas que dejaba el
// comportamiento anterior (una por exe versionado en %APPDATA%). Solo
// toca directorios con pinta de release vieja (steplauncher-*-v*.exe) y
// nunca la carpeta del exe en ejecución. Best-effort: los errores se
// ignoran para no bloquear el arranque.
func cleanupLegacyWebviewData() {
	if runtime.GOOS != "windows" {
		return
	}
	base, err := os.UserConfigDir()
	if err != nil || base == "" {
		return
	}
	current := ""
	if exe, err := os.Executable(); err == nil {
		current = strings.ToLower(filepath.Base(exe))
	}
	entries, err := os.ReadDir(base)
	if err != nil {
		return
	}
	for _, e := range entries {
		if !e.IsDir() {
			continue
		}
		lower := strings.ToLower(e.Name())
		if !strings.HasPrefix(lower, "steplauncher-") || !strings.HasSuffix(lower, ".exe") {
			continue
		}
		// Solo releases versionadas (…-v2.5.0….exe): la carpeta del exe
		// actual (steplauncher.exe) sigue viva y no se toca.
		if !strings.Contains(lower, "-v") || lower == current {
			continue
		}
		full := filepath.Join(base, e.Name())
		if err := os.RemoveAll(full); err != nil {
			log.Printf("[webview] no se pudo limpiar %s: %v", full, err)
			continue
		}
		log.Printf("[webview] carpeta huérfana eliminada: %s", full)
	}
}

// createEngineAndHandler replica la inicialización que hacía App.NewApp.
func createEngineAndHandler() (*engine.Engine, *app.App) {
	eng, err := engine.NewEngine()
	if err != nil {
		log.Printf("Engine init error: %v", err)
		eng = nil
	}
	cfgPath := filepath.Join(defaultConfigDir(), "launcher_config.json")
	if eng != nil {
		cfgPath = filepath.Join(eng.ConfigManager().RootDir(), "launcher_config.json")
	}
	handler := app.NewApp(eng, cfgPath)
	return eng, handler
}

// registerDomainServices crea y registra los servicios por dominio.
func registerDomainServices(wailsApp *application.App, eng *engine.Engine, handler *app.App, onRootChange func(string)) {
	systemService := services.NewSystemService(wailsApp, handler, eng)
	configService := services.NewConfigService(handler, eng)
	instanceService := services.NewInstanceService(handler, eng)
	gameService := services.NewGameService(eng)
	downloadService := services.NewDownloadService(eng)
	accountService := services.NewAccountService(handler, eng)
	modLoaderService := services.NewModLoaderService(eng)
	modsService := services.NewModsService(eng)
	appearanceService := services.NewAppearanceService(handler, eng)
	javaService := services.NewJavaService(eng)
	stepRuntimeService := services.NewStepRuntimeService(eng)

	wailsApp.RegisterService(application.NewService(systemService))
	wailsApp.RegisterService(application.NewService(configService))
	wailsApp.RegisterService(application.NewService(instanceService))
	wailsApp.RegisterService(application.NewService(gameService))
	wailsApp.RegisterService(application.NewService(downloadService))
	wailsApp.RegisterService(application.NewService(accountService))
	wailsApp.RegisterService(application.NewService(modLoaderService))
	wailsApp.RegisterService(application.NewService(modsService))
	wailsApp.RegisterService(application.NewService(appearanceService))
	wailsApp.RegisterService(application.NewService(javaService))
	wailsApp.RegisterService(application.NewService(stepRuntimeService))

	// Los bindings siguen apuntando a estas mismas instancias: al migrar la
	// carpeta solo se sustituyen sus punteros interiores a motor/handler.
	services.RegisterRuntimeSetters(
		systemService, configService, instanceService, gameService, downloadService,
		accountService, modLoaderService, modsService, appearanceService, javaService,
		stepRuntimeService,
	)
	services.SetRuntimeCurrent(eng, handler)
	services.SetRuntimeRootCallback(onRootChange)
}
