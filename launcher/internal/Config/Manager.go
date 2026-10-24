package config

import (
	"bytes"
	"encoding/json"
	"os"
	"path/filepath"
	"sync"

	"StepLauncher/internal/Config/Version"
	v1 "StepLauncher/internal/Config/v1"
	globalutils "StepLauncher/internal/System/Utils"
)

type Manager struct {
	mu         sync.RWMutex
	cfg        Config
	configPath string
	logFn      func(format string, args ...interface{})
	// unknown guarda los bloques top-level que este binario no conoce
	// (de versiones futuras): se reescriben intactos al guardar para no
	// amputar nunca la config al abrir un archivo más nuevo.
	unknown map[string]json.RawMessage
}

func (m *Manager) SetLogFn(fn func(format string, args ...interface{})) {
	m.mu.Lock()
	defer m.mu.Unlock()
	m.logFn = fn
}

func (m *Manager) logf(format string, args ...interface{}) {
	m.mu.RLock()
	fn := m.logFn
	m.mu.RUnlock()
	if fn != nil {
		fn("[Config] "+format, args...)
	}
}

func NewManager(path string) *Manager {
	m := &Manager{cfg: Default(), configPath: path}
	m.load()
	if _, err := os.Stat(path); err != nil {
		m.Save()
	}
	return m
}

func (m *Manager) load() {
	data, err := os.ReadFile(m.configPath)
	if err != nil {
		m.logf("Configuracion cargada: no existe archivo, usando valores por defecto (%s)", m.configPath)
		return
	}
	var raw map[string]json.RawMessage
	if err := json.Unmarshal(data, &raw); err != nil {
		m.logf("WARN: configuracion corrupta (%s), usando valores por defecto: %v", m.configPath, err)
		return
	}
	if _, ok := raw["minecraftConfig"]; ok {
		var cfg Config
		if json.Unmarshal(data, &cfg) != nil {
			m.logf("WARN: configuracion invalida (%s), usando valores por defecto", m.configPath)
			return
		}
		m.cfg = cfg
		m.splitUnknown(raw)
		m.migrateRichPresence(raw)
		m.migrateRemovedV1Keys(raw)
		m.purgeRemovedTopKeys(raw)
		m.ensureSchema()
		m.sanitize()
		m.Save()
		m.logf("Configuracion cargada: %s | uiScale=%d%% | background=%s | downloads=%d | proxy=%v",
			m.configPath, m.cfg.Personalization.UIScale, m.cfg.Personalization.Background.Type,
			m.cfg.Launcher.ConcurrentDownloads, m.cfg.MinecraftConfig.ProxyEnabled)
		return
	}
	m.migrateLegacy(data)
}

// splitUnknown aparta los bloques que este binario no entiende para
// devolverlos intactos en el próximo guardado (compatibilidad hacia
// adelante: una 2.5.1 abriendo un archivo de la 2.6 no lo amputa).
func (m *Manager) splitUnknown(raw map[string]json.RawMessage) {
	m.unknown = nil
	for k, v := range raw {
		if !knownTopKeys[k] {
			if m.unknown == nil {
				m.unknown = make(map[string]json.RawMessage)
			}
			cp := make(json.RawMessage, len(v))
			copy(cp, v)
			m.unknown[k] = cp
		}
	}
	if len(m.unknown) > 0 {
		m.logf("Bloques futuros preservados: %d (se reescribirán intactos)", len(m.unknown))
	}
}

// ensureSchema aplica las migraciones pendientes hasta CurrentSchemaVersion.
// Cada update con cambios de esquema añade aquí su paso N→N+1
// (la forma del esquema vive en Config/vN).
func (m *Manager) ensureSchema() {
	if m.cfg.SchemaVersion < CurrentSchemaVersion {
		m.cfg.SchemaVersion = CurrentSchemaVersion
	}
}

// purgeRemovedTopKeys elimina bloques top-level ya muertos (hoy: idle).
// Sin esto, splitUnknown los preservaría como "futuros" y nunca se purgarían.
func (m *Manager) purgeRemovedTopKeys(raw map[string]json.RawMessage) {
	for _, k := range v1.RemovedTopKeys {
		if _, exists := raw[k]; exists {
			m.logf("Bloque eliminado en v1 purgado al guardar: %s", k)
		}
		if m.unknown != nil {
			delete(m.unknown, k)
		}
	}
}

// migrateRichPresence traslada el antiguo bloque propio "richPresence"
// (objeto {"enabled": bool} o booleano directo) al nuevo booleano simple
// dentro de "launcher". Si la clave ya existe en "launcher", se respeta
// el valor nuevo y solo se descarta el bloque viejo al guardar.
func (m *Manager) migrateRichPresence(raw map[string]json.RawMessage) {
	oldRaw, ok := raw["richPresence"]
	if !ok || len(oldRaw) == 0 {
		return
	}
	// Si el bloque launcher ya trae richPresence, no migrar encima.
	if launcherRaw, ok := raw["launcher"]; ok {
		var launcherKeys map[string]json.RawMessage
		if json.Unmarshal(launcherRaw, &launcherKeys) == nil {
			if _, exists := launcherKeys["richPresence"]; exists {
				return
			}
		}
	}
	// Formato antiguo: objeto {"enabled": bool}
	var oldObj struct {
		Enabled *bool `json:"enabled"`
	}
	if err := json.Unmarshal(oldRaw, &oldObj); err == nil && oldObj.Enabled != nil {
		m.cfg.Launcher.RichPresence = oldObj.Enabled
		m.logf("RichPresence migrado desde bloque propio a game.richPresence=%v", *oldObj.Enabled)
		return
	}
	// Formato alternativo: booleano directo
	var oldBool bool
	if err := json.Unmarshal(oldRaw, &oldBool); err == nil {
		m.cfg.Launcher.RichPresence = &oldBool
		m.logf("RichPresence migrado desde bloque propio a game.richPresence=%v", oldBool)
	}
}

// migrateRemovedV1Keys limpia claves eliminadas en v1 (hoy: maxCores).
// El struct ya no trae el campo, así que json.Unmarshal la ignora y el
// próximo Save la borra del launcher_config.json; aquí solo se avisa.
// Las referencias mandan desde Config/v1 (v1.RemovedLauncherKeys).
func (m *Manager) migrateRemovedV1Keys(raw map[string]json.RawMessage) {
	if key, found := v1.HasRemovedLauncherKey(raw); found {
		m.logf("Clave eliminada en v1 ignorada y purgada al guardar: launcher.%s", key)
	}
}

func (m *Manager) migrateLegacy(data []byte) {
	var legacy struct {
		MaxRAMMB             int     `json:"maxRam"`
		MaxMbps              float64 `json:"maxMbps"`
		ConcurrentDownloads  int     `json:"concurrentDownloads"`
		UIScale              int     `json:"uiScale"`
		HardwareEnabled      bool    `json:"hardwareEnabled"`
		HardwareAcceleration bool    `json:"hardwareAcceleration"`
		GPUType              string  `json:"gpuType"`
		GPUPreset            string  `json:"gpuPreset"`
		JavaMode             string  `json:"javaMode"`
		JavaCustomPath       string  `json:"javaCustomPath"`
		ProxyEnabled         bool    `json:"proxyEnabled"`
		ProxyHost            string  `json:"proxyHost"`
		ProxyPort            int     `json:"proxyPort"`
		ProxyUser            string  `json:"proxyUser"`
		ProxyPass            string  `json:"proxyPass"`
		AuthVerify           bool    `json:"authVerify"`
		WindowWidth          int     `json:"windowWidth"`
		WindowHeight         int     `json:"windowHeight"`
		Fullscreen           bool    `json:"fullscreen"`
		JavaArgs             string  `json:"javaArgs"`
		GameArgs             string  `json:"gameArgs"`
		OfflineMode          bool    `json:"offlineMode"`
		CompatMode           bool    `json:"compatMode"`
		DetailedLogs         bool    `json:"detailedLogs"`
	}
	if err := json.Unmarshal(data, &legacy); err != nil {
		return
	}
	cfg := Default()
	cfg.MinecraftConfig.HardwareEnabled = legacy.HardwareEnabled
	cfg.MinecraftConfig.HardwareAcceleration = legacy.HardwareAcceleration
	cfg.MinecraftConfig.GPUType = legacy.GPUType
	cfg.MinecraftConfig.GPUPreset = legacy.GPUPreset
	cfg.MinecraftConfig.JavaMode = legacy.JavaMode
	cfg.MinecraftConfig.JavaCustomPath = legacy.JavaCustomPath
	cfg.MinecraftConfig.ProxyEnabled = legacy.ProxyEnabled
	cfg.MinecraftConfig.ProxyHost = legacy.ProxyHost
	cfg.MinecraftConfig.ProxyPort = legacy.ProxyPort
	cfg.MinecraftConfig.ProxyUser = legacy.ProxyUser
	cfg.MinecraftConfig.ProxyPass = legacy.ProxyPass
	cfg.MinecraftConfig.AuthVerify = legacy.AuthVerify
	cfg.MinecraftConfig.WindowWidth = legacy.WindowWidth
	cfg.MinecraftConfig.WindowHeight = legacy.WindowHeight
	cfg.MinecraftConfig.Fullscreen = legacy.Fullscreen
	cfg.MinecraftConfig.JavaArgs = legacy.JavaArgs
	cfg.MinecraftConfig.GameArgs = legacy.GameArgs
	cfg.MinecraftConfig.OfflineMode = legacy.OfflineMode
	cfg.MinecraftConfig.CompatMode = legacy.CompatMode
	cfg.MinecraftConfig.DetailedLogs = legacy.DetailedLogs
	if legacy.MaxRAMMB > 0 {
		cfg.Launcher.MaxRAMGB = legacy.MaxRAMMB / 1024
	}
	cfg.Launcher.MaxMbps = legacy.MaxMbps
	cfg.Launcher.ConcurrentDownloads = legacy.ConcurrentDownloads
	if legacy.UIScale >= 50 && legacy.UIScale <= 200 {
		cfg.Personalization.UIScale = legacy.UIScale
	}
	m.cfg = cfg
	// Las claves que no son del formato plano legado viajan como
	// desconocidas para no perderlas al guardar.
	var raw map[string]json.RawMessage
	if json.Unmarshal(data, &raw) == nil {
		for k, v := range raw {
			if !legacyFlatKeys[k] {
				if m.unknown == nil {
					m.unknown = make(map[string]json.RawMessage)
				}
				cp := make(json.RawMessage, len(v))
				copy(cp, v)
				m.unknown[k] = cp
			}
		}
	}
	m.sanitize()
	m.logf("Configuracion legada migrada al formato nuevo (uiScale=%d%%, downloads=%d)", cfg.Personalization.UIScale, cfg.Launcher.ConcurrentDownloads)
}

// legacyFlatKeys son las claves del formato plano antiguo (todo lo demás
// se preserva como bloque desconocido).
var legacyFlatKeys = map[string]bool{
	"maxRam": true, "maxMbps": true, "concurrentDownloads": true, "uiScale": true,
	"hardwareEnabled": true, "hardwareAcceleration": true, "gpuType": true, "gpuPreset": true,
	"javaMode": true, "javaCustomPath": true, "proxyEnabled": true, "proxyHost": true,
	"proxyPort": true, "proxyUser": true, "proxyPass": true, "authVerify": true,
	"windowWidth": true, "windowHeight": true, "fullscreen": true, "javaArgs": true,
	"gameArgs": true, "offlineMode": true, "compatMode": true, "detailedLogs": true,
}

func (m *Manager) Get() Config {
	m.mu.RLock()
	defer m.mu.RUnlock()
	return m.cfg
}

func (m *Manager) Path() string {
	return m.configPath
}

func (m *Manager) Save() error {
	m.mu.Lock()
	saved := false
	defer func() {
		m.mu.Unlock()
		if saved {
			m.logf("Configuracion guardada: %s", m.configPath)
		}
	}()
	if m.configPath == "" {
		return nil
	}
	if err := os.MkdirAll(filepath.Dir(m.configPath), 0755); err != nil {
		return err
	}
	// Sellar versión de esquema y de app en cada escritura.
	m.cfg.SchemaVersion = CurrentSchemaVersion
	m.cfg.AppVersion = version.AppVersion
	data, err := json.Marshal(m.cfg)
	if err != nil {
		return err
	}
	// Reinyectar los bloques futuros intactos (nunca se amputan).
	if len(m.unknown) > 0 {
		var out map[string]json.RawMessage
		if err := json.Unmarshal(data, &out); err != nil {
			return err
		}
		for k, v := range m.unknown {
			if _, exists := out[k]; !exists {
				out[k] = v
			}
		}
		if data, err = json.MarshalIndent(out, "", "  "); err != nil {
			return err
		}
	} else {
		var pretty bytes.Buffer
		if err := json.Indent(&pretty, data, "", "  "); err != nil {
			return err
		}
		data = pretty.Bytes()
	}
	if _, err := globalutils.SafeWriteFile(m.configPath, append(data, '\n'), 0644); err != nil {
		return err
	}
	saved = true
	return nil
}
