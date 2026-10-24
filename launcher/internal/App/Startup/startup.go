// Paquete startup: iniciar el launcher con el sistema (autostart por SO).
// Windows usa la clave Run del registro (HKCU), Linux un .desktop en
// ~/.config/autostart y macOS un plist en ~/Library/LaunchAgents.
// Sin dependencias internas: hoja.
package startup

import (
	"errors"
	"os"
	"path/filepath"
	"strings"
)

// errNoExecutable es no poder resolver el ejecutable actual.
var errNoExecutable = errors.New("no se pudo resolver el ejecutable actual")

// Nombre visible del autostart (igual en los tres sistemas).
const EntryName = "StepLauncher"

// currentExe devuelve el ejecutable actual con enlaces resueltos
// (mejor esfuerzo: si falla, la ruta cruda).
func currentExe() string {
	exe, err := os.Executable()
	if err != nil || exe == "" {
		return ""
	}
	if resolved, err := filepath.EvalSymlinks(exe); err == nil && resolved != "" {
		return resolved
	}
	return exe
}

// sameExe compara dos rutas de ejecutable ignorando mayúsculas,
// comillas y enlaces simbólicos (mejor esfuerzo).
func sameExe(a, b string) bool {
	clean := func(s string) string {
		s = strings.TrimSpace(s)
		if strings.HasPrefix(s, `"`) {
			if end := strings.Index(s[1:], `"`); end >= 0 {
				s = s[1 : end+1]
			}
		}
		if i := strings.IndexAny(s, " \t"); i >= 0 {
			s = s[:i]
		}
		s = strings.Trim(s, `"`)
		if resolved, err := filepath.EvalSymlinks(s); err == nil && resolved != "" {
			s = resolved
		}
		return filepath.Clean(s)
	}
	ca, cb := clean(a), clean(b)
	if ca == "" || cb == "" {
		return false
	}
	return strings.EqualFold(ca, cb)
}

// IsEnabled dice si el autostart apunta a este ejecutable.
func IsEnabled() (bool, error) {
	return isEnabled()
}

// SetEnabled crea o quita la entrada de autostart.
func SetEnabled(on bool) error {
	return setEnabled(on)
}
