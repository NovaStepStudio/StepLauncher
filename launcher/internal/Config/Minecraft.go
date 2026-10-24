package config

func (m *Manager) UpdateMinecraft(mc MinecraftConfig) error {
	m.mu.Lock()
	cur := m.cfg.MinecraftConfig
	mc.ProxyEnabled = cur.ProxyEnabled
	mc.ProxyHost = cur.ProxyHost
	mc.ProxyPort = cur.ProxyPort
	mc.ProxyUser = cur.ProxyUser
	mc.ProxyPass = cur.ProxyPass
	mc.AuthVerify = cur.AuthVerify
	m.cfg.MinecraftConfig = mc
	m.sanitize()
	m.mu.Unlock()
	m.logf("Configuracion Minecraft actualizada: javaMode=%s javaCustom=%s window=%dx%d fullscreen=%v offline=%v compat=%v customAgent=%v path=%s customClient=%v deobfuscate=%v",
		mc.JavaMode, mc.JavaCustomPath, mc.WindowWidth, mc.WindowHeight, mc.Fullscreen, mc.OfflineMode, mc.CompatMode,
		mc.CustomAgentEnabled, mc.CustomAgentPath, mc.CustomClientEnabled, mc.DeobfuscateClient)
	return m.Save()
}

func (m *Manager) SetAuthVerify(verify bool) error {
	m.mu.Lock()
	m.cfg.MinecraftConfig.AuthVerify = verify
	m.mu.Unlock()
	m.logf("AuthVerify -> %v", verify)
	return m.Save()
}

func (m *Manager) SetProxy(enabled bool, host string, port int, user, pass string) error {
	// Normalizar aquí también (no solo en sanitize): activar el proxy sin
	// host/puerto válidos dejaba un "proxy fantasma" que rompía toda la red.
	enabled, host, port, user, pass = normalizeProxy(enabled, host, port, user, pass)
	m.mu.Lock()
	m.cfg.MinecraftConfig.ProxyEnabled = enabled
	m.cfg.MinecraftConfig.ProxyHost = host
	m.cfg.MinecraftConfig.ProxyPort = port
	m.cfg.MinecraftConfig.ProxyUser = user
	m.cfg.MinecraftConfig.ProxyPass = pass
	m.mu.Unlock()
	m.logf("Proxy -> enabled=%v host=%s:%d user=%s", enabled, host, port, user)
	return m.Save()
}
