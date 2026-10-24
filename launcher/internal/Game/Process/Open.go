package process

import (
	"fmt"
	"os/exec"
	"runtime"
)

// OpenInExplorer abre una ruta (archivo o carpeta) en el explorador de
// archivos del sistema según la plataforma actual.
func OpenInExplorer(path string) error {
	if path == "" {
		return fmt.Errorf("ruta vacía")
	}
	var cmd *exec.Cmd
	switch runtime.GOOS {
	case "windows":
		cmd = exec.Command("explorer", path)
	case "darwin":
		cmd = exec.Command("open", path)
	default:
		cmd = exec.Command("xdg-open", path)
	}
	if err := cmd.Run(); err != nil {
		return fmt.Errorf("abrir ruta: %w", err)
	}
	return nil
}

// OpenFileDefault abre un archivo con la aplicación por defecto del sistema
// para su tipo (un .log, el bloc de notas, un editor de texto…). En Windows
// se usa "start" (no "explorer") porque explorer abre la carpeta y no el
// archivo; en macOS, "open"; en Linux, "xdg-open".
func OpenFileDefault(path string) error {
	if path == "" {
		return fmt.Errorf("ruta vacía")
	}
	var cmd *exec.Cmd
	switch runtime.GOOS {
	case "windows":
		// El "" inicial es el título de la ventana: sin él, un archivo con
		// espacios se interpretaría mal.
		cmd = exec.Command("cmd", "/c", "start", "", path)
	case "darwin":
		cmd = exec.Command("open", path)
	default:
		cmd = exec.Command("xdg-open", path)
	}
	if err := cmd.Run(); err != nil {
		return fmt.Errorf("abrir archivo: %w", err)
	}
	return nil
}
