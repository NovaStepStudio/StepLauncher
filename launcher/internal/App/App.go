package app

import (
	"encoding/json"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"sync"
	"time"

	engine "StepLauncher/internal/App/Engine"
	"StepLauncher/internal/App/Startup"
	"StepLauncher/internal/Config"
	assets "StepLauncher/internal/Media/Assets"
	news "StepLauncher/internal/System/News"
	platform "StepLauncher/internal/System/Platform"
	"StepLauncher/internal/System/Presence"
)

type App struct {
	engine  *engine.Engine
	config  *config.Manager
	assets  *assets.Manager
	news    *news.Manager
	rp      *presence.Manager
	runtime RuntimeBridge

	firstLaunchPending bool

	// Partidas en marcha por versión, con su nombre de instancia (vacío si la
	// partida viene de una versión suelta). La presencia y la ventana se guían
	// por eventos, no por registros vivos que pueden quedar colgados.
	gameMu      sync.Mutex
	activeGames map[string]string

	// presenceStart es el arranque del launcher (ms). El Rich Presence cuenta
	// siempre desde aquí: lanzar o cerrar una partida no reinicia el reloj y al
	// salir de Minecraft vuelve el tiempo acumulado del launcher.
	presenceStart int64
	// presenceMu protege uiSection: la escriben los bindings del frontend y la
	// leen los eventos del juego.
	presenceMu sync.Mutex
	// uiSection es la última sección abierta en la interfaz y uiTarget el
	// elemento abierto en ella (una noticia, una instancia): al terminar una
	// partida la presencia vuelve a ese par.
	uiSection string
	uiTarget  string
}

func NewApp(eng *engine.Engine, configPath string) *App {
	_, statErr := os.Stat(configPath)
	cfgMgr := config.NewManager(configPath)
	if eng != nil && eng.Logger() != nil {
		cfgMgr.SetLogFn(func(f string, a ...interface{}) { eng.Logger().Info(f, a...) })
	}
	rootDir := filepath.Dir(configPath)
	if eng != nil && eng.ConfigManager() != nil {
		rootDir = eng.ConfigManager().RootDir()
	}
	a := &App{
		engine:             eng,
		config:             cfgMgr,
		rp:                 presence.NewManager(),
		firstLaunchPending: os.IsNotExist(statErr),
		activeGames:        make(map[string]string),
		presenceStart:      time.Now().UnixMilli(),
		uiSection:          presenceSectionMenu,
	}
	a.rp.SetLogFn(func(f string, args ...interface{}) {
		a.logf("[RichPresence] "+f, args...)
	})
	a.news = news.NewManager(rootDir, func(f string, args ...interface{}) {
		a.logf(f, args...)
	})
	a.initAssets(rootDir)
	a.applyLogRetention()
	return a
}

// applyLogRetention aplica los topes de registros guardados en la config
// (0 = sin límite). Se llama al arrancar y cada vez que se guardan los
// ajustes: recorta la carpeta sin esperar a la siguiente apertura.
func (a *App) applyLogRetention() {
	if a.engine == nil || a.config == nil {
		return
	}
	applied := a.config.Get().GameLogs.GameLogsConfigValue()
	if logger := a.engine.Logger(); logger != nil {
		logger.SetRetention(applied.KeepDays, 0)
	}
	if applied.KeepDays > 0 || applied.MaxSizeMB > 0 {
		a.engine.PruneLogs(applied.KeepDays, applied.MaxSizeMB)
	}
}

func (a *App) logf(format string, args ...interface{}) {
	if a.engine == nil || a.engine.Logger() == nil {
		return
	}
	a.engine.Logger().Info(format, args...)
}

func (a *App) initAssets(rootDir string) {
	a.assets = assets.NewManager(rootDir)
	if err := a.assets.Ensure(); err != nil {
		a.logf("[Assets] WARN: no se pudo crear launcher_assets.json: %v", err)
		return
	}
	if a.config != nil {
		for _, reg := range []struct{ key, file string }{
			{config.ExtraKeyAssets, config.FileAssets},
			{config.ExtraKeyAccounts, config.FileAccounts},
			{config.ExtraKeyHistory, config.FileHistory},
			{config.ExtraKeyProfiles, config.FileProfiles},
			{config.ExtraKeyCrashHistory, config.FileCrashHistory},
		} {
			if err := a.config.RegisterExtraFile(reg.key, reg.file); err != nil {
				a.logf("[Config] WARN: no se pudo registrar extraData %s: %v", reg.file, err)
			}
		}
	}
}

// SetRuntimeBridge inyecta la implementación de runtime (diálogos, navegador,
// salir) que provee el bootstrap de la aplicación.
func (a *App) SetRuntimeBridge(b RuntimeBridge) {
	a.runtime = b
}

func (a *App) Engine() *engine.Engine {
	return a.engine
}

func (a *App) SetEventCallback(cb engine.EventHandler) {
	if a.news != nil {
		a.news.SetEventCallback(news.EventHandler(cb))
	}
	if a.engine == nil {
		return
	}
	a.engine.SetEventCallback(func(eventType string, data []byte) {
		a.handleRichPresenceEvent(eventType, data)
		if cb != nil {
			cb(eventType, data)
		}
	})
}

func (a *App) Startup() {
	if a.config == nil || a.engine == nil {
		return
	}
	cfg := a.config.Get()
	// Los Java de proveedor viven ahora en runtime/. Si la config guardada
	// todavía apunta a la carpeta java/ vieja, se reescribe antes de aplicar
	// el modo de Java para que el lanzamiento no pierda el binario elegido.
	if a.engine.ConfigManager() != nil {
		workDir := a.engine.ConfigManager().RootDir()
		mc := cfg.MinecraftConfig
		updated := mc
		updated.JavaManagedPath = rewriteLegacyJavaPath(mc.JavaManagedPath, workDir)
		updated.JavaCustomPath = rewriteLegacyJavaPath(mc.JavaCustomPath, workDir)
		updated.JavaSystemPath = rewriteLegacyJavaPath(mc.JavaSystemPath, workDir)
		if updated.JavaManagedPath != mc.JavaManagedPath ||
			updated.JavaCustomPath != mc.JavaCustomPath ||
			updated.JavaSystemPath != mc.JavaSystemPath {
			if err := a.config.UpdateMinecraft(updated); err == nil {
				cfg = a.config.Get()
			}
		}
	}
	a.engine.SetMaxRAM(cfg.Launcher.MaxRAMGB)
	a.engine.SetMaxMbps(cfg.Launcher.MaxMbps)
	a.engine.SetDownloadJava(cfg.Launcher.DownloadJavaEnabled())
	a.engine.SetMinMbps(cfg.Launcher.MinMbps)
	a.engine.SetConcurrentDownloads(cfg.Launcher.ConcurrentDownloads)
	a.engine.SetVerifyIntegrity(cfg.Launcher.VerifyEnabled())
	a.engine.SetVerifyBeforeLaunch(cfg.Launcher.VerifyBeforeLaunchEnabled())
	a.engine.SetDownloadRetry(cfg.Launcher.MaxRetries, cfg.Launcher.StallTimeoutMs, cfg.Launcher.MaxStallRetries, cfg.Launcher.SkipVerifyValue())
	a.engine.SetCacheTTLs(
		cfg.Launcher.CacheTTLManifest,
		cfg.Launcher.CacheTTLAssets,
		cfg.Launcher.CacheTTLVersions,
		cfg.Launcher.CacheTTLModloader,
		cfg.Launcher.CacheTTLJava,
	)
	a.applyMinecraft(cfg.MinecraftConfig)
	a.applyRichPresence(cfg)
	// Migración: purgar entradas huérfanas de gallery heredadas (p. ej. 22 entradas con solo 1 archivo existente).
	// Se ejecuta al arrancar para limpiar instalaciones ya afectadas sin esperar a un cambio manual.
	a.pruneOrphanGallery()
}

func (a *App) applyRichPresence(cfg config.Config) {
	if a.rp == nil {
		return
	}
	// Android no tiene cliente de Discord IPC: estado desactivado siempre.
	if platform.IsAndroid() {
		a.rp.SetEnabled(false)
		return
	}
	a.rp.SetEnabled(cfg.Launcher.RichPresenceEnabled())
	if cfg.Launcher.RichPresenceEnabled() {
		a.setIdlePresence()
	}
}

// setIdlePresence manda la actividad de interfaz (sin partida en marcha) con el
// reloj del launcher: al terminar de jugar vuelve aquí el tiempo acumulado.
func (a *App) setIdlePresence() {
	if a.rp == nil {
		return
	}
	a.presenceMu.Lock()
	section, target := a.uiSection, a.uiTarget
	a.presenceMu.Unlock()
	a.rp.SetActivity(presence.Activity{
		Details: "StepLauncher",
		State:   presenceSectionState(section, target),
		Start:   a.presenceStart,
	})
}

// SetRichPresenceState guarda la sección visible de la interfaz y la refleja en
// la presencia; target es el elemento abierto en ella (una noticia, una
// instancia) y puede ir vacío. Si hay una partida en marcha manda el estado del
// juego. El frontend manda claves ("instances", "news"…), el texto que ve el
// jugador en Discord lo pone el backend.
func (a *App) SetRichPresenceState(section, target string) {
	if a.rp == nil {
		return
	}
	section = strings.ToLower(strings.TrimSpace(section))
	if section == "" {
		section = presenceSectionMenu
	}
	a.presenceMu.Lock()
	a.uiSection = section
	a.uiTarget = presenceText(target)
	a.presenceMu.Unlock()
	if a.hasActiveGame() {
		// Con una partida en marcha manda el estado del juego.
		return
	}
	a.setIdlePresence()
}

func (a *App) handleRichPresenceEvent(eventType string, data []byte) {
	if a.rp == nil {
		return
	}
	switch eventType {
	case "game_starting", "game_started", "game_exited", "game_crashed", "game_stopped":
	default:
		return
	}
	var evt struct {
		Type string `json:"type"`
		Data struct {
			Version      string `json:"version"`
			InstanceName string `json:"instanceName"`
		} `json:"data"`
	}
	if err := json.Unmarshal(data, &evt); err != nil {
		return
	}
	version := evt.Data.Version
	// La instancia manda en el texto: "Lanzando/Jugando <instancia>".
	instance := presenceText(evt.Data.InstanceName)
	startingState := "Lanzando Minecraft"
	playingState := "Jugando Minecraft"
	if instance != "" {
		startingState = "Lanzando " + instance
		playingState = "Jugando " + instance
	}
	name := "StepLauncher"
	if version != "" {
		name = "StepLauncher " + version
	}
	icon, iconText := presenceLoaderIcon(version)
	switch eventType {
	case "game_starting":
		a.markGameRunning(version, instance)
		a.rp.SetActivity(presence.Activity{
			Details:    name,
			State:      startingState,
			Start:      a.presenceStart,
			SmallImage: icon,
			SmallText:  iconText,
		})
	case "game_started":
		a.markGameRunning(version, instance)
		a.rp.SetActivity(presence.Activity{
			Details:    name,
			State:      playingState,
			Start:      a.presenceStart,
			SmallImage: icon,
			SmallText:  iconText,
		})
	default:
		// Fin (salida, crash o parada): si no queda otra partida, la
		// presencia vuelve a la sección de la interfaz con el tiempo
		// acumulado del launcher (el reloj nunca se reinicia).
		a.markGameStopped(version)
		if still, stillInstance := a.activeGame(); still != "" {
			stillName := "StepLauncher " + still
			stillState := "Jugando Minecraft"
			if stillInstance != "" {
				stillState = "Jugando " + stillInstance
			}
			stillIcon, stillIconText := presenceLoaderIcon(still)
			a.rp.SetActivity(presence.Activity{
				Details:    stillName,
				State:      stillState,
				Start:      a.presenceStart,
				SmallImage: stillIcon,
				SmallText:  stillIconText,
			})
		} else {
			a.setIdlePresence()
		}
	}
	a.applyHideLauncher(eventType)
}

// Secciones de la interfaz que el frontend puede reportar al Rich Presence
// (el frontend manda claves; el texto visible en Discord sale de aquí).
const (
	presenceSectionMenu        = "menu"
	presenceSectionInstances   = "instances"
	presenceSectionVersions    = "versions"
	presenceSectionDownloads   = "downloads"
	presenceSectionAccounts    = "accounts"
	presenceSectionNews        = "news"
	presenceSectionSettings    = "settings"
	presenceSectionScreenshots = "screenshots"
	presenceSectionMods        = "mods"
)

// presenceSectionState traduce la sección de la interfaz al texto de la
// actividad. target es el elemento abierto en ella (una noticia, una
// instancia): si falta se usa el texto general de la sección. Una clave
// desconocida (o vacía) vuelve al menú.
func presenceSectionState(section, target string) string {
	target = presenceText(target)
	switch section {
	case presenceSectionInstances:
		if target != "" {
			return "Visualizando " + target
		}
		return "Navegando por Instancias"
	case presenceSectionVersions:
		return "Eligiendo versión"
	case presenceSectionDownloads:
		return "Descargando Minecraft"
	case presenceSectionAccounts:
		return "Gestionando cuentas"
	case presenceSectionNews:
		if target != "" {
			return "Viendo " + target
		}
		return "Viendo las Noticias"
	case presenceSectionSettings:
		return "Ajustando el launcher"
	case presenceSectionScreenshots:
		return "Viendo capturas"
	case presenceSectionMods:
		return "Gestionando mods"
	default:
		return "Navegando por el menú"
	}
}

// presenceText deja un texto apto para Discord: colapsa espacios y corta al
// largo que admite una línea de actividad (128), para que un título de
// noticia o un nombre de instancia largo no tumble la presencia.
func presenceText(text string) string {
	clean := strings.Join(strings.Fields(strings.TrimSpace(text)), " ")
	const maxLen = 110
	runes := []rune(clean)
	if len(runes) <= maxLen {
		return clean
	}
	return strings.TrimSpace(string(runes[:maxLen])) + "…"
}

// presenceLoaderIcon devuelve la clave del icono pequeño del Rich Presence y su
// texto para la versión lanzada. Las claves deben existir como recursos de la
// aplicación de Discord (fabric, forge, legacyfabric, minecraft, neoforge,
// optifine, quilt); sin modloader conocido se usa el icono de Minecraft.
//
// El id que llega del evento no siempre es uno generado por el launcher: puede
// venir de un perfil o de un instalador antiguo ("1.7.10-Forge-10.13.4.1614-1.7.10",
// "1.17.0-Forge10.13.4.1614-1.17.0"), así que se busca el modloader como
// segmento sin distinguir mayúsculas. No se reutiliza modloader.DetectLoaderFromID
// a propósito: ese clasificador decide el plan de ejecución del juego y solo
// acepta los ids que genera el propio launcher.
func presenceLoaderIcon(version string) (string, string) {
	lower := strings.ToLower(strings.TrimSpace(version))
	// El orden importa: "legacyfabric" contiene "fabric" y "neoforge" contiene
	// "forge", así que los más largos van primero.
	loaders := []struct{ token, key, label string }{
		{"legacyfabric", "legacyfabric", "Legacy Fabric"},
		{"fabric", "fabric", "Fabric"},
		{"quilt", "quilt", "Quilt"},
		{"neoforge", "neoforge", "NeoForge"},
		{"forge", "forge", "Forge"},
		{"optifine", "optifine", "OptiFine"},
	}
	for _, l := range loaders {
		if presenceVersionMentions(lower, l.token) {
			return l.key, l.label
		}
	}
	return "minecraft", "Minecraft"
}

// presenceVersionMentions indica si el id de versión (ya en minúsculas)
// menciona el token como segmento: al principio o tras un guion. Cubre los ids
// del launcher ("forge-47.2.0", "fabric-1.21-0.16.0") y los de los
// instaladores antiguos ("1.7.10-Forge-10.13.4.1614-1.7.10").
func presenceVersionMentions(lowerVersion, token string) bool {
	if strings.HasPrefix(lowerVersion, token) {
		return true
	}
	return strings.Contains(lowerVersion, "-"+token)
}

// applyHideLauncher oculta la ventana al empezar a jugar y la restaura al
// salir, solo si el ajuste está activo y no queda otra partida en marcha.
func (a *App) applyHideLauncher(eventType string) {
	// En Android no hay ventana del launcher que ocultar: el juego corre en su
	// propia actividad y el launcher sigue visible en segundo plano.
	if platform.IsAndroid() || a.runtime == nil || a.config == nil || a.engine == nil {
		return
	}
	if !a.config.Get().Launcher.HideLauncherOnLaunch {
		return
	}
	switch eventType {
	case "game_started":
		a.runtime.HideMainWindow()
	case "game_exited", "game_crashed", "game_stopped":
		if !a.hasActiveGame() {
			a.runtime.ShowMainWindow()
		}
	}
}

// markGameRunning anota una partida en marcha con su instancia (vacía si la
// partida viene de una versión suelta). Si la versión ya estaba activa no se pisa
// el dato guardado (eventos repetidos).
func (a *App) markGameRunning(version, instanceName string) {
	if version == "" {
		return
	}
	a.gameMu.Lock()
	defer a.gameMu.Unlock()
	if cur, ok := a.activeGames[version]; ok && cur != "" {
		return
	}
	a.activeGames[version] = instanceName
}

// markGameStopped quita la partida del registro (fin, crash o parada).
func (a *App) markGameStopped(version string) {
	a.gameMu.Lock()
	delete(a.activeGames, version)
	a.gameMu.Unlock()
}

// hasActiveGame dice si queda alguna partida en marcha.
func (a *App) hasActiveGame() bool {
	a.gameMu.Lock()
	defer a.gameMu.Unlock()
	return len(a.activeGames) > 0
}

// activeGame devuelve una partida en marcha: versión y nombre de instancia
// (vacíos si no hay ninguna).
func (a *App) activeGame() (string, string) {
	a.gameMu.Lock()
	defer a.gameMu.Unlock()
	for version, instance := range a.activeGames {
		return version, instance
	}
	return "", ""
}

func (a *App) GetRichPresenceConfig() bool {
	if a.config == nil {
		return true
	}
	return a.config.Get().Launcher.RichPresenceEnabled()
}

func (a *App) SetRichPresenceEnabled(v bool) {
	if a.config == nil || a.rp == nil {
		return
	}
	a.config.SetRichPresenceEnabled(v)
	a.rp.SetEnabled(v)
	if v {
		// Al volver a activarla, la presencia muestra lo que hay en pantalla.
		a.setIdlePresence()
	}
}

// IsNewsEnabled dice si las noticias están activadas (defecto true).
func (a *App) IsNewsEnabled() bool {
	if a.config == nil {
		return true
	}
	return a.config.Get().Launcher.NewsEnabledValue()
}

// SetNewsEnabled persiste el interruptor de noticias de Minecraft.
func (a *App) SetNewsEnabled(v bool) error {
	if a.config == nil {
		return fmt.Errorf("configuración no disponible")
	}
	return a.config.SetNewsEnabled(v)
}

func (a *App) GetMojangNews(force bool) (news.MojangNewsPayload, error) {
	if !a.IsNewsEnabled() {
		return news.MojangNewsPayload{}, fmt.Errorf("noticias desactivadas")
	}
	if a.news == nil {
		return news.MojangNewsPayload{}, fmt.Errorf("noticias no disponibles")
	}
	return a.news.GetMojangNews(force)
}

func (a *App) GetFeaturedMojangNews(force bool) (news.FeaturedMojangPayload, error) {
	if !a.IsNewsEnabled() {
		return news.FeaturedMojangPayload{}, fmt.Errorf("noticias desactivadas")
	}
	if a.news == nil {
		return news.FeaturedMojangPayload{}, fmt.Errorf("noticias no disponibles")
	}
	return a.news.GetFeaturedMojangNews(force)
}

func (a *App) GetJavaPatchNotes(force bool) (news.JavaPatchPayload, error) {
	if !a.IsNewsEnabled() {
		return news.JavaPatchPayload{}, fmt.Errorf("noticias desactivadas")
	}
	if a.news == nil {
		return news.JavaPatchPayload{}, fmt.Errorf("parches no disponibles")
	}
	return a.news.GetJavaPatchNotes(force)
}

func (a *App) RefreshMojangCache(force bool) {
	if !a.IsNewsEnabled() {
		return
	}
	if a.news != nil {
		a.news.RefreshAll(force)
	}
}

func (a *App) MojangCacheStatus() news.CacheStatus {
	if a.news == nil {
		return news.CacheStatus{}
	}
	return a.news.CacheStatus()
}

func (a *App) ClearMojangCache() error {
	if a.news == nil {
		return fmt.Errorf("noticias no disponibles")
	}
	return a.news.ClearMojangCache()
}

func (a *App) SetLaunchAfterInstall(v bool) {
	if a.config == nil {
		return
	}
	a.config.SetLaunchAfterInstall(v)
}

// GetStartWithSystem dice si el autostart apunta a este ejecutable.
// Manda el sistema; si no se puede leer, vale lo guardado.
func (a *App) GetStartWithSystem() bool {
	if on, err := startup.IsEnabled(); err == nil {
		return on
	}
	if a.config == nil {
		return false
	}
	return a.config.Get().Launcher.StartWithSystem
}

// SetStartWithSystem crea o quita el autostart y lo persiste.
// Solo guarda si el sistema aplicó el cambio.
func (a *App) SetStartWithSystem(v bool) error {
	if err := startup.SetEnabled(v); err != nil {
		return err
	}
	if a.config == nil {
		return nil
	}
	return a.config.SetStartWithSystem(v)
}

func (a *App) GetConfig() config.Config {
	if a.config == nil {
		return config.Default()
	}
	return a.config.Get()
}

func (a *App) GetFirstLaunch() bool {
	if a.config == nil {
		return false
	}
	return a.config.Get().FirstLaunch || a.firstLaunchPending
}

func (a *App) SetFirstLaunchDone() {
	if a.config == nil {
		return
	}
	a.firstLaunchPending = false
	a.config.SetFirstLaunchDone()
}

func (a *App) GetMinecraftConfig() config.MinecraftConfig {
	return a.GetConfig().MinecraftConfig
}

func (a *App) UpdateMinecraftConfig(mc config.MinecraftConfig) {
	if a.config == nil {
		return
	}
	a.config.UpdateMinecraft(mc)
	a.applyMinecraft(a.config.Get().MinecraftConfig)
}

func (a *App) SetAuthVerify(verify bool) {
	if a.config == nil {
		return
	}
	a.config.SetAuthVerify(verify)
	a.applyMinecraft(a.config.Get().MinecraftConfig)
}

func (a *App) SetProxy(enabled bool, host string, port int, user, pass string) {
	if a.config == nil {
		return
	}
	a.config.SetProxy(enabled, host, port, user, pass)
	a.applyMinecraft(a.config.Get().MinecraftConfig)
}

func (a *App) MaxRAMGB() int {
	if a.config == nil {
		return 2
	}
	return a.config.Get().Launcher.MaxRAMGB
}

func (a *App) SetMaxRAM(gb int) {
	if a.config == nil {
		return
	}
	a.config.SetMaxRAMGB(gb)
	if a.engine != nil {
		a.engine.SetMaxRAM(gb)
	}
}

func (a *App) SetMaxMbps(mbps float64) {
	if a.config == nil {
		return
	}
	a.config.SetMaxMbps(mbps)
	if a.engine != nil {
		a.engine.SetMaxMbps(mbps)
	}
}

func (a *App) SetConcurrentDownloads(n int) {
	if a.config == nil {
		return
	}
	if n < 1 {
		n = 1
	}
	if n > 8 {
		n = 8
	}
	a.config.SetConcurrentDownloads(n)
	if a.engine != nil {
		a.engine.SetConcurrentDownloads(n)
	}
}

// SetDownloadJavaRuntime persiste si se descarga el Java oficial de Mojang.
func (a *App) SetDownloadJavaRuntime(v bool) {
	if a.config == nil {
		return
	}
	// En Android el Java oficial nunca se descarga, venga de donde venga el
	// cambio (panel, preset o config guardada).
	if platform.IsAndroid() {
		v = false
	}
	a.config.SetDownloadJavaRuntime(v)
	if a.engine != nil {
		a.engine.SetDownloadJava(v)
	}
}

// GetDownloadJavaRuntime indica si se descarga el Java oficial de Mojang.
func (a *App) GetDownloadJavaRuntime() bool {
	if platform.IsAndroid() {
		return false
	}
	if a.config == nil {
		return true
	}
	return a.config.Get().Launcher.DownloadJavaEnabled()
}

// ApplyDownloadPreset aplica los valores de descarga según la calidad de
// conexión ("bad", "normal" o "best") y los propaga al motor en vivo.
func (a *App) ApplyDownloadPreset(level string) {
	if a.config == nil {
		return
	}
	concurrency, maxRetries, stallTimeoutMs, maxStallRetries := engine.ApplyDownloadPresetValues(level)
	a.config.SetConcurrentDownloads(concurrency)
	a.config.SetMaxRetries(maxRetries)
	a.config.SetStallTimeoutMs(stallTimeoutMs)
	a.config.SetMaxStallRetries(maxStallRetries)
	if a.engine != nil {
		a.engine.ApplyDownloadPreset(level)
	}
}

func (a *App) SetVerifyIntegrity(v bool) {
	if a.config == nil {
		return
	}
	a.config.SetVerifyIntegrity(v)
	if a.engine != nil {
		cfg := a.config.Get().Launcher
		a.engine.SetVerifyIntegrity(cfg.VerifyEnabled())
		a.engine.SetDownloadRetry(cfg.MaxRetries, cfg.StallTimeoutMs, cfg.MaxStallRetries, cfg.SkipVerifyValue())
	}
}

// SetCacheTTLs persiste y aplica en caliente la caducidad de la caché por
// categoría (Ajustes > Descargas > Caché).
func (a *App) SetCacheTTLs(manifest, assets, versions, modloader, java string) {
	if a.config == nil {
		return
	}
	a.config.SetCacheTTLs(manifest, assets, versions, modloader, java)
	if a.engine != nil {
		a.engine.SetCacheTTLs(manifest, assets, versions, modloader, java)
	}
}

// SetGameLogsConfig guarda los ajustes del panel de registros del juego y
// aplica la retención al instante: al guardar se borra lo que supere los días
// o el tamaño configurados.
func (a *App) SetGameLogsConfig(cfg config.GameLogsConfig) {
	if a.config == nil {
		return
	}
	if err := a.config.SetGameLogsConfig(cfg); err != nil {
		return
	}
	a.applyLogRetention()
}

func (a *App) SetVerifyBeforeLaunch(v bool) {
	if a.config == nil {
		return
	}
	a.config.SetVerifyBeforeLaunch(v)
	if a.engine != nil {
		a.engine.SetVerifyBeforeLaunch(v)
	}
}

func (a *App) StartIntegrityCheck(scope string) error {
	if a.config != nil {
		a.config.SetIntegritySector(scope)
	}
	if a.engine == nil {
		return fmt.Errorf("engine no disponible")
	}
	return a.engine.StartIntegrityCheck(scope)
}

func (a *App) CancelIntegrityCheck() {
	if a.engine != nil {
		a.engine.CancelIntegrityCheck()
	}
}

func (a *App) IntegrityStatus() engine.IntegrityProgress {
	if a.engine == nil {
		return engine.IntegrityProgress{State: engine.IntegrityStateIdle}
	}
	return a.engine.IntegrityStatus()
}

func (a *App) SetIntegritySector(s string) {
	if a.config == nil {
		return
	}
	a.config.SetIntegritySector(s)
}

func (a *App) GetIntegritySector() string {
	if a.config == nil {
		return "todo"
	}
	return a.config.Get().Launcher.IntegritySector
}

func (a *App) GetUIScale() int {
	if a.config == nil {
		return 100
	}
	return a.config.Get().Personalization.UIScale
}

func (a *App) SetUIScale(percent int) {
	if a.config == nil {
		return
	}
	a.config.SetUIScale(percent)
}

func (a *App) SetHideLauncher(v bool) {
	if a.config == nil {
		return
	}
	a.config.SetHideLauncher(v)
}

// GetHideLauncher indica si el launcher se oculta al jugar.
func (a *App) GetHideLauncher() bool {
	if a.config == nil {
		return true
	}
	return a.config.Get().Launcher.HideLauncherOnLaunch
}

// GetTrayOnClose indica si cerrar minimiza a la bandeja.
func (a *App) GetTrayOnClose() bool {
	if a.config == nil {
		return true
	}
	return a.config.Get().Launcher.TrayOnCloseEnabled()
}

// GetNotifyInstallEnabled indica si se avisa al sistema al terminar una
// instalación.
func (a *App) GetNotifyInstallEnabled() bool {
	if a.config == nil {
		return true
	}
	return a.config.Get().Launcher.NotifyInstallEnabled()
}

// SetNotifyInstall persiste el aviso del sistema al instalar.
func (a *App) SetNotifyInstall(v bool) {
	if a.config == nil {
		return
	}
	if err := a.config.SetNotifyInstall(v); err != nil {
		a.logf("[Notificaciones] WARN: no se pudo guardar el aviso de instalación: %v", err)
	}
}

// GetNotifyLaunchEnabled indica si se avisa al sistema al lanzar Minecraft.
func (a *App) GetNotifyLaunchEnabled() bool {
	if a.config == nil {
		return true
	}
	return a.config.Get().Launcher.NotifyLaunchEnabled()
}

// SetNotifyLaunch persiste el aviso del sistema al lanzar.
func (a *App) SetNotifyLaunch(v bool) {
	if a.config == nil {
		return
	}
	if err := a.config.SetNotifyLaunch(v); err != nil {
		a.logf("[Notificaciones] WARN: no se pudo guardar el aviso de lanzamiento: %v", err)
	}
}

// SetTrayOnClose persiste minimizar a la bandeja al cerrar.
func (a *App) SetTrayOnClose(v bool) {
	if a.config == nil {
		return
	}
	a.config.SetTrayOnClose(v)
}

// GetLauncherFullscreen dice si el launcher abre a pantalla completa.
func (a *App) GetLauncherFullscreen() bool {
	if a.config == nil {
		return false
	}
	return a.config.Get().Launcher.Fullscreen
}

// SetLauncherFullscreen persiste la pantalla completa del launcher.
func (a *App) SetLauncherFullscreen(v bool) {
	if a.config == nil {
		return
	}
	_ = a.config.SetLauncherFullscreen(v)
}

func (a *App) SetMinMbps(mbps float64) {
	if a.config == nil {
		return
	}
	a.config.SetMinMbps(mbps)
	if a.engine != nil {
		a.engine.SetMinMbps(mbps)
	}
}

// SetDownloadRetry persiste los reintentos globales y los aplica en vivo.
func (a *App) SetDownloadRetry(maxRetries, stallTimeoutMs, maxStallRetries int, skipVerify bool) {
	if a.config == nil {
		return
	}
	a.config.SetMaxRetries(maxRetries)
	a.config.SetStallTimeoutMs(stallTimeoutMs)
	a.config.SetMaxStallRetries(maxStallRetries)
	a.config.SetSkipVerify(skipVerify)
	if a.engine != nil {
		cfg := a.config.Get().Launcher
		a.engine.SetDownloadRetry(cfg.MaxRetries, cfg.StallTimeoutMs, cfg.MaxStallRetries, cfg.SkipVerifyValue())
	}
}

// GetSkipVerify indica si se omite la verificación por archivo.
func (a *App) GetSkipVerify() bool {
	if a.config == nil {
		return true
	}
	return a.config.Get().Launcher.SkipVerifyValue()
}

// SetSkipVerify persiste omitir verificación (sincroniza integridad).
func (a *App) SetSkipVerify(v bool) {
	if a.config == nil {
		return
	}
	a.config.SetSkipVerify(v)
	if a.engine != nil {
		cfg := a.config.Get().Launcher
		a.engine.SetDownloadRetry(cfg.MaxRetries, cfg.StallTimeoutMs, cfg.MaxStallRetries, cfg.SkipVerifyValue())
		a.engine.SetVerifyIntegrity(cfg.VerifyEnabled())
	}
}

func (a *App) RefreshManifests() (int, error) {
	if a.engine == nil {
		return 0, nil
	}
	return a.engine.RefreshManifests()
}

func (a *App) UpdatePersonalization(p config.Personalization) {
	if a.config == nil {
		return
	}
	_ = a.updatePersonalizationInternal(p)
}

// UpdateAppearance persiste la apariencia del frontend en launcher_config.json.
func (a *App) UpdateAppearance(ap config.AppearanceConfig) {
	if a.config == nil {
		return
	}
	if err := a.config.UpdateAppearance(ap); err != nil {
		a.logf("[Apariencia] WARN: no se pudo guardar: %v", err)
	}
}

// updatePersonalizationInternal aplica el cambio de personalización y purga entradas huérfanas
// de gallery en launcher_assets.json (evita acumulación infinita). Separa la lógica para que
// DownloadGalleryImageAsBackground pueda reutilizarla y propagar errores.
func (a *App) updatePersonalizationInternal(p config.Personalization) error {
	if a.config == nil {
		return fmt.Errorf("config no disponible")
	}
	if err := a.config.UpdatePersonalization(p); err != nil {
		return err
	}
	a.pruneOrphanGallery()
	return nil
}

// pruneOrphanGallery elimina entradas huérfanas de launcher_assets.json.gallery que ya no están
// referenciadas en Personalization.Background (ImagePath, VideoPath, DynamicImages). Borra también
// el archivo físico si aún existe. Evita el bug reportado donde cada “Aplicar fondo” dejaba una
// entrada eterna aunque el archivo fuese borrado por cleanupBackgrounds.
func (a *App) pruneOrphanGallery() {
	if a.assets == nil || a.config == nil {
		return
	}
	ref := a.referencedBackgrounds()
	n, err := a.assets.PruneOrphanGallery(ref)
	if err != nil {
		a.logf("[Assets] WARN: no se pudo purgar gallery huérfana: %v", err)
		return
	}
	if n > 0 {
		a.logf("[Assets] Gallery huérfana purgada: %d entradas eliminadas", n)
	}
}

var imageExts = map[string]bool{".png": true, ".jpg": true, ".jpeg": true, ".webp": true, ".gif": true, ".bmp": true}
var videoExts = map[string]bool{".mp4": true, ".gif": true, ".webm": true}

func (a *App) LocalAssetsDir() string {
	if a.engine == nil {
		return ""
	}
	return a.engine.ConfigManager().RootDir()
}

func (a *App) ReadLocalFile(rel string) ([]byte, error) {
	if a.engine == nil {
		return nil, fmt.Errorf("engine no disponible")
	}
	clean := filepath.Clean(strings.ReplaceAll(rel, "\\", "/"))
	if clean == "." || clean == ".." || strings.HasPrefix(clean, "../") {
		return nil, fmt.Errorf("ruta invalida")
	}
	path := filepath.Join(a.engine.ConfigManager().RootDir(), clean)
	info, err := os.Stat(path)
	if err != nil {
		return nil, err
	}
	if !info.Mode().IsRegular() {
		return nil, fmt.Errorf("no es un archivo")
	}
	return os.ReadFile(path)
}

type ScreenshotInfo struct {
	Name string `json:"name"`
	Path string `json:"path"`
	Size int64  `json:"size"`
	Time string `json:"time,omitempty"`
}

var screenshotExts = map[string]bool{".png": true, ".jpg": true, ".jpeg": true}

func (a *App) ListScreenshots() ([]ScreenshotInfo, error) {
	if a.engine == nil {
		return nil, fmt.Errorf("engine no disponible")
	}
	root := a.engine.ConfigManager().RootDir()
	searchDirs := []string{
		filepath.Join(root, "game", "screenshots"),
		filepath.Join(root, "game"),
		filepath.Join(root, "screenshots"),
	}
	return a.listScreenshots(root, searchDirs), nil
}

func (a *App) ListInstanceScreenshots(instanceName string) ([]ScreenshotInfo, error) {
	if a.engine == nil {
		return nil, fmt.Errorf("engine no disponible")
	}
	if err := validateInstanceName(instanceName); err != nil {
		return nil, err
	}
	root := a.engine.ConfigManager().RootDir()
	instDir := filepath.Join(root, a.engine.ConfigManager().Get().InstancesDir, instanceName)
	searchDirs := []string{
		filepath.Join(instDir, "game", "screenshots"),
		filepath.Join(instDir, "game"),
		filepath.Join(instDir, "screenshots"),
	}
	return a.listScreenshots(root, searchDirs), nil
}

func (a *App) listScreenshots(root string, searchDirs []string) []ScreenshotInfo {
	seen := map[string]bool{}
	var out []ScreenshotInfo
	for _, dir := range searchDirs {
		entries, err := os.ReadDir(dir)
		if err != nil {
			continue
		}
		var screenshots []os.DirEntry
		for _, e := range entries {
			if e.Type().IsRegular() && screenshotExts[strings.ToLower(filepath.Ext(e.Name()))] {
				screenshots = append(screenshots, e)
			}
		}
		sort.Slice(screenshots, func(i, j int) bool {
			ai, _ := screenshots[i].Info()
			aj, _ := screenshots[j].Info()
			return ai.ModTime().After(aj.ModTime())
		})
		for _, e := range screenshots {
			name := e.Name()
			if seen[name] {
				continue
			}
			seen[name] = true
			info, err := e.Info()
			if err != nil {
				continue
			}
			rel, err := filepath.Rel(root, filepath.Join(dir, e.Name()))
			if err != nil {
				continue
			}
			out = append(out, ScreenshotInfo{
				Name: name,
				Path: filepath.ToSlash(rel),
				Size: info.Size(),
				Time: info.ModTime().Format("2006-01-02 15:04:05"),
			})
		}
	}
	return out
}

var instanceAssetKinds = map[string]bool{"icon": true, "banner": true, "background": true}

// validateInstanceName replica las reglas del gestor de instancias
// (sin separadores de ruta ni "..") para validar entrada desde bindings.
func validateInstanceName(name string) error {
	if name == "" || strings.Contains(name, "..") || strings.ContainsAny(name, "/\\") || filepath.Base(name) != name {
		return fmt.Errorf("nombre de instancia invalido")
	}
	return nil
}

func (a *App) ImportInstanceAsset(name, kind, src string) (string, error) {
	if a.engine == nil {
		return "", fmt.Errorf("engine no disponible")
	}
	if err := validateInstanceName(name); err != nil {
		return "", err
	}
	if !instanceAssetKinds[kind] {
		return "", fmt.Errorf("tipo de asset no soportado: %s", kind)
	}
	ext := strings.ToLower(filepath.Ext(src))
	if !imageExts[ext] {
		return "", fmt.Errorf("formato de imagen no soportado: %s", ext)
	}
	root := a.engine.ConfigManager().RootDir()
	instDir := filepath.Join(root, a.engine.ConfigManager().Get().InstancesDir, name)
	if _, err := os.Stat(filepath.Join(instDir, "instance.metadata.json")); err != nil {
		return "", fmt.Errorf("la instancia %s no existe", name)
	}
	assetsDir := filepath.Join(instDir, "assets")
	if err := os.MkdirAll(assetsDir, 0755); err != nil {
		return "", err
	}
	dest := filepath.Join(assetsDir, kind+ext)
	in, err := os.Open(src)
	if err != nil {
		return "", fmt.Errorf("no se pudo leer el archivo: %v", err)
	}
	defer in.Close()
	out, err := os.Create(dest)
	if err != nil {
		return "", err
	}
	defer out.Close()
	if _, err := io.Copy(out, in); err != nil {
		return "", err
	}
	rel, err := filepath.Rel(root, dest)
	if err != nil {
		return "", err
	}
	return filepath.ToSlash(rel), nil
}

func (a *App) PickInstanceAssetFile() (string, error) {
	if a.runtime == nil {
		return "", fmt.Errorf("runtime no disponible")
	}
	return a.runtime.OpenFileDialog("Seleccionar imagen para la instancia", []FileFilter{
		{DisplayName: "Imagenes (*.png, *.jpg, *.jpeg, *.webp, *.gif, *.bmp)", Pattern: "*.png;*.jpg;*.jpeg;*.webp;*.gif;*.bmp"},
	})
}

// ImportBackground copia un fondo elegido a cache/backgrounds/ y devuelve su
// ruta relativa. No se limita ni el peso ni la resolución: el usuario decide
// qué quiere poner de fondo.
func (a *App) ImportBackground(src, kind string) (string, error) {
	if a.engine == nil {
		return "", fmt.Errorf("engine no disponible")
	}
	ext := strings.ToLower(filepath.Ext(src))
	if kind == "image" && !imageExts[ext] {
		return "", fmt.Errorf("formato de imagen no soportado: %s", ext)
	}
	if kind == "video" && !videoExts[ext] {
		return "", fmt.Errorf("el fondo animado debe ser MP4, GIF o WEBM")
	}

	if _, err := os.Stat(src); err != nil {
		return "", fmt.Errorf("no se pudo leer el archivo: %v", err)
	}

	destDir := filepath.Join(a.engine.ConfigManager().RootDir(), "cache", "backgrounds")
	if err := os.MkdirAll(destDir, 0755); err != nil {
		return "", err
	}
	dest := filepath.Join(destDir, fmt.Sprintf("%d%s", time.Now().UnixNano(), ext))

	in, err := os.Open(src)
	if err != nil {
		return "", err
	}
	defer in.Close()
	out, err := os.Create(dest)
	if err != nil {
		return "", err
	}
	defer out.Close()
	if _, err := io.Copy(out, in); err != nil {
		return "", err
	}

	return "cache/backgrounds/" + filepath.Base(dest), nil
}

func (a *App) ResetConfig() error {
	if a.config == nil {
		return nil
	}
	if err := a.config.Reset(); err != nil {
		return err
	}
	if a.engine == nil {
		return nil
	}
	cfg := a.config.Get()
	a.engine.SetMaxRAM(cfg.Launcher.MaxRAMGB)
	a.engine.SetMaxMbps(cfg.Launcher.MaxMbps)
	a.engine.SetDownloadJava(cfg.Launcher.DownloadJavaEnabled())
	a.engine.SetConcurrentDownloads(cfg.Launcher.ConcurrentDownloads)
	a.engine.SetVerifyIntegrity(cfg.Launcher.VerifyEnabled())
	a.engine.SetVerifyBeforeLaunch(cfg.Launcher.VerifyBeforeLaunchEnabled())
	a.applyMinecraft(cfg.MinecraftConfig)
	return nil
}

func (a *App) TotalRAMGB() int {
	if a.engine == nil {
		return 8
	}
	return a.engine.TotalRAMGB()
}

func (a *App) DetectJavaInstallations() []string {
	if a.engine == nil {
		return []string{}
	}
	return a.engine.DetectJavaInstallations()
}

func (a *App) GetCacheInfo() engine.CacheInfo {
	if a.engine == nil {
		a.logf("[Cache] GetCacheInfo: engine no disponible (nil)")
		return engine.CacheInfo{}
	}
	info := a.engine.GetCacheInfo()
	launcher := a.launcherCacheCount()
	if launcher > 0 {
		if info.Categories == nil {
			info.Categories = map[string]int{}
		}
		info.Categories["launcher"] = launcher
		info.TotalEntries += launcher
	}
	return info
}

func (a *App) launcherBackgroundDirs() []string {
	root := a.engine.ConfigManager().RootDir()
	return []string{
		filepath.Join(root, "cache", "backgrounds"),
		filepath.Join(root, "backgrounds"),
	}
}

func (a *App) referencedBackgrounds() map[string]bool {
	ref := map[string]bool{}
	if a.config == nil {
		return ref
	}
	bg := a.config.Get().Personalization.Background
	for _, rel := range []string{bg.ImagePath, bg.VideoPath} {
		if rel == "" {
			continue
		}
		clean := filepath.ToSlash(filepath.Clean(strings.ReplaceAll(rel, "\\", "/")))
		ref[clean] = true
		ref[filepath.Base(clean)] = true
		// compat: guardar también la clave original por si viene sin normalizar
		ref[rel] = true
	}
	for _, rel := range bg.DynamicImages {
		if rel == "" {
			continue
		}
		clean := filepath.ToSlash(filepath.Clean(strings.ReplaceAll(rel, "\\", "/")))
		ref[clean] = true
		ref[filepath.Base(clean)] = true
		ref[rel] = true
	}
	return ref
}

func (a *App) launcherCacheCount() int {
	if a.engine == nil {
		return 0
	}
	ref := a.referencedBackgrounds()
	count := 0
	for _, dir := range a.launcherBackgroundDirs() {
		entries, err := os.ReadDir(dir)
		if err != nil {
			continue
		}
		for _, e := range entries {
			if !e.IsDir() && !ref[e.Name()] {
				count++
			}
		}
	}
	return count
}

func (a *App) ClearAllCache() int {
	if a.engine == nil {
		a.logf("[Cache] ClearAllCache: engine no disponible (nil)")
		return 0
	}
	before := a.GetCacheInfo().TotalEntries
	total := a.engine.ClearAllCache()
	ref := a.referencedBackgrounds()
	for _, dir := range a.launcherBackgroundDirs() {
		entries, err := os.ReadDir(dir)
		if err != nil {
			continue
		}
		for _, e := range entries {
			if e.IsDir() || ref[e.Name()] {
				continue
			}
			if os.Remove(filepath.Join(dir, e.Name())) == nil {
				total++
			}
		}
	}
	// Purgar entradas huérfanas de gallery cuyo archivo fue borrado por la limpieza o ya era huérfana
	if a.assets != nil {
		if n, _ := a.assets.PruneOrphanGallery(ref); n > 0 {
			a.logf("[Assets] Gallery huérfana purgada tras limpiar caché: %d entradas", n)
		}
	}
	after := a.GetCacheInfo().TotalEntries
	a.logf("[Cache] Limpieza completa: %d archivos eliminados (antes=%d despues=%d)", total, before, after)
	return total
}

func (a *App) applyMinecraft(mc config.MinecraftConfig) {
	if a.engine == nil {
		return
	}
	cur := a.engine.GetConfig()
	a.engine.UpdateMinecraftConfig(engine.MinecraftConfig{
		HardwareEnabled:        mc.HardwareEnabled,
		HardwareAcceleration:   mc.HardwareAcceleration,
		GPUType:                mc.GPUType,
		GPUPreset:              mc.GPUPreset,
		GPUDevice:              mc.GPUDevice,
		GPUBackend:             mc.GPUBackend,
		AndroidRenderer:        mc.AndroidRenderer,
		LwjglStack:             mc.LwjglStack,
		AndroidSdlMode:         mc.AndroidSdlMode,
		GPUShaderCacheDisabled: mc.GPUShaderCacheDisabled,
		GPUThreading:           mc.GPUThreading,
		GPUVsyncOff:            mc.GPUVsyncOff,
		JavaMode:               mc.JavaMode,
		JavaCustomPath:         mc.JavaCustomPath,
		JavaSystemPath:         mc.JavaSystemPath,
		JavaManagedPath:        mc.JavaManagedPath,
		ProxyEnabled:           mc.ProxyEnabled,
		ProxyHost:              mc.ProxyHost,
		ProxyPort:              mc.ProxyPort,
		ProxyUser:              mc.ProxyUser,
		ProxyPass:              mc.ProxyPass,
		AuthVerify:             mc.AuthVerify,
		WindowWidth:            mc.WindowWidth,
		WindowHeight:           mc.WindowHeight,
		Fullscreen:             mc.Fullscreen,
		JavaArgs:               mc.JavaArgs,
		GameArgs:               mc.GameArgs,
		OfflineMode:            mc.OfflineMode,
		CompatMode:             mc.CompatMode,
		DetailedLogs:           mc.DetailedLogs,
		CustomAgentEnabled:     mc.CustomAgentEnabled,
		CustomAgentPath:        mc.CustomAgentPath,
		CustomAgentArgs:        mc.CustomAgentArgs,
		ConcurrentDownloads:    cur.ConcurrentDownloads,
		SeparateGameDir:        mc.SeparateGameDir,
	})
}

// GetSeparateGameDir indica si el gameDir es <workDir>/game (true) o el
// propio workDir (false). En modo Minecraft siempre es false.
func (a *App) GetSeparateGameDir() bool {
	if a.config == nil {
		return true
	}
	info := a.GetDirectoryInfoSafe()
	if info.Mode == "minecraft" {
		return false
	}
	return a.config.Get().MinecraftConfig.SeparateGameDirValue()
}

// SetSeparateGameDir persiste la opcion de gameDir separado.
func (a *App) SetSeparateGameDir(v bool) {
	if a.config == nil {
		return
	}
	mc := a.config.Get().MinecraftConfig
	mc.SeparateGameDir = &v
	a.config.UpdateMinecraft(mc)
	a.applyMinecraft(a.config.Get().MinecraftConfig)
}

func (a *App) GetDirectoryInfoSafe() engine.DirectoryInfo {
	if a.engine == nil {
		return engine.DirectoryInfo{}
	}
	return a.engine.DirectoryInfo()
}

func (a *App) ReadAbsoluteFile(path string) ([]byte, error) {
	clean := filepath.Clean(path)
	if clean == "." || clean == "" {
		return nil, fmt.Errorf("ruta inválida")
	}
	// Permitir absolutas y relativas; para absolutas validar que existe y es archivo regular
	// y que está dentro de la carpeta de música configurada o es imagen/audio permitido
	info, err := os.Stat(clean)
	if err != nil {
		// Si es relativa, intentar resolver contra rootDir
		if !filepath.IsAbs(clean) && a.engine != nil {
			alt := filepath.Join(a.engine.ConfigManager().RootDir(), clean)
			if info2, err2 := os.Stat(alt); err2 == nil {
				clean = alt
				info = info2
			} else {
				return nil, err
			}
		} else {
			return nil, err
		}
	}
	if !info.Mode().IsRegular() {
		return nil, fmt.Errorf("no es un archivo")
	}
	if info.Size() > 20*1024*1024 {
		return nil, fmt.Errorf("archivo demasiado grande")
	}
	ext := strings.ToLower(filepath.Ext(clean))
	allowed := map[string]bool{".mp3": true, ".wav": true, ".ogg": true, ".m4a": true, ".flac": true, ".png": true, ".jpg": true, ".jpeg": true, ".webp": true}
	if !allowed[ext] {
		return nil, fmt.Errorf("formato no soportado: %s", ext)
	}
	return os.ReadFile(clean)
}

func (a *App) Shutdown() {
	if a.rp != nil {
		a.rp.Close()
	}
}
