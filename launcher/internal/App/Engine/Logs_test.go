package engine

import (
	"os"
	"path/filepath"
	"strings"
	"testing"

	"StepLauncher/internal/Game"
	"StepLauncher/internal/System/Logger"
)

// TestLauncherLogs comprueba que los registros del launcher se listan aparte
// de los del juego y que se pueden leer (el panel los usa en su pestaña).
func TestLauncherLogs(t *testing.T) {
	dir := t.TempDir()

	log, err := logger.New(dir, "StepLauncher", "StepLauncher", "2.6.0")
	if err != nil {
		t.Fatalf("no se pudo crear el logger: %v", err)
	}
	// El logger deja el fichero abierto: se cierra para que la carpeta
	// temporal se pueda borrar al terminar el test.
	defer func() { _ = log.Close() }()
	log.Info("linea de prueba")

	e := &Engine{log: log}

	files := e.ListLauncherLogs()
	if len(files) != 1 {
		t.Fatalf("se esperaba 1 registro del launcher y hay %d", len(files))
	}
	name := files[0].Name
	if !strings.HasPrefix(name, "StepLauncher-2.6.0-") || !strings.HasSuffix(name, ".log") {
		t.Fatalf("nombre de registro inesperado: %s", name)
	}

	content := e.ReadLauncherLog(name)
	if !strings.Contains(content, "linea de prueba") {
		t.Fatalf("el registro %s no trae la linea escrita: %q", name, content)
	}

	// El nombre del registro vivo es el del fichero de hoy.
	current := e.CurrentLauncherLog()
	if current != name {
		t.Fatalf("el registro vivo es %q y se esperaba %q", current, name)
	}

	// Leer un nombre con ruta no puede salir de la carpeta de registros.
	if leaked := e.ReadLauncherLog(filepath.Join("..", "..", "config.json")); leaked != "" {
		t.Fatalf("se leyo un fichero fuera de la carpeta de registros: %q", leaked)
	}
	if _, err := os.Stat(filepath.Join(dir, name)); err != nil {
		t.Fatalf("el registro no esta en disco: %v", err)
	}
}

// En Android el juego y el motor comparten carpeta de versión: cada pestaña
// debe quedarse solo con sus archivos.
func TestFiltersSeparateGameAndRuntimeLogs(t *testing.T) {
	files := []game.LogFile{
		{Name: "26.3/StepLauncher-26.3.log"},
		{Name: "26.3/MiInstancia-26.3.log"},
		{Name: "26.3/StepRuntime.running.log"},
		{Name: "26.3/StepRuntime.jvm.log"},
	}

	gameFiles := filterGameLogs(append([]game.LogFile(nil), files...))
	runtimeFiles := filterRuntimeLogs(append([]game.LogFile(nil), files...))

	if len(gameFiles) != 2 {
		t.Fatalf("se esperaban 2 registros de juego y hay %d: %+v", len(gameFiles), gameFiles)
	}
	for _, f := range gameFiles {
		if strings.HasPrefix(filepath.Base(f.Name), "StepRuntime") {
			t.Fatalf("el motor se coló en los registros de juego: %q", f.Name)
		}
	}
	if len(runtimeFiles) != 2 {
		t.Fatalf("se esperaban 2 registros del motor y hay %d: %+v", len(runtimeFiles), runtimeFiles)
	}
	for _, f := range runtimeFiles {
		if !strings.HasPrefix(filepath.Base(f.Name), "StepRuntime") {
			t.Fatalf("un registro de juego se coló en el motor: %q", f.Name)
		}
	}
}
