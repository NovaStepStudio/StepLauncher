// Referencias del esquema v1 de launcher_config.json.
// Este archivo es el mapa para migrar: qué bloques y claves entiende v1,
// cuáles se eliminaron y cómo detectarlas en archivos viejos.
// Para una v2 futura: copiar este paquete a Config/v2, ajustar lo que cambie
// y añadir el paso v1→v2 en internal/Config (ensureSchema).
package v1

import "encoding/json"

// Version es el esquema que describe este paquete.
const Version = 1

// FileName es el archivo durable de la config del launcher.
const FileName = "launcher_config.json"

// Nombres de los archivos extra (los mismos de ExtraData).
const (
	FileAssets       = "launcher_assets.json"
	FileAccounts     = "launcher_accounts.json"
	FileHistory      = "launcher_history.json"
	FileProfiles     = "launcher_profiles.json"
	FileCrashHistory = "launcher_history_crashes.json"
)

// KnownTopKeys son los bloques top-level que entiende v1.
// Todo lo demás se preserva intacto al guardar (compatibilidad futura).
var KnownTopKeys = map[string]bool{
	"schemaVersion":   true,
	"appVersion":      true,
	"minecraftConfig": true,
	"launcher":        true,
	"personalization": true,
	"appearance":      true,
	"extraData":       true,
	"firstLaunch":     true,
}

// RemovedTopKeys son bloques top-level que v1 ya no lee ni escribe.
// Al cargar un archivo viejo se purgan y desaparecen al guardar.
// "idle" era config huérfana sin UI ni lógica que la usara (auto-cierre de
// modales y chequeo de config nunca implementados). "musicPanel" era la
// biblioteca musical (carpetas, carátulas, paginado), eliminada junto al
// sistema: solo queda la música de fondo en personalization.
var RemovedTopKeys = []string{"idle", "musicPanel"}

// KnownLauncherKeys son las claves del bloque "launcher" en v1.
// Sirve para auditar y para no reintroducir claves muertas.
// Nota: maxCores NO está aquí a propósito (ver RemovedLauncherKeys).
var KnownLauncherKeys = map[string]bool{
	"maxRamGB":               true,
	"maxMbps":                true,
	"minMbps":                true,
	"concurrentDownloads":    true,
	"hideLauncherOnLaunch":   true,
	"trayOnClose":            true,
	"maxRetries":             true,
	"stallTimeoutMs":         true,
	"maxStallRetries":        true,
	"skipVerify":             true,
	"verifyIntegrity":        true,
	"integritySector":        true,
	"checkForUpdatesOnStart": true,
	"launchAfterInstall":     true,
	"startWithSystem":        true,
	"verifyBeforeLaunch":     true,
	"richPresence":           true,
	"downloadJavaRuntime":    true,
	"newsEnabled":            true,
	"notifyInstall":          true,
	"notifyLaunch":           true,
}

// RemovedLauncherKeys son claves que v1 ya no lee ni escribe.
// Al cargar un archivo viejo se ignoran y desaparecen al guardar.
// Hoy solo vive maxCores: Minecraft no corre en varios núcleos y el
// ajuste (GOMAXPROCS) solo confundía en Ajustes > Juego > Rendimiento.
var RemovedLauncherKeys = []string{"maxCores"}

// HasRemovedLauncherKey revisa el bloque "launcher" del JSON crudo y dice
// si trae alguna clave eliminada (para migrar y avisar en el log).
// Devuelve la primera clave encontrada.
func HasRemovedLauncherKey(raw map[string]json.RawMessage) (string, bool) {
	launcherRaw, ok := raw["launcher"]
	if !ok || len(launcherRaw) == 0 {
		return "", false
	}
	var keys map[string]json.RawMessage
	if err := json.Unmarshal(launcherRaw, &keys); err != nil {
		return "", false
	}
	for _, k := range RemovedLauncherKeys {
		if _, exists := keys[k]; exists {
			return k, true
		}
	}
	return "", false
}
