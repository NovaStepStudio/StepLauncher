// Paquete config: gestión durable de launcher_config.json.
//
// El esquema (tipos, claves, defectos) vive congelado en Config/v1: este
// paquete solo aporta el Manager (carga, saneado, guardado) y los setters.
// Los tipos de aquí son aliases a v1 para que el guardado use siempre v1:
//
//	Config/v2 futura = copiar v1, ajustar, y añadir el paso v1→v2 en Manager.
package config

import (
	v1 "StepLauncher/internal/Config/v1"
)

// Aliases al esquema v1 (fuente única, sin duplicar structs).
type (
	MinecraftConfig  = v1.MinecraftConfig
	LauncherConfig   = v1.LauncherConfig
	BackgroundConfig = v1.BackgroundConfig
	MusicConfig      = v1.MusicConfig
	GameLogsConfig   = v1.GameLogsConfig
	Personalization  = v1.Personalization
	AppearanceConfig = v1.AppearanceConfig
	ExtraData        = v1.ExtraData
	Config           = v1.Config
)

// CurrentSchemaVersion es el esquema que escribe este binario.
const CurrentSchemaVersion = v1.Version

// knownTopKeys son los bloques que entiende este binario. Todo lo demás
// (bloques de versiones futuras) se conserva intacto al guardar.
var knownTopKeys = v1.KnownTopKeys

// Nombres de los archivos extra (espejo de v1).
const (
	FileAssets       = v1.FileAssets
	FileAccounts     = v1.FileAccounts
	FileHistory      = v1.FileHistory
	FileProfiles     = v1.FileProfiles
	FileCrashHistory = v1.FileCrashHistory
)

// Claves lógicas de extraData (espejo de v1).
const (
	ExtraKeyAssets       = v1.ExtraKeyAssets
	ExtraKeyAccounts     = v1.ExtraKeyAccounts
	ExtraKeyHistory      = v1.ExtraKeyHistory
	ExtraKeyProfiles     = v1.ExtraKeyProfiles
	ExtraKeyCrashHistory = v1.ExtraKeyCrashHistory
)

// Valores de la zona de desenfoque (espejo de v1).
const (
	BlurTargetBackground = v1.BlurTargetBackground
	BlurTargetModal      = v1.BlurTargetModal
	BlurTargetBoth       = v1.BlurTargetBoth
)

// Referencias de apariencia para el saneado (espejo de v1).
var (
	appearancePlainKeys     = v1.AppearancePlainKeys
	appearancePlainDefaults = v1.AppearancePlainDefaults
	menuSidebarKnown        = v1.MenuSidebarKnown
	menuDockKnown           = v1.MenuDockKnown
	// menuAllKnown es la unión de ambos catálogos: cualquier botón vale
	// en cualquier zona (Noticias puede vivir en el sidebar).
	menuAllKnown = v1.MenuAllKnown
	// Rejilla de posiciones (espejo de v1) para el saneado del frontend.
	uiSidebarPositions      = v1.UiSidebarPositions
	uiDockPositions         = v1.UiDockPositions
	uiWidgetPositions       = v1.UiWidgetPositions
	uiNotificationPositions = v1.UiNotificationPositions
	// Catálogos de la pantalla de carga (espejo de v1).
	introIds      = v1.IntroIds
	introFonts    = v1.IntroFonts
	introWeights  = v1.IntroWeights
	introSpacings = v1.IntroSpacings
	introScales   = v1.IntroScales
	loaderStyles  = v1.LoaderStyles
)

var menuAllKnownSet = func() map[string]bool {
	set := make(map[string]bool, len(menuAllKnown))
	for _, id := range menuAllKnown {
		set[id] = true
	}
	return set
}()
