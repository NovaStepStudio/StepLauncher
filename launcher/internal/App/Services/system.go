package services

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"os/exec"
	"strings"
	"sync/atomic"

	"StepLauncher/internal/App"
	engine "StepLauncher/internal/App/Engine"
	tray "StepLauncher/internal/App/Tray"
	engineconfig "StepLauncher/internal/Config/Engine"
	news "StepLauncher/internal/System/News"
	platform "StepLauncher/internal/System/Platform"
	utils "StepLauncher/internal/System/Utils"

	"github.com/wailsapp/wails/v3/pkg/application"
	"github.com/wailsapp/wails/v3/pkg/events"
)

// SystemService gestiona lifecycle, directorios, updater y diagnostics.
type SystemService struct {
	ctx     context.Context
	app     *application.App
	handler *app.App
	engine  *engine.Engine
	tray    *tray.Tray
	// launch sigue el lanzamiento de Minecraft pendiente de confirmar para el
	// aviso del sistema (ver notifications.go).
	launch launchWatch
	// migrating evita dos mudanzas a la vez (solo uso atómico, sin cerrojos
	// alrededor de E/S).
	migrating atomic.Bool
}

func NewSystemService(wailsApp *application.App, handler *app.App, eng *engine.Engine) *SystemService {
	return &SystemService{app: wailsApp, handler: handler, engine: eng}
}

var appIcon []byte

// SetAppIcon inyecta el icono del tray (embed desde main para evitar go:embed con ..).
func SetAppIcon(b []byte) { appIcon = b }

var mainWindowFactory func()

// SetMainWindowFactory inyecta cómo recrear la ventana principal si el
// cierre sin bandeja la destruyó (el tray la reabre desde su menú).
func SetMainWindowFactory(fn func()) { mainWindowFactory = fn }

// runtimeBridge implementa app.RuntimeBridge con la API de Wails v3.
type runtimeBridge struct {
	app *application.App
}

type DirectorySettings = engine.DirectoryInfo

type LauncherVersionInfo struct {
	CurrentVersion string `json:"currentVersion"`
	AppName        string `json:"appName"`
	AppAuthor      string `json:"appAuthor"`
	UpdaterState   string `json:"updaterState"`
	UpdaterVersion string `json:"updaterVersion"`
}

func defaultConfigDir() string {
	return engineconfig.LoadBootstrap().ResolveWorkDir()
}

func (s *SystemService) BootstrapComplete(durationMs int, failedSteps int) {
	if s.engine == nil || s.engine.Logger() == nil {
		return
	}
	if failedSteps > 0 {
		s.engine.Logger().Warn("[Bootstrap] completado en %dms con %d pasos fallidos", durationMs, failedSteps)
	} else {
		s.engine.Logger().System("[Bootstrap] completado en %dms", durationMs)
	}
}

func (s *SystemService) BootstrapLog(level, message string) {
	if s.engine == nil || s.engine.Logger() == nil {
		return
	}
	switch level {
	case "error":
		s.engine.Logger().Error("[Bootstrap] %s", message)
	case "warn":
		s.engine.Logger().Warn("[Bootstrap] %s", message)
	case "success", "info":
		s.engine.Logger().Info("[Bootstrap] %s", message)
	case "debug":
		s.engine.Logger().Debug("[Bootstrap] %s", message)
	default:
		s.engine.Logger().Info("[Bootstrap] %s", message)
	}
}

func (s *SystemService) EngineConfig() engineconfig.Config {
	if s.engine == nil {
		return engineconfig.DefaultConfig()
	}
	return s.engine.Config()
}

func (s *SystemService) EngineInfo() engine.EngineInfo {
	if s.engine == nil {
		return engine.EngineInfo{}
	}
	return s.engine.EngineInfo()
}

func (s *SystemService) GetAppVersion() string {
	return s.GetLauncherVersionInfo().CurrentVersion
}

func (s *SystemService) GetDirectorySettings() DirectorySettings {
	if s.engine == nil {
		return DirectorySettings{}
	}
	return s.engine.DirectoryInfo()
}

func (s *SystemService) GetFirstLaunch() bool {
	if s.handler == nil {
		return false
	}
	return s.handler.GetFirstLaunch()
}

func (s *SystemService) GetLauncherVersionInfo() LauncherVersionInfo {
	cur := engineconfig.AppVersion
	state := "unconfigured"
	uver := ""
	if s.app != nil && s.app.Updater != nil {
		state = string(s.app.Updater.State())
		uver = s.app.Updater.CurrentVersion()
		if uver != "" {
			cur = uver
		}
	}
	if cur == "" {
		cur = "2.5.1"
	}
	return LauncherVersionInfo{
		CurrentVersion: cur,
		AppName:        engineconfig.AppName,
		AppAuthor:      engineconfig.AppAuthor,
		UpdaterState:   state,
		UpdaterVersion: uver,
	}
}

func (s *SystemService) LocalAssetsDir() string {
	return s.handler.LocalAssetsDir()
}

func (s *SystemService) GetMojangNews(force bool) (news.MojangNewsPayload, error) {
	if s.handler == nil {
		return news.MojangNewsPayload{}, errors.New("handler no disponible")
	}
	return s.handler.GetMojangNews(force)
}

func (s *SystemService) GetFeaturedMojangNews(force bool) (news.FeaturedMojangPayload, error) {
	if s.handler == nil {
		return news.FeaturedMojangPayload{}, errors.New("handler no disponible")
	}
	return s.handler.GetFeaturedMojangNews(force)
}

func (s *SystemService) GetJavaPatchNotes(force bool) (news.JavaPatchPayload, error) {
	if s.handler == nil {
		return news.JavaPatchPayload{}, errors.New("handler no disponible")
	}
	return s.handler.GetJavaPatchNotes(force)
}

func (s *SystemService) RefreshMojangCache(force bool) {
	if s.handler != nil {
		s.handler.RefreshMojangCache(force)
	}
}

// IsNewsEnabled dice si las noticias están activadas (defecto true).
func (s *SystemService) IsNewsEnabled() bool {
	if s.handler == nil {
		return true
	}
	return s.handler.IsNewsEnabled()
}

// SetNewsEnabled persiste el interruptor de noticias de Minecraft.
func (s *SystemService) SetNewsEnabled(v bool) error {
	if s.handler == nil {
		return errors.New("handler no disponible")
	}
	return s.handler.SetNewsEnabled(v)
}

func (s *SystemService) MojangCacheStatus() news.CacheStatus {
	if s.handler == nil {
		return news.CacheStatus{}
	}
	return s.handler.MojangCacheStatus()
}

func (s *SystemService) ClearMojangCache() error {
	if s.handler == nil {
		return errors.New("handler no disponible")
	}
	return s.handler.ClearMojangCache()
}

func (s *SystemService) OpenPath(path string) error {
	if platform.IsAndroid() {
		// Android no tiene explorador de archivos de escritorio: intentar
		// xdg-open desde la app no tiene permiso y solo produce errores.
		return errors.New("abrir carpetas no está disponible en Android")
	}
	if s.engine == nil {
		return errors.New("engine no disponible")
	}
	return s.engine.OpenPath(path)
}

func (s *SystemService) PickDirectory() (string, error) {
	if platform.IsAndroid() {
		// El selector SAF de Android entrega archivos, no carpetas escribibles.
		// En Android la ubicación siempre es la carpeta interna de la app.
		return "", errors.New("en Android el launcher usa su carpeta del almacenamiento compartido")
	}
	if s.app == nil {
		return "", errors.New("aplicación no disponible")
	}
	return s.app.Dialog.OpenFile().SetTitle("Seleccionar carpeta de trabajo del launcher").
		CanChooseDirectories(true).CanChooseFiles(false).PromptForSingleSelection()
}

func (s *SystemService) ReadAbsoluteFile(path string) ([]byte, error) {
	if s.handler == nil {
		return nil, errors.New("handler no disponible")
	}
	return s.handler.ReadAbsoluteFile(path)
}

func (s *SystemService) ReadLocalFile(rel string) ([]byte, error) {
	return s.handler.ReadLocalFile(rel)
}

func (s *SystemService) RestartApp() error {
	if platform.IsAndroid() {
		// No se puede relanzar el proceso desde un APK con exec.Command.
		return errors.New("reiniciar no está disponible en Android")
	}
	if s.app == nil {
		return errors.New("aplicación no disponible")
	}
	exe, err := os.Executable()
	if err != nil {
		return err
	}
	cmd := exec.Command(exe)
	if err := cmd.Start(); err != nil {
		return err
	}
	s.app.Quit()
	return nil
}

func (s *SystemService) ServiceShutdown() error {
	if s.tray != nil {
		s.tray.Shutdown()
	}
	if s.handler != nil {
		s.handler.Shutdown()
	}
	if s.engine != nil {
		s.engine.Shutdown()
	}
	return nil
}

func (s *SystemService) ServiceStartup(ctx context.Context, options application.ServiceOptions) error {
	s.ctx = ctx
	// Android no tiene bandeja ni ventana de escritorio: el tray solo se crea
	// en escritorio, pero los eventos siguen llegando al frontend.
	if !platform.IsAndroid() {
		s.tray = tray.New(s.app, s.engine, s.handler)
	}
	s.handler.SetRuntimeBridge(&runtimeBridge{app: s.app})
	eventCallback := func(eventType string, data []byte) {
		s.app.Event.Emit(eventType, string(data))
		if s.tray != nil {
			s.tray.OnEngineEvent(eventType)
		}
		// Avisos del sistema (instalación terminada / arranque de Minecraft):
		// solo con su ajuste activo (notifications.go).
		s.onEngineNotifications(eventType, data)
	}
	s.handler.SetEventCallback(eventCallback)
	// Tras una mudanza de carpeta se crea un motor nuevo: el mismo puente de
	// eventos y de nativo deben quedar conectados al que venga.
	SetRuntimeEventCallback(eventCallback)
	SetRuntimeApp(s.app)
	s.handler.Startup()
	if !platform.IsAndroid() {
		s.tray.Setup(appIcon)
		if mainWindowFactory != nil {
			factory := mainWindowFactory
			s.tray.SetReopen(func() { factory() })
		}
		s.hookCloseToTray()
		// Pantalla completa guardada: se aplica al arrancar para que el
		// launcher abra como lo dejó el usuario.
		if s.handler.GetLauncherFullscreen() {
			s.applyLauncherFullscreen(true)
		}
	}
	return nil
}

// hookCloseToTray decide qué pasa al cerrar la ventana: con el ajuste activo la
// cancela y la esconde en la bandeja; sin él cierra el launcher de verdad. Hace
// falta el Quit porque DisableQuitOnLastWindowClosed deja el proceso vivo
// aunque no quede ninguna ventana: sin esto el icono de la bandeja se quedaba
// colgado y el ajuste "Minimizar a la bandeja al cerrar" no se notaba.
func (s *SystemService) hookCloseToTray() {
	if s.app == nil {
		return
	}
	win, ok := s.app.Window.Get("main")
	if !ok || win == nil {
		return
	}
	win.RegisterHook(events.Common.WindowClosing, func(event *application.WindowEvent) {
		if s.handler != nil && s.handler.GetTrayOnClose() {
			event.Cancel()
			win.Hide()
			return
		}
		s.app.Quit()
	})
}

// ReloadWindow recarga la interfaz de la ventana principal (equivalente a F5).
func (s *SystemService) ReloadWindow() {
	if win, ok := s.app.Window.Get("main"); ok && win != nil {
		win.Reload()
	}
}

// OpenHomepage abre la página principal del launcher en el navegador externo.
func (s *SystemService) OpenHomepage() {
	if s.app != nil {
		_ = s.app.Browser.OpenURL("https://stepgame.pages.dev")
	}
}

// OpenExternalLink abre una URL en el navegador por defecto del usuario
// (nunca dentro de Wails: los <a> del frontend la llaman en vez de navegar).
func (s *SystemService) OpenExternalLink(url string) error {
	if s.app == nil {
		return errors.New("aplicación no disponible")
	}
	lowered := strings.ToLower(url)
	if strings.HasPrefix(lowered, "https://") || strings.HasPrefix(lowered, "http://") {
		return s.app.Browser.OpenURL(url)
	}
	return errors.New("URL externa inválida")
}

// SetDirectoryMode se mantiene por compatibilidad con clientes antiguos:
// ahora delega en la migración completa, sin reiniciar la app.
func (s *SystemService) SetDirectoryMode(mode string, customPath string) error {
	return s.MigrateDirectory(mode, customPath)
}

// MigrateDirectory mueve todo el contenido del launcher a la carpeta elegida
// y adapta el motor en caliente. La llamada devuelve enseguida: el trabajo va
// en una goroutine y avanza al frontend con eventos para que el bootstrap
// sirva de pausa. Así ningún binding queda bloqueado durante la copia.
func (s *SystemService) MigrateDirectory(mode string, customPath string) error {
	m := engineconfig.DirMode(mode)
	if strings.TrimSpace(string(m)) == "" {
		m = engineconfig.ModeNormal
	}
	switch m {
	case engineconfig.ModeNormal, engineconfig.ModeMinecraft, engineconfig.ModePortable, engineconfig.ModeCustom:
	default:
		return fmt.Errorf("modo de directorio invalido: %s", mode)
	}
	if m == engineconfig.ModeCustom && strings.TrimSpace(customPath) == "" {
		return errors.New("la ruta personalizada no puede estar vacía")
	}
	if !s.migrating.CompareAndSwap(false, true) {
		return errors.New("ya hay un cambio de carpeta en curso")
	}
	eng := s.engine
	if eng == nil {
		s.migrating.Store(false)
		return errors.New("engine no disponible")
	}

	go func() {
		defer s.migrating.Store(false)
		report := func(progress utils.MoveProgress) {
			s.emitMigrationEvent("directory:migration-progress", progress)
		}
		if err := eng.MigrateDirectory(m, customPath, report); err != nil {
			s.emitMigrationDone(false, err.Error(), "")
			return
		}
		if err := ReloadRuntime(); err != nil {
			s.emitMigrationDone(false, "No se pudo adaptar el launcher a la nueva carpeta: "+err.Error(), "")
			return
		}
		runtimeRegistry.mu.Lock()
		root := ""
		if runtimeRegistry.engine != nil {
			root = runtimeRegistry.engine.ConfigManager().RootDir()
		}
		runtimeRegistry.mu.Unlock()
		s.emitMigrationDone(true, "", root)
	}()
	return nil
}

// emitMigrationEvent publica un evento al frontend sin bloquear ni retener
// cerrojos: el callback del motor solo serializa un struct pequeño.
func (s *SystemService) emitMigrationEvent(name string, payload any) {
	if s.app == nil {
		return
	}
	data, err := json.Marshal(payload)
	if err != nil {
		return
	}
	s.app.Event.Emit(name, string(data))
}

func (s *SystemService) emitMigrationDone(ok bool, message, workDir string) {
	s.emitMigrationEvent("directory:migration-done", map[string]any{
		"ok":      ok,
		"message": message,
		"workDir": workDir,
	})
}

// GetStartWithSystem dice si el launcher arranca con el sistema.
func (s *SystemService) GetStartWithSystem() bool {
	if platform.IsAndroid() || s.handler == nil {
		return false
	}
	return s.handler.GetStartWithSystem()
}

// SetStartWithSystem crea o quita el autostart del sistema.
func (s *SystemService) SetStartWithSystem(v bool) error {
	if platform.IsAndroid() {
		return nil
	}
	if s.handler == nil {
		return errors.New("app no disponible")
	}
	return s.handler.SetStartWithSystem(v)
}

// GetLauncherFullscreen dice si el launcher abre a pantalla completa.
func (s *SystemService) GetLauncherFullscreen() bool {
	if platform.IsAndroid() || s.handler == nil {
		return false
	}
	return s.handler.GetLauncherFullscreen()
}

// SetLauncherFullscreen persiste la pantalla completa y la aplica en
// vivo a la ventana principal (sin bloquear: es una llamada rápida).
func (s *SystemService) SetLauncherFullscreen(v bool) error {
	if platform.IsAndroid() {
		// La APK no tiene ventana que maximizar: se persiste el ajuste para el
		// escritorio pero no se aplica ningún cambio de ventana.
		if s.handler != nil {
			s.handler.SetLauncherFullscreen(v)
		}
		return nil
	}
	if s.handler == nil {
		return errors.New("app no disponible")
	}
	s.handler.SetLauncherFullscreen(v)
	s.applyLauncherFullscreen(v)
	return nil
}

// applyLauncherFullscreen lleva la ventana principal a pantalla completa
// o la devuelve a ventana. Sin app o sin ventana no hace nada.
func (s *SystemService) applyLauncherFullscreen(v bool) {
	if platform.IsAndroid() || s.app == nil {
		return
	}
	win, ok := s.app.Window.Get("main")
	if !ok || win == nil {
		return
	}
	if v {
		win.Fullscreen()
	} else {
		win.UnFullscreen()
	}
}

func (s *SystemService) SetFirstLaunchDone() {
	if s.handler != nil {
		s.handler.SetFirstLaunchDone()
	}
}

func (s *SystemService) UpdateEngineConfig(cfg engineconfig.Config) {
	if s.engine == nil {
		return
	}
	s.engine.UpdateConfig(cfg)
}

func (b *runtimeBridge) OpenFileDialog(title string, filters []app.FileFilter) (string, error) {
	if b.app == nil {
		return "", errors.New("aplicación no disponible")
	}
	dlg := b.app.Dialog.OpenFile().SetTitle(title)
	for _, f := range filters {
		dlg.AddFilter(f.DisplayName, f.Pattern)
	}
	return dlg.PromptForSingleSelection()
}

func (b *runtimeBridge) OpenDirectoryDialog(title string) (string, error) {
	if b.app == nil {
		return "", errors.New("aplicación no disponible")
	}
	return b.app.Dialog.OpenFile().SetTitle(title).CanChooseDirectories(true).CanChooseFiles(false).PromptForSingleSelection()
}

func (b *runtimeBridge) BrowserOpenURL(url string) {
	if b.app != nil {
		_ = b.app.Browser.OpenURL(url)
	}
}

func (b *runtimeBridge) HideMainWindow() {
	if b.app == nil {
		return
	}
	if win, ok := b.app.Window.Get("main"); ok && win != nil {
		win.Hide()
	}
}

func (b *runtimeBridge) ShowMainWindow() {
	if b.app == nil {
		return
	}
	if win, ok := b.app.Window.Get("main"); ok && win != nil {
		if win.IsMinimised() {
			win.Restore()
		}
		win.Show()
		win.Focus()
	}
}

func (b *runtimeBridge) Quit() {
	if b.app != nil {
		b.app.Quit()
	}
}
