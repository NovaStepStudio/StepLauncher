package config

// SetGameLogsConfig guarda los ajustes del panel de registros del juego.
func (m *Manager) SetGameLogsConfig(cfg GameLogsConfig) error {
	m.mu.Lock()
	m.cfg.GameLogs = cfg.GameLogsConfigValue()
	m.mu.Unlock()
	m.logf("Ajustes de registros -> lineas=%d", cfg.MaxLines)
	return m.Save()
}

// SetCacheTTLs persiste la caducidad de la caché por categoría. Los
// valores vacíos dejan la caducidad por defecto.
func (m *Manager) SetCacheTTLs(manifest, assets, versions, modloader, java string) error {
	m.mu.Lock()
	m.cfg.Launcher.CacheTTLManifest = manifest
	m.cfg.Launcher.CacheTTLAssets = assets
	m.cfg.Launcher.CacheTTLVersions = versions
	m.cfg.Launcher.CacheTTLModloader = modloader
	m.cfg.Launcher.CacheTTLJava = java
	m.mu.Unlock()
	m.logf("Cache TTL -> manifest=%s assets=%s versions=%s modloader=%s java=%s",
		manifest, assets, versions, modloader, java)
	return m.Save()
}

func (m *Manager) SetMaxRAMGB(gb int) error {
	m.mu.Lock()
	if gb < 1 {
		gb = 2
	}
	m.cfg.Launcher.MaxRAMGB = gb
	m.mu.Unlock()
	m.logf("MaxRAM -> %dGB", gb)
	return m.Save()
}

func (m *Manager) SetMaxMbps(mbps float64) error {
	m.mu.Lock()
	m.cfg.Launcher.MaxMbps = mbps
	m.mu.Unlock()
	m.logf("MaxMbps -> %.1f", mbps)
	return m.Save()
}

func (m *Manager) SetConcurrentDownloads(n int) error {
	m.mu.Lock()
	if n < 1 {
		n = 1
	}
	if n > 8 {
		n = 8
	}
	m.cfg.Launcher.ConcurrentDownloads = n
	m.mu.Unlock()
	m.logf("ConcurrentDownloads -> %d", n)
	return m.Save()
}

// SetDownloadJavaRuntime persiste si se descarga el Java oficial de Mojang.
func (m *Manager) SetDownloadJavaRuntime(v bool) error {
	val := v
	m.mu.Lock()
	m.cfg.Launcher.DownloadJavaRuntime = &val
	m.mu.Unlock()
	m.logf("DownloadJavaRuntime -> %v", v)
	return m.Save()
}

// SetNewsEnabled persiste si se muestran las noticias de Minecraft.
func (m *Manager) SetNewsEnabled(v bool) error {
	val := v
	m.mu.Lock()
	m.cfg.Launcher.NewsEnabled = &val
	m.mu.Unlock()
	m.logf("NewsEnabled -> %v", v)
	return m.Save()
}

func (m *Manager) SetHideLauncher(v bool) error {
	m.mu.Lock()
	m.cfg.Launcher.HideLauncherOnLaunch = v
	m.mu.Unlock()
	m.logf("HideLauncherOnLaunch -> %v", v)
	return m.Save()
}

func (m *Manager) SetVerifyIntegrity(v bool) error {
	val := v
	skip := !v
	m.mu.Lock()
	m.cfg.Launcher.VerifyIntegrity = &val
	// Mismo ajuste visto desde la interfaz: omitir verificación es lo
	// contrario de verificar integridad.
	m.cfg.Launcher.SkipVerify = &skip
	m.mu.Unlock()
	m.logf("VerifyIntegrity -> %v (skipVerify -> %v)", val, skip)
	return m.Save()
}

// SetSkipVerify persiste omitir verificación y lo refleja en integridad.
func (m *Manager) SetSkipVerify(v bool) error {
	val := v
	integrity := !v
	m.mu.Lock()
	m.cfg.Launcher.SkipVerify = &val
	m.cfg.Launcher.VerifyIntegrity = &integrity
	m.mu.Unlock()
	m.logf("SkipVerify -> %v (verifyIntegrity -> %v)", val, integrity)
	return m.Save()
}

func (m *Manager) SetTrayOnClose(v bool) error {
	val := v
	m.mu.Lock()
	m.cfg.Launcher.TrayOnClose = &val
	m.mu.Unlock()
	m.logf("TrayOnClose -> %v", val)
	return m.Save()
}

// SetNotifyInstall activa o desactiva el aviso del sistema al terminar una
// instalación (Ajustes > General > Notificaciones).
func (m *Manager) SetNotifyInstall(v bool) error {
	val := v
	m.mu.Lock()
	m.cfg.Launcher.NotifyInstall = &val
	m.mu.Unlock()
	m.logf("NotifyInstall -> %v", val)
	return m.Save()
}

// SetNotifyLaunch activa o desactiva el aviso del sistema al lanzar Minecraft
// (Ajustes > General > Notificaciones).
func (m *Manager) SetNotifyLaunch(v bool) error {
	val := v
	m.mu.Lock()
	m.cfg.Launcher.NotifyLaunch = &val
	m.mu.Unlock()
	m.logf("NotifyLaunch -> %v", val)
	return m.Save()
}

// SetLauncherFullscreen persiste la pantalla completa del launcher
// (Ajustes > General > Sistema). La ventana la aplica el SystemService.
func (m *Manager) SetLauncherFullscreen(v bool) error {
	m.mu.Lock()
	m.cfg.Launcher.Fullscreen = v
	m.mu.Unlock()
	m.logf("Fullscreen -> %v", v)
	return m.Save()
}

func (m *Manager) SetMinMbps(mbps float64) error {
	m.mu.Lock()
	if mbps < 0 {
		mbps = 0
	}
	m.cfg.Launcher.MinMbps = mbps
	m.mu.Unlock()
	m.logf("MinMbps -> %.1f", mbps)
	return m.Save()
}

func (m *Manager) SetMaxRetries(n int) error {
	m.mu.Lock()
	if n < 0 {
		n = 0
	}
	if n > 20 {
		n = 20
	}
	m.cfg.Launcher.MaxRetries = n
	m.mu.Unlock()
	m.logf("MaxRetries -> %d", n)
	return m.Save()
}

func (m *Manager) SetStallTimeoutMs(ms int) error {
	m.mu.Lock()
	if ms < 1000 {
		ms = 1000
	}
	if ms > 600000 {
		ms = 600000
	}
	m.cfg.Launcher.StallTimeoutMs = ms
	m.mu.Unlock()
	m.logf("StallTimeout -> %dms", ms)
	return m.Save()
}

func (m *Manager) SetMaxStallRetries(n int) error {
	m.mu.Lock()
	if n < 0 {
		n = 0
	}
	if n > 10 {
		n = 10
	}
	m.cfg.Launcher.MaxStallRetries = n
	m.mu.Unlock()
	m.logf("MaxStallRetries -> %d", n)
	return m.Save()
}

func (m *Manager) SetVerifyBeforeLaunch(v bool) error {
	val := v
	m.mu.Lock()
	m.cfg.Launcher.VerifyBeforeLaunch = &val
	m.mu.Unlock()
	m.logf("VerifyBeforeLaunch -> %v", val)
	return m.Save()
}

func (m *Manager) SetIntegritySector(s string) error {
	if !validIntegritySector(s) {
		s = "todo"
	}
	m.mu.Lock()
	m.cfg.Launcher.IntegritySector = s
	m.mu.Unlock()
	m.logf("IntegritySector -> %s", s)
	return m.Save()
}

func (m *Manager) SetCheckForUpdatesOnStart(v bool) error {
	m.mu.Lock()
	m.cfg.Launcher.CheckForUpdatesOnStart = v
	m.mu.Unlock()
	m.logf("CheckForUpdatesOnStart -> %v", v)
	return m.Save()
}

func (m *Manager) SetLaunchAfterInstall(v bool) error {
	m.mu.Lock()
	m.cfg.Launcher.LaunchAfterInstall = v
	m.mu.Unlock()
	m.logf("LaunchAfterInstall -> %v", v)
	return m.Save()
}

// SetStartWithSystem persiste abrir al iniciar sesión.
func (m *Manager) SetStartWithSystem(v bool) error {
	m.mu.Lock()
	m.cfg.Launcher.StartWithSystem = v
	m.mu.Unlock()
	m.logf("StartWithSystem -> %v", v)
	return m.Save()
}

func (m *Manager) SetRichPresenceEnabled(v bool) error {
	val := v
	m.mu.Lock()
	m.cfg.Launcher.RichPresence = &val
	m.mu.Unlock()
	m.logf("RichPresence -> %v", val)
	return m.Save()
}

func (m *Manager) SetUIScale(percent int) error {
	m.mu.Lock()
	if percent < 50 {
		percent = 50
	}
	if percent > 200 {
		percent = 200
	}
	m.cfg.Personalization.UIScale = percent
	m.mu.Unlock()
	m.logf("UIScale -> %d%%", percent)
	return m.Save()
}
