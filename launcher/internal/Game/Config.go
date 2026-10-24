package game

type LaunchConfig struct {
	Version string
	// GameID es el identificador que el gestor de lanzamientos asigna a la
	// partida antes de arrancarla. Viaja en el log en vivo para que el panel
	// de registros sepa de qué proceso es cada línea (varias partidas a la
	// vez ya no se confunden).
	GameID          string
	Username        string
	InstanceID      string
	InstanceName    string
	UUID            string
	AccessToken     string
	XUID            string
	ClientID        string
	LauncherName    string
	LauncherVersion string
	LogDir          string
	LogFn           func(string, ...interface{}) `json:"-"`
	Advanced        *AdvancedConfig
	Profile         string
}

func (c LaunchConfig) Adv() AdvancedConfig {
	if c.Advanced != nil {
		return *c.Advanced
	}
	return DefaultAdvancedConfig()
}
