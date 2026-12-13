package game

import (
	"os"
	"path/filepath"
	"testing"
)

// En Android los registros viven en <base>/<version>/; el listado debe devolver
// el nombre con la versión delante y la versión deducida de la subcarpeta.
func TestListVersionLogFilesIn(t *testing.T) {
	base := t.TempDir()
	dir := filepath.Join(base, "26.3")
	if err := os.MkdirAll(dir, 0755); err != nil {
		t.Fatalf("crear carpeta: %v", err)
	}
	content := "log de 26.3"
	if err := os.WriteFile(filepath.Join(dir, "StepLauncher-26.3.log"), []byte(content), 0644); err != nil {
		t.Fatalf("escribir registro: %v", err)
	}

	files := ListVersionLogFilesIn(base, "")
	if len(files) != 1 {
		t.Fatalf("esperaba 1 registro, hay %d", len(files))
	}
	f := files[0]
	if f.Name != "26.3/StepLauncher-26.3.log" {
		t.Fatalf("nombre = %q", f.Name)
	}
	if f.Version != "26.3" {
		t.Fatalf("versión = %q", f.Version)
	}
	if got := ReadVersionLogFileIn(base, f.Name); got != content {
		t.Fatalf("contenido leído = %q, quiero %q", got, content)
	}
	if got := ReadVersionLogFileIn(base, "StepLauncher-26.3.log"); got != "" {
		t.Fatalf("sin versión no debe encontrar el archivo, leyó %q", got)
	}
}
