package java

import (
	"os"
	"path/filepath"

	utils "StepLauncher/internal/System/Utils"
)

// MigrateLegacyRoot traslada las instalaciones descargadas antes de este
// cambio de <WorkDir>/java/<proveedor>/<id> a <WorkDir>/runtime/<proveedor>/<id>.
// Así no conviven dos carpetas con contenido Java y no se pierden las
// descargas que el usuario ya tenía. Es best-effort: si una instalación ya
// existe en el destino se conserva la nueva y se descarta el duplicado.
func MigrateLegacyRoot(oldRoot, newRoot string) error {
	info, err := os.Stat(oldRoot)
	if err != nil || !info.IsDir() {
		return nil
	}
	entries, err := os.ReadDir(oldRoot)
	if err != nil {
		return err
	}
	for _, entry := range entries {
		src := filepath.Join(oldRoot, entry.Name())
		dst := filepath.Join(newRoot, entry.Name())
		if _, err := os.Stat(dst); err == nil {
			// Ya existe en runtime: se borra el duplicado antiguo.
			_ = os.RemoveAll(src)
			continue
		}
		if err := utils.MoveDirectoryContents(src, dst, nil); err != nil {
			return err
		}
	}
	// La carpeta vieja ya está vacía (o solo con entradas que no se pudieron
	// mover). Si queda algo, se conserva para no destruir datos.
	if remaining, err := os.ReadDir(oldRoot); err == nil && len(remaining) == 0 {
		_ = os.Remove(oldRoot)
	}
	return nil
}
