package engineconfig

import (
	"encoding/json"
	"os"
	"path/filepath"
	"sync"

	"StepLauncher/internal/Config/Version"
	platform "StepLauncher/internal/System/Platform"
)

const (
	// Reexportes de la identidad (viven en internal/version para que los
	// dominios bajos no importen Handlers).
	AppName    = version.AppName
	AppVersion = version.AppVersion
	AppAuthor  = version.AppAuthor
)

type Config struct {
	// Nota: maxCores se eliminó en v1 (Minecraft no usa varios núcleos).
	MaxRAMMB int    `json:"maxRam,omitempty"`
	CacheDir string `json:"cacheDir,omitempty"`
	LogDir   string `json:"logDir,omitempty"`
	WorkDir  string `json:"workDir,omitempty"`

	LauncherName    string `json:"launcherName,omitempty"`
	LauncherVersion string `json:"launcherVersion,omitempty"`

	InstancesDir string `json:"instancesDir,omitempty"`
	SharedDir    string `json:"sharedDir,omitempty"`

	MaxMbps float64 `json:"maxMbps,omitempty"`
	MinMbps float64 `json:"minMbps,omitempty"`

	CacheTTLManifest  string `json:"cacheTTLManifest,omitempty"`
	CacheTTLAssets    string `json:"cacheTTLAssets,omitempty"`
	CacheTTLVersions  string `json:"cacheTTLVersions,omitempty"`
	CacheTTLModloader string `json:"cacheTTLModloader,omitempty"`
	CacheTTLJava      string `json:"cacheTTLJava,omitempty"`
	CacheTTLDefault   string `json:"cacheTTLDefault,omitempty"`

	HardwareEnabled        bool   `json:"hardwareEnabled"`
	HardwareAcceleration   bool   `json:"hardwareAcceleration"`
	GPUType                string `json:"gpuType"`
	GPUPreset              string `json:"gpuPreset"`
	GPUDevice              string `json:"gpuDevice"`
	GPUBackend             string `json:"gpuBackend"`
	AndroidRenderer        string `json:"androidRenderer"`
	LwjglStack             string `json:"lwjglStack"`
	AndroidSdlMode         bool   `json:"androidSdlMode,omitempty"`
	GPUShaderCacheDisabled bool   `json:"gpuShaderCacheDisabled"`
	GPUThreading           *bool  `json:"gpuThreading,omitempty"`
	GPUVsyncOff            bool   `json:"gpuVsyncOff"`

	JavaMode       string `json:"javaMode"`
	JavaCustomPath string `json:"javaCustomPath"`
	// JavaSystemPath es el Java concreto elegido en modo sistema (vacío =
	// automático por PATH).
	JavaSystemPath string `json:"javaSystemPath"`
	// JavaManagedPath es el binario de un Java descargado por el launcher
	// (modo managed).
	JavaManagedPath string `json:"javaManagedPath"`

	ProxyEnabled bool   `json:"proxyEnabled"`
	ProxyHost    string `json:"proxyHost"`
	ProxyPort    int    `json:"proxyPort"`
	ProxyUser    string `json:"proxyUser"`
	ProxyPass    string `json:"proxyPass"`

	AuthVerify bool `json:"authVerify"`

	WindowWidth  int  `json:"windowWidth"`
	WindowHeight int  `json:"windowHeight"`
	Fullscreen   bool `json:"fullscreen"`

	JavaArgs string `json:"javaArgs"`
	GameArgs string `json:"gameArgs"`

	OfflineMode  bool `json:"offlineMode"`
	CompatMode   bool `json:"compatMode"`
	DetailedLogs bool `json:"detailedLogs"`

	// CustomAgentEnabled añade un -javaagent extra ADEMÁS del de
	// authlib-injector (sección Avanzado de la config de Minecraft).
	CustomAgentEnabled bool `json:"customAgentEnabled"`
	// CustomAgentPath es la ruta al .jar del JavaAgent personalizado.
	CustomAgentPath string `json:"customAgentPath"`
	// CustomAgentArgs son los parámetros manuales del JavaAgent (se escriben
	// a mano y se añaden tal cual tras "-javaagent:ruta=").
	CustomAgentArgs string `json:"customAgentArgs"`

	ConcurrentDownloads int `json:"concurrentDownloads"`

	// Reintentos globales de descarga (los usa el motor cuando la
	// petición no trae valores propios).
	MaxRetries      int  `json:"maxRetries"`
	StallTimeoutMs  int  `json:"stallTimeoutMs"`
	MaxStallRetries int  `json:"maxStallRetries"`
	SkipVerify      bool `json:"skipVerify"`

	VerifyIntegrity bool `json:"verifyIntegrity"`

	VerifyBeforeLaunch bool `json:"verifyBeforeLaunch"`

	// DownloadJavaRuntime incluye el runtime oficial de Mojang al descargar
	// una versión. Nil equivale a true (configs antiguas lo descargaban).
	DownloadJavaRuntime *bool `json:"downloadJavaRuntime,omitempty"`

	// SeparateGameDir indica si el gameDir es <workDir>/game (true) o el
	// propio workDir (false). nil equivale a true. En modo Minecraft se
	// fuerza a false para usar .minecraft directamente como gameDir.
	SeparateGameDir *bool `json:"separateGameDir,omitempty"`
}

func (c Config) SeparateGameDirValue() bool {
	if c.SeparateGameDir == nil {
		return true
	}
	return *c.SeparateGameDir
}

// GPUThreadingValue indica si la carga GL va en un hilo aparte (nil = true).
func (c Config) GPUThreadingValue() bool {
	if c.GPUThreading == nil {
		return true
	}
	return *c.GPUThreading
}

// DownloadJavaEnabled indica si se descarga el Java oficial de Mojang.
// Nil equivale a true para conservar el comportamiento anterior.
func (c Config) DownloadJavaEnabled() bool {
	// En Android no se descarga el Java oficial: StepRuntime usa el Java que
	// el usuario tenga configurado (del sistema, gestionado o manual).
	if platform.IsAndroid() {
		return false
	}
	if c.DownloadJavaRuntime == nil {
		return true
	}
	return *c.DownloadJavaRuntime
}

type Manager struct {
	mu         sync.RWMutex
	cfg        Config
	configPath string
	bootstrap  Bootstrap
}

func DefaultConfig() Config {
	return Config{
		MaxRAMMB: 2048,

		InstancesDir: "instances",
		SharedDir:    "shared",

		HardwareEnabled:      false,
		HardwareAcceleration: false,
		GPUType:              "disabled",
		GPUPreset:            "balanced",
		GPUDevice:            "auto",
		GPUBackend:           "auto",
		AndroidRenderer:      "auto",
		LwjglStack:           "auto",
		AndroidSdlMode:       false,
		GPUThreading:         boolPtr(true),

		JavaMode: "official",

		AuthVerify: true,

		WindowWidth:  854,
		WindowHeight: 480,
		Fullscreen:   false,

		DetailedLogs: true,

		ConcurrentDownloads: 4,

		MaxRetries:      15,
		StallTimeoutMs:  60000,
		MaxStallRetries: 10,
		SkipVerify:      true,

		VerifyIntegrity: false,

		VerifyBeforeLaunch: true,

		DownloadJavaRuntime: boolPtr(!platform.IsAndroid()),
	}
}

func boolPtr(b bool) *bool { return &b }

func NewManager() *Manager {
	return &Manager{cfg: DefaultConfig(), bootstrap: LoadBootstrap()}
}

func (m *Manager) Load() error {
	cfg := DefaultConfig()
	bootstrap := LoadBootstrap()

	if cfg.WorkDir == "" {
		cfg.WorkDir = bootstrap.ResolveWorkDir()
	}
	if cfg.CacheDir == "" {
		cfg.CacheDir = filepath.Join(cfg.WorkDir, "cache")
	}
	if cfg.LogDir == "" {
		cfg.LogDir = filepath.Join(cfg.WorkDir, "logs")
	}

	if err := ensureDirs(cfg); err != nil {
		return err
	}
	m.mu.Lock()
	m.cfg = cfg
	m.bootstrap = bootstrap
	m.mu.Unlock()
	return nil
}

func (m *Manager) LoadFile(path string) error {
	data, err := os.ReadFile(path)
	if err != nil {
		return err
	}
	var fileCfg Config
	if err := json.Unmarshal(data, &fileCfg); err != nil {
		return err
	}
	bootstrap := LoadBootstrap()

	if fileCfg.WorkDir == "" {
		fileCfg.WorkDir = bootstrap.ResolveWorkDir()
	}
	if fileCfg.CacheDir == "" {
		fileCfg.CacheDir = filepath.Join(fileCfg.WorkDir, "cache")
	}
	if fileCfg.LogDir == "" {
		fileCfg.LogDir = filepath.Join(fileCfg.WorkDir, "logs")
	}

	if err := ensureDirs(fileCfg); err != nil {
		return err
	}
	m.mu.Lock()
	m.cfg = fileCfg
	m.configPath = path
	m.bootstrap = bootstrap
	m.mu.Unlock()
	return nil
}

func ensureDirs(cfg Config) error {
	dirs := []string{cfg.LogDir, cfg.WorkDir, cfg.CacheDir}
	for _, d := range dirs {
		if d != "" {
			if err := os.MkdirAll(d, 0755); err != nil {
				return err
			}
		}
	}
	return nil
}

func (m *Manager) Get() Config {
	m.mu.RLock()
	defer m.mu.RUnlock()
	return m.cfg
}

func (m *Manager) RootDir() string { return m.Get().WorkDir }

// Bootstrap devuelve la preferencia de directorio cargada.
func (m *Manager) Bootstrap() Bootstrap {
	m.mu.RLock()
	defer m.mu.RUnlock()
	return m.bootstrap
}

// SetBootstrap actualiza la preferencia de directorio en memoria y la persiste.
func (m *Manager) SetBootstrap(b Bootstrap) error {
	if err := SaveBootstrap(b); err != nil {
		return err
	}
	m.mu.Lock()
	m.bootstrap = b
	m.mu.Unlock()
	return nil
}

func (m *Manager) UpdateConfig(cfg Config) {
	m.mu.Lock()
	m.cfg = cfg
	configPath := m.configPath
	m.mu.Unlock()
	if configPath != "" {
		data, _ := json.MarshalIndent(cfg, "", "  ")
		_ = os.WriteFile(configPath, data, 0644)
	}
}
