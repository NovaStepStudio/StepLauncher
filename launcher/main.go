package main

import (
	"embed"
	"log"
	"os"
	"path/filepath"
	"runtime"
	"strings"

	app "StepLauncher/internal/App"
	engine "StepLauncher/internal/App/Engine"
	services "StepLauncher/internal/App/Services"
	engineconfig "StepLauncher/internal/Config/Engine"
	updaterworker "StepLauncher/internal/System/Updater"

	"github.com/wailsapp/wails/v3/pkg/application"
	"github.com/wailsapp/wails/v3/pkg/services/notifications"
	"github.com/wailsapp/wails/v3/pkg/updater"
)

// Wails embebe los archivos del frontend compilado dentro del binario.
// Cualquier archivo de frontend/dist se incrusta y queda disponible para el
// frontend. Ver https://pkg.go.dev/embed para más información.

// Repositorio de releases contra el que comprueba actualizaciones,
// directo a GitHub sin APIs externas intermedias.
const updateRepo = "NovaStepStudio/StepLauncher"

// Identificador único de instancia (igual que productIdentifier de
// build/config.yml): la segunda ejecución avisa a la primera y se cierra.
const singleInstanceID = "dev.github.novastepstudio.steplauncher"

//go:embed all:frontend/dist
var assets embed.FS

//go:embed build/apptray.png
var trayIcon []byte

//go:embed all:News
var newsFS embed.FS

func main() {
	// Limpieza best-effort de carpetas WebView2 huérfanas de updates
	// viejas (no bloquea el arranque si falla).
	cleanupLegacyWebviewData()
	// Ruta estable para los datos del WebView2 (<workDir>/WebView2):
	// por defecto Wails usa %APPDATA%/[nombre del exe] y, como cada
	// release versiona el exe, cada update dejaba una carpeta nueva.
	webviewDataDir := stableWebviewDataDir(defaultConfigDir())
	// La fábrica se asigna tras crear la app; el aviso de segunda instancia
	// la usa para recrear la ventana si fue destruida (cierre sin bandeja).
	var wailsApp *application.App
	var openMainWindow func()
	wailsApp = application.New(application.Options{
		Name:        "StepLauncher",
		Description: "Launcher de Minecraft de StepNick",
		Flags: map[string]any{
			"version": engineconfig.AppVersion,
		},
		Assets: application.AssetOptions{
			Handler: application.AssetFileServerFS(assets),
		},
		// Segunda ejecución: avisa a la primera (la muestra) y se cierra,
		// sin abrir otro proceso con su ventana y su bandeja.
		SingleInstance: &application.SingleInstanceOptions{
			UniqueID: singleInstanceID,
			ExitCode: 0,
			OnSecondInstanceLaunch: func(application.SecondInstanceData) {
				// Corre en una goroutine secundaria: no bloquea ni toca
				// E/S, solo muestra la ventana (rápido y sin locks).
				bringMainWindowToFront(wailsApp, openMainWindow)
			},
		},
		// La música de fondo se reproduce con Howler en el frontend; WebView2
		// bloquea por defecto el audio que arranca sin gesto del usuario
		// (reintentos automáticos, cambio de pista), así que se desactiva esa
		// política.
		Windows: application.WindowsOptions{
			DisableQuitOnLastWindowClosed: true,
			WebviewUserDataPath:           webviewDataDir,
			AdditionalBrowserArgs:         []string{"--autoplay-policy=no-user-gesture-required"},
		},
		Linux: application.LinuxOptions{
			DisableQuitOnLastWindowClosed: true,
		},
	})

	// Inicializar Engine y Handler compartidos (misma lógica que App.NewApp).
	eng, handler := createEngineAndHandler()

	// Inyectar icono del tray al SystemService (evita go:embed con .. en el servicio).
	services.SetAppIcon(trayIcon)
	// Inyectar la carpeta News/ embebida: las noticias del launcher se leen
	// de aquí, así funcionan sin red y sin servidor de desarrollo.
	services.SetLocalNewsFS(newsFS)

	// Servicio de notificaciones del sistema (Windows/macOS/Linux): lo crea Wails
	// y lo registra para que arranque con la app; el SystemService lo usa para
	// los avisos de instalación y de arranque de Minecraft.
	notifyService := notifications.New()
	wailsApp.RegisterService(application.NewService(notifyService))
	services.SetNotificationService(notifyService)

	// Registro de servicios por dominio (nueva API).
	registerDomainServices(wailsApp, eng, handler)

	// Inicializa el updater Wails3 con provider GitHub en modo headless.
	// La UI personalizada (Update.vue) escucha los eventos wails:updater:*
	// y muestra el prompt "¿Quieres actualizar? Actualizar Ahora / Más tarde".
	// Sin ventana builtin: el frontend controla todo el flujo.
	if err := initWailsUpdater(wailsApp); err != nil {
		log.Printf("[updater] no se pudo inicializar: %v", err)
	}

	// Fábrica de la ventana principal: crea la inicial y permite
	// recrearla desde el tray si fue destruida (cierre sin bandeja).
	// También la usa el aviso de segunda instancia.
	openMainWindow = func() {
		wailsApp.Window.NewWithOptions(application.WebviewWindowOptions{
			Name:             "main",
			Title:            "StepLauncher",
			Width:            1024,
			Height:           600,
			MinWidth:         950,
			MinHeight:        600,
			BackgroundColour: application.NewRGB(0, 0, 0),
			BackgroundType:   application.BackgroundTypeSolid,
			URL:              "/",
		})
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
func registerDomainServices(wailsApp *application.App, eng *engine.Engine, handler *app.App) {
	systemService := services.NewSystemService(wailsApp, handler, eng)
	configService := services.NewConfigService(handler, eng)
	instanceService := services.NewInstanceService(handler, eng)
	gameService := services.NewGameService(eng)
	downloadService := services.NewDownloadService(eng)
	accountService := services.NewAccountService(handler, eng)
	modLoaderService := services.NewModLoaderService(eng)
	modsService := services.NewModsService(eng)
	appearanceService := services.NewAppearanceService(handler, eng)

	wailsApp.RegisterService(application.NewService(systemService))
	wailsApp.RegisterService(application.NewService(configService))
	wailsApp.RegisterService(application.NewService(instanceService))
	wailsApp.RegisterService(application.NewService(gameService))
	wailsApp.RegisterService(application.NewService(downloadService))
	wailsApp.RegisterService(application.NewService(accountService))
	wailsApp.RegisterService(application.NewService(modLoaderService))
	wailsApp.RegisterService(application.NewService(modsService))
	wailsApp.RegisterService(application.NewService(appearanceService))
}

// initWailsUpdater configura app.Updater con el provider oficial de
// GitHub Releases en headless, directo contra el repositorio.
// La UI personalizada (Update.vue) escucha los eventos wails:updater:*
// y muestra el prompt "¿Quieres actualizar? Actualizar Ahora / Más tarde".
// Sin ventana builtin: el frontend controla todo el flujo.
// La instalación en sí la aplica el flujo legacy (Engine/Update.go):
// en Windows descarga el *-installer.exe y cierra el game.
func initWailsUpdater(app *application.App) error {
	provider, err := updaterworker.NewGithubProvider(updateRepo)
	if err != nil {
		return err
	}
	return app.Updater.Init(updater.Config{
		CurrentVersion: engineconfig.AppVersion,
		Providers:      []updater.Provider{provider},
		Window:         updater.WindowNone,
	})
}
