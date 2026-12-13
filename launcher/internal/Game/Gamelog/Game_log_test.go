package gamelog

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

// Los parámetros de un javaagent personalizado pueden traer secretos
// (password=, token=…): no deben quedar en los logs del launcher.
func TestRedactSensitiveAgentParams(t *testing.T) {
	line := "-javaagent:C:/agentes/mi.jar=password=secreto token=abc123 usuario=yo"
	redacted := redactSensitive(line)
	if strings.Contains(redacted, "secreto") || strings.Contains(redacted, "abc123") {
		t.Fatalf("secretos sin redactar: %q", redacted)
	}
	if !strings.Contains(redacted, "usuario=yo") {
		t.Fatalf("redacción excesiva: %q", redacted)
	}
	if !strings.Contains(redacted, "-javaagent:C:/agentes/mi.jar=") {
		t.Fatalf("la ruta del agente debe seguir visible: %q", redacted)
	}
}

// En Android el registro se agrupa por versión y el nombre no lleva fecha; en
// escritorio se mantiene un archivo por día.
func TestAndroidLayoutUsesVersionFolder(t *testing.T) {
	dir := t.TempDir()

	gl, err := NewGameLogManager(GameLogConfig{
		LogDir:        dir,
		LauncherName:  "StepLauncher",
		Version:       "26.3",
		AndroidLayout: true,
	})
	if err != nil {
		t.Fatalf("crear gestor: %v", err)
	}
	defer gl.Close()

	want := filepath.Join(dir, "26.3", "StepLauncher-26.3.log")
	if got := gl.GetLogPath(); got != want {
		t.Fatalf("ruta Android = %q, quiero %q", got, want)
	}
	if _, err := os.Stat(want); err != nil {
		t.Fatalf("el archivo no existe en %s: %v", want, err)
	}
}

func TestDesktopLayoutKeepsDailyFile(t *testing.T) {
	dir := t.TempDir()

	gl, err := NewGameLogManager(GameLogConfig{
		LogDir:       dir,
		LauncherName: "StepLauncher",
		Version:      "1.21.1",
	})
	if err != nil {
		t.Fatalf("crear gestor: %v", err)
	}
	defer gl.Close()

	got := gl.GetLogPath()
	if filepath.Dir(got) != dir {
		t.Fatalf("el registro de escritorio debe vivir en %q, está en %q", dir, filepath.Dir(got))
	}
	if !strings.HasPrefix(filepath.Base(got), "StepLauncher-1.21.1-") {
		t.Fatalf("nombre inesperado en escritorio: %q", filepath.Base(got))
	}
}
