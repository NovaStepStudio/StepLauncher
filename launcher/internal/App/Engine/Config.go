package engine

import (
	"strings"

	engineconfig "StepLauncher/internal/Config/Engine"
	"StepLauncher/internal/Game/Downloads"
	"StepLauncher/internal/System/Cache"
	"StepLauncher/internal/System/Platform"
)

func (e *Engine) Config() engineconfig.Config {
	return e.config.Get()
}

func (e *Engine) ConfigManager() *engineconfig.Manager {
	return e.config
}

func (e *Engine) TotalRAMGB() int {
	totalMB := platform.TotalRAMMB()
	if totalMB <= 0 {
		return 4
	}
	gb := int(totalMB / 1024)
	if gb < 1 {
		return 1
	}
	return gb
}

func (e *Engine) RecommendedRAMGB() int {
	total := e.TotalRAMGB()
	switch {
	case total <= 2:
		if total-1 < 1 {
			return 1
		}
		return total - 1
	case total <= 4:
		return 2
	case total <= 8:
		return 4
	case total <= 16:
		return 6
	default:
		return 8
	}
}

func (e *Engine) MaxRAMGB() int {
	cfg := e.config.Get()
	return cfg.MaxRAMMB / 1024
}

func (e *Engine) SetMaxRAM(gb int) {
	cfg := e.config.Get()
	cfg.MaxRAMMB = gb * 1024
	e.config.UpdateConfig(cfg)
}

func (e *Engine) SetConcurrentDownloads(n int) {
	if n < 1 {
		n = 1
	}
	if n > 8 {
		n = 8
	}
	cfg := e.config.Get()
	cfg.ConcurrentDownloads = n
	e.config.UpdateConfig(cfg)
	if e.downloader != nil {
		e.downloader.SetMaxConcurrency(n)
	}
	if e.sharedDl != nil {
		e.sharedDl.SetMaxConcurrency(n)
	}
}

// SetDownloadJava activa o desactiva la descarga del Java oficial de Mojang
// en vivo (las descargas nuevas lo respetan).
func (e *Engine) SetDownloadJava(v bool) {
	if platform.IsAndroid() {
		v = false
	}
	cfg := e.config.Get()
	cfg.DownloadJavaRuntime = &v
	e.config.UpdateConfig(cfg)
	if e.downloader != nil {
		e.downloader.SetDownloadJava(v)
	}
	if e.sharedDl != nil {
		e.sharedDl.SetDownloadJava(v)
	}
}

// DownloadPreset define la calidad de conexión del preset de descargas:
// "bad" (mala), "normal" o "best" (mejor). Valores desconocidos usan normal.
func ApplyDownloadPresetValues(level string) (concurrency, maxRetries, stallTimeoutMs, maxStallRetries int) {
	switch level {
	case "bad":
		return 2, 20, 60000, 10
	case "best":
		return 8, 10, 30000, 5
	default:
		return 4, 15, 60000, 10
	}
}

// ApplyDownloadPreset aplica de un toque los valores de descarga según la
// calidad de conexión elegida en Ajustes > Descargas.
func (e *Engine) ApplyDownloadPreset(level string) {
	concurrency, maxRetries, stallTimeoutMs, maxStallRetries := ApplyDownloadPresetValues(level)
	cfg := e.config.Get()
	cfg.ConcurrentDownloads = concurrency
	cfg.MaxRetries = maxRetries
	cfg.StallTimeoutMs = stallTimeoutMs
	cfg.MaxStallRetries = maxStallRetries
	e.config.UpdateConfig(cfg)
	if e.downloader != nil {
		e.downloader.SetMaxConcurrency(concurrency)
		e.downloader.SetRetryDefaults(maxRetries, stallTimeoutMs, maxStallRetries, cfg.SkipVerify)
	}
	if e.sharedDl != nil {
		e.sharedDl.SetMaxConcurrency(concurrency)
		e.sharedDl.SetRetryDefaults(maxRetries, stallTimeoutMs, maxStallRetries, cfg.SkipVerify)
	}
}

func (e *Engine) SetMaxMbps(mbps float64) {
	cfg := e.config.Get()
	cfg.MaxMbps = mbps
	e.config.UpdateConfig(cfg)
	e.applyNetworkConfig(cfg)
}

// SetMinMbps aplica el piso de velocidad y reconstruye el cliente HTTP.
func (e *Engine) SetMinMbps(mbps float64) {
	if mbps < 0 {
		mbps = 0
	}
	cfg := e.config.Get()
	cfg.MinMbps = mbps
	e.config.UpdateConfig(cfg)
	e.applyNetworkConfig(cfg)
}

// SetDownloadRetry aplica los reintentos globales al motor y a las colas
// de descarga en vivo (las descargas nuevas usan estos valores).
func (e *Engine) SetDownloadRetry(maxRetries, stallTimeoutMs, maxStallRetries int, skipVerify bool) {
	cfg := e.config.Get()
	cfg.MaxRetries = maxRetries
	cfg.StallTimeoutMs = stallTimeoutMs
	cfg.MaxStallRetries = maxStallRetries
	cfg.SkipVerify = skipVerify
	e.config.UpdateConfig(cfg)
	if e.downloader != nil {
		e.downloader.SetRetryDefaults(maxRetries, stallTimeoutMs, maxStallRetries, skipVerify)
	}
	if e.sharedDl != nil {
		e.sharedDl.SetRetryDefaults(maxRetries, stallTimeoutMs, maxStallRetries, skipVerify)
	}
}

func (e *Engine) applyNetworkConfig(cfg engineconfig.Config) {
	// El cliente HTTP respeta el proxy explícito de Ajustes > Descargas
	// (http/https/socks5) y nunca el del sistema: ver BuildProxyFunc. Además
	// del límite de velocidad, aquí también viaja a los gestores de descarga
	// y a los providers de modloaders sin reiniciar.
	client, err := downloads.NewConfiguredHTTPClient(
		cfg.MaxMbps,
		cfg.ProxyEnabled,
		cfg.ProxyHost,
		cfg.ProxyPort,
		cfg.ProxyUser,
		cfg.ProxyPass,
	)
	if err != nil {
		if e.log != nil {
			e.log.Warn("No se pudo aplicar la configuración de red: %v", err)
		}
		return
	}
	if e.downloader != nil {
		e.downloader.SetHTTPClient(client)
	}
	if e.sharedDl != nil {
		e.sharedDl.SetHTTPClient(client)
	}
	// Los providers de modloaders guardan su propio cliente: propagarlo para
	// que el proxy/límite nuevo aplique a los metadatos sin reiniciar.
	// (nil durante la inicialización: el orquestador aún no existe.)
	if e.modloader != nil {
		e.modloader.SetHTTPClient(client)
	}
}

func (e *Engine) SetVerifyIntegrity(v bool) {
	cfg := e.config.Get()
	cfg.VerifyIntegrity = v
	e.config.UpdateConfig(cfg)
}

func (e *Engine) SetVerifyBeforeLaunch(v bool) {
	cfg := e.config.Get()
	cfg.VerifyBeforeLaunch = v
	e.config.UpdateConfig(cfg)
}

// SetCacheTTLs aplica en caliente la caducidad de la caché por categoría.
// Los valores vacíos dejan la caducidad por defecto del motor.
func (e *Engine) SetCacheTTLs(manifest, assets, versions, modloader, java string) {
	if e.cache == nil {
		return
	}
	ttls := cache.DefaultTTLs()
	if v := strings.TrimSpace(manifest); v != "" {
		ttls.Manifest = parseDuration(v, ttls.Manifest)
	}
	if v := strings.TrimSpace(assets); v != "" {
		ttls.Assets = parseDuration(v, ttls.Assets)
	}
	if v := strings.TrimSpace(versions); v != "" {
		ttls.Versions = parseDuration(v, ttls.Versions)
	}
	if v := strings.TrimSpace(modloader); v != "" {
		ttls.Modloader = parseDuration(v, ttls.Modloader)
	}
	if v := strings.TrimSpace(java); v != "" {
		ttls.Java = parseDuration(v, ttls.Java)
	}
	e.cache.SetTTLs(ttls)
	if e.log != nil {
		e.log.Info("Caducidad de caché aplicada: manifest=%s assets=%s versions=%s modloader=%s java=%s",
			ttls.Manifest, ttls.Assets, ttls.Versions, ttls.Modloader, ttls.Java)
	}
}
