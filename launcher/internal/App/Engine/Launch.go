package engine

import (
	"encoding/json"
	"strings"

	"StepLauncher/internal/Game"
	gamelog "StepLauncher/internal/Game/Gamelog"
	launcherUtils "StepLauncher/internal/Game/Process"
	"StepLauncher/internal/Game/Profile"
)

type LaunchConfig = game.LaunchConfig
type AdvancedConfig = game.AdvancedConfig
type GameInstance = game.GameInstance
type GameStatus = game.GameStatus

const (
	GameStarting = game.GameStarting
	GameRunning  = game.GameRunning
	GameExited   = game.GameExited
	GameCrashed  = game.GameCrashed
	GameStopped  = game.GameStopped
)

type GameResp struct {
	ID            string     `json:"id"`
	PID           int        `json:"pid"`
	Version       string     `json:"version"`
	InstanceName  string     `json:"instanceName,omitempty"`
	Status        GameStatus `json:"status"`
	StartTime     string     `json:"startTime,omitempty"`
	ExitCode      int        `json:"exitCode"`
	LogPath       string     `json:"logPath,omitempty"`
	CrashLog      string     `json:"crashLog,omitempty"`
	CrashReason   string     `json:"crashReason,omitempty"`
	CrashCategory string     `json:"crashCategory,omitempty"`
}

func gameToResp(g *game.GameInstance) GameResp {
	snapshot := g.Snapshot()
	r := GameResp{
		ID: snapshot.ID, PID: snapshot.PID, Version: snapshot.Version,
		InstanceName: snapshot.InstanceName,
		Status:       snapshot.Status, ExitCode: snapshot.ExitCode,
		LogPath: snapshot.LogPath, CrashLog: snapshot.CrashLog,
		CrashReason: snapshot.CrashReason, CrashCategory: snapshot.CrashCategory,
	}
	if !snapshot.StartTime.IsZero() {
		r.StartTime = snapshot.StartTime.Format("2006-01-02 15:04:05")
	}
	return r
}

func (e *Engine) LaunchMinecraft(cfg LaunchConfig) (*GameResp, error) {
	// En Android el JRE no viaja en la APK: se aprovisiona antes de lanzar.
	if err := e.EnsureAndroidJava(); err != nil {
		e.emitLaunchStopped(cfg.Version)
		return nil, err
	}
	cfg = e.buildBaseLaunchConfig(cfg)
	if cfg.Profile != "" && e.profiles != nil {
		p, err := e.profiles.Get(cfg.Profile)
		if err == nil {
			cfg = mergeProfileIntoConfig(cfg, p)
		}
	}
	if err := e.fillAccountCredentials(&cfg, ""); err != nil {
		e.emitLaunchStopped(cfg.Version)
		return nil, err
	}

	inst, err := e.launcher.Launch(cfg)
	if err != nil {
		e.emitLaunchStopped(cfg.Version)
		return nil, err
	}
	inst.LauncherLogPath = e.log.GetLogPath()
	resp := gameToResp(inst)
	return &resp, nil
}

// emitLaunchStopped avisa el fin cuando el arranque ni despega (sin
// instancia no hay más eventos): así la presencia, la ventana y el botón
// no se quedan colgados en "lanzando".
func (e *Engine) emitLaunchStopped(version string) {
	if e.eventCb == nil {
		return
	}
	data, _ := json.Marshal(map[string]interface{}{
		"type": "game_stopped",
		"data": map[string]string{"version": version},
	})
	e.eventCb("game_stopped", data)
}

// GetGameLaunchInfo devuelve el resumen de lanzamiento formateado (sin
// separadores ASCII y con datos sensibles redactados) del juego indicado.
func (e *Engine) GetGameLaunchInfo(id string) string {
	g := e.launcher.Get(id)
	if g == nil {
		return ""
	}
	snapshot := g.Snapshot()
	if snapshot.PreInfo == nil {
		return ""
	}
	return gamelog.FormatPreLaunchInfo(*snapshot.PreInfo)
}

// OpenPath abre una ruta (archivo o carpeta) en el explorador del sistema.
func (e *Engine) OpenPath(path string) error {
	return launcherUtils.OpenInExplorer(path)
}

func (e *Engine) buildBaseLaunchConfig(cfg game.LaunchConfig) game.LaunchConfig {
	ec := e.config.Get()
	adv := game.DefaultAdvancedConfig()

	maxRAM := ec.MaxRAMMB
	if maxRAM <= 0 {
		maxRAM = 2048
	}
	adv.MaxRAM = maxRAM
	// La RAM mínima es SIEMPRE 512 MB (nunca la mitad del máximo).
	adv.MinRAM = 512

	switch ec.JavaMode {
	case "official":
		adv.UseOfficialJava = true
	case "system":
		// Java concreto elegido en Ajustes (vacío = automático por PATH).
		adv.JavaExec = strings.TrimSpace(ec.JavaSystemPath)
	case "managed":
		// Java descargado por el launcher y elegido en Ajustes > Juego > Java.
		adv.JavaExec = strings.TrimSpace(ec.JavaManagedPath)
	case "custom":
		adv.JavaExec = ec.JavaCustomPath
	}

	if s := strings.TrimSpace(ec.JavaArgs); s != "" {
		adv.JavaArgs = splitArgs(s)
	}
	if s := strings.TrimSpace(ec.GameArgs); s != "" {
		adv.GameArgs = splitArgs(s)
	}

	if ec.WindowWidth > 0 && ec.WindowHeight > 0 {
		adv.ResWidth = ec.WindowWidth
		adv.ResHeight = ec.WindowHeight
		adv.CustomResolution = true
	}
	adv.Fullscreen = ec.Fullscreen
	adv.VerifyBeforeLaunch = ec.VerifyBeforeLaunch
	// El registro detallado global sí llega al lanzamiento: sin esta línea el
	// interruptor de la config se guardaba pero el juego nunca lo veía.
	adv.DetailedLogs = ec.DetailedLogs

	// JavaAgent personalizado (sección Avanzado): viaja tal cual a la config
	// de lanzamiento. Activado sin ruta no se apaga por detrás: el arranque
	// falla con un error claro que la UI enseña (ver buildCustomAgentFlag).
	adv.CustomAgentEnabled = ec.CustomAgentEnabled
	adv.CustomAgentPath = strings.TrimSpace(ec.CustomAgentPath)
	adv.CustomAgentArgs = strings.TrimSpace(ec.CustomAgentArgs)

	// Propagar proxy global a la config de lanzamiento: el proxy manual es
	// SOLO para el juego y se aplica únicamente vía flags de la JVM
	// (-Dhttp.proxyHost / -DsocksProxyHost). Nunca afecta a peticiones del game.
	if ec.ProxyEnabled && strings.TrimSpace(ec.ProxyHost) != "" {
		adv.ProxyHost = strings.TrimSpace(ec.ProxyHost)
		adv.ProxyPort = ec.ProxyPort
		adv.ProxyUser = ec.ProxyUser
		adv.ProxyPass = ec.ProxyPass
	}

	// Los ajustes gráficos se aplican tal cual los deja el usuario: sin
	// interruptor previo ni depender de hardwareEnabled (heredado).
	hwAccel := ec.HardwareAcceleration
	if ec.CompatMode {
		hwAccel = false
	}
	adv.HardwareAcceleration = &hwAccel
	adv.GPUPreset = ec.GPUPreset
	adv.GPUDevice = strings.TrimSpace(ec.GPUDevice)
	if adv.GPUDevice == "" {
		adv.GPUDevice = "auto"
	}
	adv.GPUBackend = ec.GPUBackend
	if adv.GPUBackend == "" {
		adv.GPUBackend = "auto"
	}
	adv.AndroidRenderer = ec.AndroidRenderer
	if adv.AndroidRenderer == "" {
		adv.AndroidRenderer = "auto"
	}
	adv.LwjglStack = ec.LwjglStack
	if adv.LwjglStack == "" {
		adv.LwjglStack = "auto"
	}
	adv.GPUShaderCacheDisabled = ec.GPUShaderCacheDisabled
	adv.GPUThreading = ec.GPUThreading
	adv.GPUVsyncOff = ec.GPUVsyncOff
	// GPUType solo se conserva para configuraciones antiguas: traduce a la
	// preferencia de PRIME que ya existía. Con "off" no se aplica nada.
	adv.GPUPreference = ""
	if !strings.EqualFold(adv.GPUDevice, "off") {
		switch ec.GPUType {
		case "dedicated":
			adv.GPUPreference = "dgpu"
		case "integrated":
			adv.GPUPreference = "igpu"
		}
	}

	cfg.Advanced = &adv
	return cfg
}

func splitArgs(s string) []string {
	var out []string
	var cur strings.Builder
	inQuote := false
	for _, r := range s {
		switch {
		case r == '"':
			inQuote = !inQuote
		case (r == ' ' || r == '\t' || r == '\n' || r == '\r') && !inQuote:
			if cur.Len() > 0 {
				out = append(out, cur.String())
				cur.Reset()
			}
		default:
			cur.WriteRune(r)
		}
	}
	if cur.Len() > 0 {
		out = append(out, cur.String())
	}
	return out
}

func (e *Engine) ListGames() []GameResp {
	instances := e.launcher.List()
	resp := make([]GameResp, 0, len(instances))
	for _, g := range instances {
		resp = append(resp, gameToResp(g))
	}
	return resp
}

func (e *Engine) GetGame(id string) *GameResp {
	g := e.launcher.Get(id)
	if g == nil {
		return nil
	}
	resp := gameToResp(g)
	return &resp
}

func (e *Engine) StopGame(id string) error {
	return e.launcher.Stop(id)
}

func (e *Engine) StopAllGames() {
	e.launcher.StopAll()
}

func (e *Engine) RecommendedRAM() (minRAM, maxRAM int, gcPreset string) {
	return e.launcher.RecommendedRAM()
}

func mergeProfileIntoConfig(cfg game.LaunchConfig, p *profile.Profile) game.LaunchConfig {
	if p.Version != "" {
		cfg.Version = p.Version
	}
	adv := cfg.Adv()
	if p.GameDir != "" {
		adv.GameDir = p.GameDir
	}
	if p.JavaExec != "" {
		adv.JavaExec = p.JavaExec
	}
	if p.JavaArgs != "" {
		adv.JavaArgs = append(adv.JavaArgs, splitArgs(p.JavaArgs)...)
	}
	if p.ResWidth > 0 {
		adv.ResWidth = p.ResWidth
		adv.CustomResolution = true
	}
	if p.ResHeight > 0 {
		adv.ResHeight = p.ResHeight
		adv.CustomResolution = true
	}
	adv.Fullscreen = p.Fullscreen
	cfg.Advanced = &adv
	return cfg
}
