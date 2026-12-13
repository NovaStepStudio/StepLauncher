package game

import (
	"encoding/json"
	"fmt"
	"path/filepath"
	"runtime"
	"sync"
	"time"

	"StepLauncher/internal/Game/Gamelog"
	"StepLauncher/internal/Game/Launch"
	"StepLauncher/internal/Game/Process"
	"StepLauncher/internal/System/Utils"
)

type ManagerConfig struct {
	WorkDir              string
	LogDir               string
	LogFn                func(string, ...interface{}) `json:"-"`
	LauncherName         string
	LauncherVersion      string
	SeparateGameDir      bool
	GameLogBroadcastFn   func(gameID, version, instance, stream, line string) `json:"-"`
	GameEventBroadcastFn func([]byte)                                         `json:"-"`
	GameEventReplayFn    func([]byte)                                         `json:"-"`
	OnGameExitFn         func(instance *GameInstance, playTimeSeconds int)    `json:"-"`
}

type LaunchManager struct {
	mu              sync.RWMutex
	games           map[string]*GameInstance
	loggers         map[string]*gamelog.GameLogManager
	nextID          uint64
	config          ManagerConfig
	separateGameDir bool
	eventBuf        []GameEvent
	eventBufMu      sync.RWMutex
}

func NewManager(cfg ManagerConfig) *LaunchManager {
	m := &LaunchManager{
		games:           make(map[string]*GameInstance),
		loggers:         make(map[string]*gamelog.GameLogManager),
		config:          cfg,
		separateGameDir: true,
		eventBuf:        make([]GameEvent, 0, 100),
	}

	if cfg.GameEventBroadcastFn != nil {
		originalFn := cfg.GameEventBroadcastFn
		m.config.GameEventBroadcastFn = func(data []byte) {
			var evt GameEvent
			if json.Unmarshal(data, &evt) == nil {
				m.appendGameEvent(evt)
			}
			originalFn(data)
		}
	}

	return m
}

func (m *LaunchManager) appendGameEvent(evt GameEvent) {
	m.eventBufMu.Lock()
	defer m.eventBufMu.Unlock()
	const maxEvents = 100
	if len(m.eventBuf) >= maxEvents {
		m.eventBuf = m.eventBuf[1:]
	}
	m.eventBuf = append(m.eventBuf, evt)
}

func (m *LaunchManager) GetEventBuffer() []GameEvent {
	m.eventBufMu.RLock()
	defer m.eventBufMu.RUnlock()
	buf := make([]GameEvent, len(m.eventBuf))
	copy(buf, m.eventBuf)
	return buf
}

func (m *LaunchManager) ReplayEvents(fn func([]byte)) {
	if fn == nil {
		return
	}
	for _, evt := range m.GetEventBuffer() {
		data, _ := json.Marshal(evt)
		fn(data)
	}
}

func (m *LaunchManager) Launch(cfg LaunchConfig) (*GameInstance, error) {
	// HotSpot solo admite una JVM por proceso: si ya se creó una aquí, volver
	// a lanzar mataría la app (SIGSEGV dentro de libjli). El frontend reinicia
	// la app antes de la segunda partida; esto es la red de seguridad por si
	// algún camino de lanzamiento se saltara esa comprobación.
	if process.StepRuntimeJVMCreated() {
		return nil, fmt.Errorf("la JVM ya se creó en este proceso; reinicia StepLauncher para jugar otra vez")
	}
	if cfg.LauncherName == "" {
		cfg.LauncherName = m.config.LauncherName
	}
	if cfg.LauncherVersion == "" {
		cfg.LauncherVersion = m.config.LauncherVersion
	}
	if cfg.LogDir == "" {
		// En Android los registros se agrupan por versión directamente bajo
		// <WorkDir>/logs/<version>/; en escritorio siguen en <LogDir>/game.
		if runtime.GOOS == "android" {
			cfg.LogDir = m.config.LogDir
		} else {
			cfg.LogDir = filepath.Join(m.config.LogDir, "game")
		}
	}
	if cfg.LogFn == nil {
		cfg.LogFn = m.config.LogFn
	}

	adv := cfg.Adv()

	if adv.RuntimeDir == "" {
		adv.RuntimeDir = utils.JavaRuntimeRoot(m.config.WorkDir)
	}
	if adv.GameDir == "" {
		m.mu.RLock()
		sep := m.separateGameDir
		m.mu.RUnlock()
		if sep {
			adv.GameDir = filepath.Join(m.config.WorkDir, "game")
		} else {
			adv.GameDir = m.config.WorkDir
		}
	}
	if adv.AssetsDir == "" {
		adv.AssetsDir = filepath.Join(m.config.WorkDir, "assets")
	}
	if adv.LibrariesDir == "" {
		adv.LibrariesDir = filepath.Join(m.config.WorkDir, "libraries")
	}
	if adv.VersionsDir == "" {
		adv.VersionsDir = filepath.Join(m.config.WorkDir, "versions")
	}
	if adv.NativesBaseDir == "" {
		adv.NativesBaseDir = filepath.Join(m.config.WorkDir, "versions")
	}
	if adv.CleanupDelay <= 0 {
		adv.CleanupDelay = 5 * time.Minute
	}
	if adv.MaxRAM <= 0 {
		adv.MaxRAM = 2048
	}
	// La RAM mínima es SIEMPRE 512 MB (nunca la mitad del máximo).
	adv.MinRAM = launch.MinRAM
	if adv.UserType == "" {
		adv.UserType = "mojang"
	}
	if adv.DownloadConcurrency <= 0 {
		adv.DownloadConcurrency = 4
	}
	if adv.MaxRetries <= 0 {
		adv.MaxRetries = 3
	}
	if adv.ConnectionTimeout <= 0 {
		adv.ConnectionTimeout = 30
	}
	if adv.GameLogLines <= 0 {
		adv.GameLogLines = 1500
	}
	if adv.GameLogLines < 100 {
		adv.GameLogLines = 100
	}
	if adv.GameLogLines > 10000 {
		adv.GameLogLines = 10000
	}
	cfg.Advanced = &adv

	// El id de la partida se reserva ANTES de arrancar: el log en vivo lo
	// difunde línea a línea y el panel de registros lo usa para saber de qué
	// proceso es cada una (si dos juegos vuelan a la vez, cada uno con su id).
	m.mu.Lock()
	m.nextID++
	id := fmt.Sprintf("game-%d", m.nextID)
	m.mu.Unlock()
	cfg.GameID = id

	launcher := &Launcher{
		cfg:              cfg,
		gameLogBroadcast: m.config.GameLogBroadcastFn,
		eventBroadcast:   m.config.GameEventBroadcastFn,
		onGameExit:       m.config.OnGameExitFn,
	}
	instance, err := launcher.Launch()
	if err != nil {
		return nil, err
	}

	m.mu.Lock()
	m.games[id] = instance
	if logger := launcher.GameLog(); logger != nil {
		m.loggers[id] = logger
	}
	m.mu.Unlock()

	if cfg.LogFn != nil {
		cfg.LogFn("[LaunchManager] Launched game %s (PID: %d, version: %s)", id, instance.PID, instance.Version)
	}

	go func() {
		<-instance.Done()
		m.mu.Lock()
		delete(m.games, id)
		delete(m.loggers, id)
		m.mu.Unlock()
	}()

	return instance, nil
}

// SetSeparateGameDir controla si el gameDir es <workDir>/game (true) o el
// propio workDir (false).
func (m *LaunchManager) SetSeparateGameDir(v bool) {
	m.mu.Lock()
	m.separateGameDir = v
	m.mu.Unlock()
}

// GetSeparateGameDir devuelve el valor efectivo actual (el que usa Launch al
// resolver el gameDir). En modo Minecraft es false aunque la config persista
// otro valor, así que los destinos de contenido deben leerlo de aquí y no de
// la config en crudo.
func (m *LaunchManager) GetSeparateGameDir() bool {
	m.mu.RLock()
	defer m.mu.RUnlock()
	return m.separateGameDir
}

func (m *LaunchManager) Stop(id string) error {
	m.mu.RLock()
	instance, ok := m.games[id]
	m.mu.RUnlock()
	if !ok {
		return fmt.Errorf("game %s not found", id)
	}

	process.KillTree(instance.PID)
	instance.setStatus(GameStopped)

	if m.config.LogFn != nil {
		m.config.LogFn("[LaunchManager] Stopped game %s (PID: %d)", id, instance.PID)
	}

	return nil
}

func (m *LaunchManager) StopAll() {
	m.mu.RLock()
	ids := make([]string, 0, len(m.games))
	for id := range m.games {
		ids = append(ids, id)
	}
	m.mu.RUnlock()

	for _, id := range ids {
		m.Stop(id)
	}
}

func (m *LaunchManager) Get(id string) *GameInstance {
	m.mu.RLock()
	defer m.mu.RUnlock()
	return m.games[id]
}

func (m *LaunchManager) List() []*GameInstance {
	m.mu.RLock()
	defer m.mu.RUnlock()
	list := make([]*GameInstance, 0, len(m.games))
	for _, g := range m.games {
		list = append(list, g)
	}
	return list
}

func (m *LaunchManager) Remove(id string) {
	m.mu.Lock()
	defer m.mu.Unlock()
	delete(m.games, id)
}

func (m *LaunchManager) RecommendedRAM() (minRAM, maxRAM int, gcPreset string) {
	maxRAM = launch.RecommendedMaxRAM(4096)
	minRAM = launch.MinRAM
	if maxRAM > 0 && minRAM > maxRAM {
		minRAM = maxRAM
	}
	gcPreset = launch.RecommendedGCPreset(maxRAM)
	return
}
