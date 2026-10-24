package instance

import (
	"StepLauncher/internal/Game/Process"
)

// openInExplorer abre una ruta en el explorador de archivos del sistema.
func openInExplorer(path string) error {
	return process.OpenInExplorer(path)
}
