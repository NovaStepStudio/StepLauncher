package services

import (
	"StepLauncher/internal/App"
	engine "StepLauncher/internal/App/Engine"
	"StepLauncher/internal/Config"
	platform "StepLauncher/internal/System/Platform"
	"StepLauncher/internal/System/Utils"
	"errors"
	"os"
	"path/filepath"
)

// ConfigService gestiona configuracion general, cache y hardware.
type ConfigService struct {
	handler *app.App
	engine  *engine.Engine
}

func NewConfigService(handler *app.App, eng *engine.Engine) *ConfigService {
	return &ConfigService{handler: handler, engine: eng}
}

type RecommendedRAMResult struct {
	MinRam   int    `json:"minRam"`
	MaxRam   int    `json:"maxRam"`
	GcPreset string `json:"gcPreset"`
}

func (s *ConfigService) CancelIntegrityCheck() {
	if s.handler != nil {
		s.handler.CancelIntegrityCheck()
	}
}

func (s *ConfigService) ClearAllCache() int {
	return s.handler.ClearAllCache()
}

func (s *ConfigService) DeleteCacheCategory(category string) int {
	if s.engine == nil {
		return 0
	}
	return s.engine.DeleteCacheCategory(category)
}

func (s *ConfigService) DeleteCacheEntry(category, key string) error {
	if s.engine == nil {
		return errors.New("engine no disponible")
	}
	return s.engine.DeleteCacheEntry(category, key)
}

func (s *ConfigService) DetectJavaInstallations() []string {
	return s.handler.DetectJavaInstallations()
}

// DetectGPUs devuelve las GPU del equipo para el selector de Gráficos.
func (s *ConfigService) DetectGPUs() []platform.GPUInfo {
	return platform.DetectGPUs()
}

func (s *ConfigService) GetCacheInfo() engine.CacheInfo {
	if s.handler == nil {
		return engine.CacheInfo{}
	}
	return s.handler.GetCacheInfo()
}

func (s *ConfigService) GetConfig() config.Config {
	return s.handler.GetConfig()
}

func (s *ConfigService) GetIntegritySector() string {
	if s.handler == nil {
		return "todo"
	}
	return s.handler.GetIntegritySector()
}

func (s *ConfigService) GetMinecraftConfig() config.MinecraftConfig {
	return s.handler.GetMinecraftConfig()
}

func (s *ConfigService) GetMinMbps() float64 {
	if s.handler == nil {
		return 0
	}
	return s.handler.GetConfig().Launcher.MinMbps
}

func (s *ConfigService) GetMaxRetries() int {
	if s.handler == nil {
		return 15
	}
	return s.handler.GetConfig().Launcher.MaxRetries
}

func (s *ConfigService) GetStallTimeoutMs() int {
	if s.handler == nil {
		return 60000
	}
	return s.handler.GetConfig().Launcher.StallTimeoutMs
}

func (s *ConfigService) GetMaxStallRetries() int {
	if s.handler == nil {
		return 10
	}
	return s.handler.GetConfig().Launcher.MaxStallRetries
}

func (s *ConfigService) GetSkipVerify() bool {
	if s.handler == nil {
		return true
	}
	return s.handler.GetSkipVerify()
}

// GetDownloadJavaRuntime indica si se descarga el Java oficial de Mojang.
func (s *ConfigService) GetDownloadJavaRuntime() bool {
	if s.handler == nil {
		return true
	}
	return s.handler.GetDownloadJavaRuntime()
}

// SetDownloadJavaRuntime persiste si se descarga el Java oficial de Mojang.
func (s *ConfigService) SetDownloadJavaRuntime(v bool) {
	if s.handler != nil {
		s.handler.SetDownloadJavaRuntime(v)
	}
}

// ApplyDownloadPreset aplica de un toque los valores de descarga según la
// calidad de conexión ("bad", "normal" o "best").
func (s *ConfigService) ApplyDownloadPreset(level string) {
	if s.handler != nil {
		s.handler.ApplyDownloadPreset(level)
	}
}

func (s *ConfigService) GetTrayOnClose() bool {
	if s.handler == nil {
		return true
	}
	return s.handler.GetTrayOnClose()
}

func (s *ConfigService) SetMinMbps(mbps float64) {
	if s.handler != nil {
		s.handler.SetMinMbps(mbps)
	}
}

func (s *ConfigService) SetMaxRetries(n int) {
	if s.handler != nil {
		s.handler.SetDownloadRetry(n,
			s.handler.GetConfig().Launcher.StallTimeoutMs,
			s.handler.GetConfig().Launcher.MaxStallRetries,
			s.handler.GetConfig().Launcher.SkipVerifyValue())
	}
}

func (s *ConfigService) SetStallTimeoutMs(ms int) {
	if s.handler != nil {
		s.handler.SetDownloadRetry(
			s.handler.GetConfig().Launcher.MaxRetries,
			ms,
			s.handler.GetConfig().Launcher.MaxStallRetries,
			s.handler.GetConfig().Launcher.SkipVerifyValue())
	}
}

func (s *ConfigService) SetMaxStallRetries(n int) {
	if s.handler != nil {
		s.handler.SetDownloadRetry(
			s.handler.GetConfig().Launcher.MaxRetries,
			s.handler.GetConfig().Launcher.StallTimeoutMs,
			n,
			s.handler.GetConfig().Launcher.SkipVerifyValue())
	}
}

func (s *ConfigService) SetSkipVerify(v bool) {
	if s.handler != nil {
		s.handler.SetSkipVerify(v)
	}
}

func (s *ConfigService) SetTrayOnClose(v bool) {
	if s.handler != nil {
		s.handler.SetTrayOnClose(v)
	}
}

// SetNotifyInstall guarda el aviso del sistema al terminar una instalación
// (Ajustes > General > Notificaciones). La lectura la hace el frontend desde
// la foto de la config (launcher.notifyInstall), igual que el resto.
func (s *ConfigService) SetNotifyInstall(v bool) {
	if s.handler != nil {
		s.handler.SetNotifyInstall(v)
	}
}

// SetNotifyLaunch guarda el aviso del sistema al lanzar Minecraft (Ajustes >
// General > Notificaciones).
func (s *ConfigService) SetNotifyLaunch(v bool) {
	if s.handler != nil {
		s.handler.SetNotifyLaunch(v)
	}
}

func (s *ConfigService) GetSeparateGameDir() bool {
	if s.handler == nil {
		return true
	}
	return s.handler.GetSeparateGameDir()
}

func (s *ConfigService) IntegrityStatus() engine.IntegrityProgress {
	if s.handler == nil {
		return engine.IntegrityProgress{State: engine.IntegrityStateIdle}
	}
	return s.handler.IntegrityStatus()
}

func (s *ConfigService) MaxRAMGB() int {
	return s.handler.MaxRAMGB()
}

func (s *ConfigService) RecommendedRAM() RecommendedRAMResult {
	if s.engine == nil {
		return RecommendedRAMResult{}
	}
	minRAM, maxRAM, gcPreset := s.engine.RecommendedRAM()
	return RecommendedRAMResult{MinRam: minRAM, MaxRam: maxRAM, GcPreset: gcPreset}
}

func (s *ConfigService) RecommendedRAMGB() int {
	if s.engine == nil {
		return 0
	}
	return s.engine.RecommendedRAMGB()
}

func (s *ConfigService) RefreshCache(category, key string) error {
	if s.engine == nil {
		return errors.New("engine no disponible")
	}
	return s.engine.RefreshCache(category, key)
}

func (s *ConfigService) ResetConfig() error {
	return s.handler.ResetConfig()
}

func (s *ConfigService) SetAuthVerify(verify bool) {
	s.handler.SetAuthVerify(verify)
}

func (s *ConfigService) SetConcurrentDownloads(n int) {
	s.handler.SetConcurrentDownloads(n)
}

func (s *ConfigService) SetIntegritySector(sector string) {
	if s.handler != nil {
		s.handler.SetIntegritySector(sector)
	}
}

func (s *ConfigService) SetLaunchAfterInstall(v bool) {
	if s.handler != nil {
		s.handler.SetLaunchAfterInstall(v)
	}
}

func (s *ConfigService) SetMaxMbps(mbps float64) {
	s.handler.SetMaxMbps(mbps)
}

func (s *ConfigService) SetMaxRAM(gb int) {
	s.handler.SetMaxRAM(gb)
}

func (s *ConfigService) SetProxy(enabled bool, host string, port int, user, pass string) {
	s.handler.SetProxy(enabled, host, port, user, pass)
}

func (s *ConfigService) SetSeparateGameDir(v bool) {
	if s.handler != nil {
		s.handler.SetSeparateGameDir(v)
	}
}

func (s *ConfigService) SetVerifyBeforeLaunch(v bool) {
	s.handler.SetVerifyBeforeLaunch(v)
}

func (s *ConfigService) SetVerifyIntegrity(v bool) {
	s.handler.SetVerifyIntegrity(v)
}

// SetCacheTTLs guarda y aplica la caducidad de la caché por categoría.
func (s *ConfigService) SetCacheTTLs(manifest, assets, versions, modloader, java string) {
	s.handler.SetCacheTTLs(manifest, assets, versions, modloader, java)
}

// SetGameLogsConfig guarda los ajustes del panel de registros del juego.
func (s *ConfigService) SetGameLogsConfig(cfg config.GameLogsConfig) {
	s.handler.SetGameLogsConfig(cfg)
}

// GetTempInfo devuelve la foto de los archivos temporales del launcher
// (tamaño y número de ficheros de cada zona).
func (s *ConfigService) GetTempInfo() engine.TempInfo {
	if s.engine == nil {
		return engine.TempInfo{}
	}
	return s.engine.TempInfo()
}

// ClearTempCategory limpia una zona de archivos temporales concreta.
func (s *ConfigService) ClearTempCategory(key string) engine.TempCleanupResult {
	if s.engine == nil {
		return engine.TempCleanupResult{}
	}
	res, err := s.engine.ClearTempCategory(key)
	if err != nil {
		return engine.TempCleanupResult{}
	}
	return res
}

// ClearAllTemp limpia todas las zonas de archivos temporales.
func (s *ConfigService) ClearAllTemp() engine.TempCleanupResult {
	if s.engine == nil {
		return engine.TempCleanupResult{}
	}
	res, err := s.engine.ClearAllTemp()
	if err != nil {
		return engine.TempCleanupResult{}
	}
	return res
}

func (s *ConfigService) StartIntegrityCheck(scope string) error {
	if s.handler == nil {
		return errors.New("handler no disponible")
	}
	return s.handler.StartIntegrityCheck(scope)
}

func (s *ConfigService) TotalRAMGB() int {
	return s.handler.TotalRAMGB()
}

func (s *ConfigService) UpdateMinecraftConfig(mc config.MinecraftConfig) {
	s.handler.UpdateMinecraftConfig(mc)
	// El puente Java necesita saber ANTES de mostrar la Surface si la versión
	// abre ventana con SDL3. El marcador es un archivo en la raíz privada:
	// MainActivity lo lee cuando showGameSurfaceWithMargin entra en juego.
	if platform.IsAndroid() {
		root := utils.PrivateExecRoot()
		if root != "" {
			marker := filepath.Join(root, "StepLauncher", "stepruntime", "sdl.enabled")
			if mc.AndroidSdlMode {
				_ = os.MkdirAll(filepath.Dir(marker), 0755)
				_ = os.WriteFile(marker, []byte("1\n"), 0644)
			} else {
				_ = os.Remove(marker)
			}
		}
	}
}
