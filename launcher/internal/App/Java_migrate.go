package app

import (
	"path/filepath"
	"strings"
)

// rewriteLegacyJavaPath convierte una ruta guardada de <WorkDir>/java/... a
// <WorkDir>/runtime/... tras mover las instalaciones de los proveedores.
// Fuera de esa carpeta devuelve el valor intacto.
func rewriteLegacyJavaPath(value, workDir string) string {
	clean := strings.TrimSpace(value)
	if clean == "" || workDir == "" {
		return clean
	}
	oldRoot := filepath.Join(workDir, "java")
	rel, err := filepath.Rel(oldRoot, filepath.Clean(clean))
	if err != nil || rel == "." || rel == ".." || strings.HasPrefix(rel, ".."+string(filepath.Separator)) {
		return clean
	}
	return filepath.Join(workDir, "runtime", rel)
}
