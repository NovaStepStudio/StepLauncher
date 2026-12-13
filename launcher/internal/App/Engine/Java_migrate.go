package engine

import (
	"path/filepath"

	javadl "StepLauncher/internal/Game/Java"
	"StepLauncher/internal/System/Utils"
)

// migrateLegacyJavaDirs mueve los Java descargados por proveedor desde la
// antigua carpeta <WorkDir>/java a <WorkDir>/runtime (o a la carpeta privada
// en Android, ver Utils.JavaRuntimeRoot). Se llama antes de crear el gestor de
// Java para que tanto el listado como las rutas guardadas usen ya la ubicación
// nueva. Si algo falla se conserva la carpeta vieja.
func (e *Engine) migrateLegacyJavaDirs() {
	if e.config == nil {
		return
	}
	cfg := e.config.Get()
	oldRoot := filepath.Join(cfg.WorkDir, "java")
	newRoot := utils.JavaRuntimeRoot(cfg.WorkDir)
	if err := javadl.MigrateLegacyRoot(oldRoot, newRoot); err != nil && e.log != nil {
		e.log.Warn("No se pudieron migrar los Java antiguos a runtime/: %v", err)
	}
}
