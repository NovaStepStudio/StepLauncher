package game

import (
	"os"
	"path/filepath"
	"testing"

	gamelog "StepLauncher/internal/Game/Gamelog"
)

// TestGameOutputStart comprueba que la lectura en vivo del registro de una
// partida empieza en la salida del juego (después de la marca "GAME OUTPUT
// FOLLOWS") y no en el bloque de arranque del launcher.
func TestGameOutputStart(t *testing.T) {
	dir := t.TempDir()
	path := filepath.Join(dir, "juego.log")

	const bloque = "======================================================================\n" +
		"  StepLauncher Game Log\n" +
		"  Started    : 2026-10-19 21:47:33\n" +
		"======================================================================\n" +
		"  Version        : 1.7.10\n" +
		"======================================================================\n" +
		"  GAME OUTPUT FOLLOWS\n" +
		"======================================================================\n" +
		"\n" +
		"[INFO - 21:47:34] - Menú Realms: auto ? activado.\n"

	if err := os.WriteFile(path, []byte(bloque), 0644); err != nil {
		t.Fatalf("no se pudo escribir el registro: %v", err)
	}

	start := gameOutputStart(path)
	data, err := os.ReadFile(path)
	if err != nil {
		t.Fatalf("no se pudo leer el registro: %v", err)
	}
	got := string(data[start:])
	want := "[INFO - 21:47:34] - Menú Realms: auto ? activado.\n"
	if got != want {
		t.Fatalf("la salida del juego empieza en %q y se esperaba %q", got, want)
	}

	// Sin la marca, se lee desde el principio.
	plain := filepath.Join(dir, "plano.log")
	if err := os.WriteFile(plain, []byte("hola\n"), 0644); err != nil {
		t.Fatalf("no se pudo escribir el registro: %v", err)
	}
	if got := gameOutputStart(plain); got != 0 {
		t.Fatalf("un registro sin marca deberia empezar en 0 y empieza en %d", got)
	}
}

// TestReadLiveLogChunk comprueba la lectura en vivo del registro de una
// partida: sale la salida del juego (no el bloque de arranque) y, en la
// segunda lectura, solo lo nuevo.
func TestReadLiveLogChunk(t *testing.T) {
	dir := t.TempDir()
	path := filepath.Join(dir, "juego.log")

	const arranque = "======================================================================\n" +
		"  StepLauncher Game Log\n" +
		"======================================================================\n" +
		"  GAME OUTPUT FOLLOWS\n" +
		"======================================================================\n" +
		"\n"
	if err := os.WriteFile(path, []byte(arranque+"primera linea\n"), 0644); err != nil {
		t.Fatalf("no se pudo escribir el registro: %v", err)
	}

	m := &LaunchManager{
		games:   map[string]*GameInstance{"game-1": {ID: "game-1", LogPath: path}},
		loggers: map[string]*gamelog.GameLogManager{},
	}

	chunk := m.ReadLiveLogChunk("game-1", 0)
	if chunk.Text != "primera linea\n" {
		t.Fatalf("la primera lectura devolvio %q", chunk.Text)
	}
	if chunk.Offset <= 0 || chunk.Total <= 0 {
		t.Fatalf("la primera lectura no devolvio las posiciones: %+v", chunk)
	}

	// El proceso sigue escribiendo: la segunda lectura solo trae lo nuevo.
	f, err := os.OpenFile(path, os.O_APPEND|os.O_WRONLY, 0644)
	if err != nil {
		t.Fatalf("no se pudo abrir el registro: %v", err)
	}
	if _, err := f.WriteString("segunda linea\n"); err != nil {
		t.Fatalf("no se pudo escribir en el registro: %v", err)
	}
	f.Close()

	chunk = m.ReadLiveLogChunk("game-1", chunk.Offset)
	if chunk.Text != "segunda linea\n" {
		t.Fatalf("la segunda lectura devolvio %q", chunk.Text)
	}

	// Una partida que no existe no devuelve nada.
	if chunk := m.ReadLiveLogChunk("game-999", 0); chunk.Text != "" {
		t.Fatalf("una partida inexistente devolvio %q", chunk.Text)
	}
}

// TestReadRange comprueba la lectura de un tramo del registro.
func TestReadRange(t *testing.T) {
	dir := t.TempDir()
	path := filepath.Join(dir, "tramo.log")
	if err := os.WriteFile(path, []byte("0123456789"), 0644); err != nil {
		t.Fatalf("no se pudo escribir el registro: %v", err)
	}
	data, err := readRange(path, 2, 6)
	if err != nil {
		t.Fatalf("no se pudo leer el tramo: %v", err)
	}
	if string(data) != "2345" {
		t.Fatalf("el tramo salio %q", string(data))
	}
}
