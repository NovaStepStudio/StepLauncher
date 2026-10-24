package game

import (
	"bytes"
	"os"
	"strings"

	gamelog "StepLauncher/internal/Game/Gamelog"
)

// LiveLogChunk es un trozo del registro que escribe el proceso del juego.
//
// El registro del juego lo escriben DOS manos: el launcher (sus líneas
// [LAUNCHER] y el bloque de arranque) y el proceso de Minecraft (su salida
// por stdout/stderr). El panel de registros lo lee tal cual: por eso el
// trozo llega ya en texto (con la salida de la JVM traducida de cp1252) y
// con la posición hasta la que se ha leido, para poder pedir solo lo nuevo.
type LiveLogChunk struct {
	// Text es el trozo leído (vacío si no había nada nuevo).
	Text string `json:"text"`
	// Offset es la posición del fichero hasta la que llega este trozo: la
	// siguiente lectura empieza aquí.
	Offset int64 `json:"offset"`
	// Total es el tamaño actual del registro en disco.
	Total int64 `json:"total"`
	// Reset vale true cuando el registro se ha reiniciado o rotado: el
	// frontend tiene que reemplazar lo que tenía, no pegarlo.
	Reset bool `json:"reset"`
}

// gameOutputMarker separa el bloque de arranque del launcher de la salida
// del proceso del juego.
const gameOutputMarker = "GAME OUTPUT FOLLOWS"

// maxLiveChunk es el máximo de bytes que se devuelven en un trozo.
const maxLiveChunk = 512 * 1024

// ReadLiveLogChunk devuelve lo que el proceso del juego ha escrito en su
// registro desde la posición "offset" (la salida del juego, no el bloque de
// arranque del launcher).
//
// Con offset 0 empieza por la salida del juego (justo después de la marca
// "GAME OUTPUT FOLLOWS"); con un offset ya avanzado devuelve solo lo nuevo.
// Si el registro se ha reiniciado (offset mayor que el fichero), se vuelve
// al principio y se marca Reset.
func (m *LaunchManager) ReadLiveLogChunk(id string, offset int64) LiveLogChunk {
	m.mu.RLock()
	inst := m.games[id]
	m.mu.RUnlock()
	if inst == nil || inst.LogPath == "" {
		return LiveLogChunk{}
	}

	info, err := os.Stat(inst.LogPath)
	if err != nil {
		return LiveLogChunk{}
	}
	size := info.Size()

	start := offset
	reset := false
	if start < 0 {
		start = 0
	}
	if start > size {
		// El registro se ha reiniciado o rotado: se relee desde el
		// principio y el frontend reemplaza lo que tenía.
		reset = true
		start = gameOutputStart(inst.LogPath)
	} else if start == 0 {
		start = gameOutputStart(inst.LogPath)
	}

	// Se lee de más (en Windows el tamaño en disco puede ir un poco por
	// detrás): lo que manda es lo que se lee de verdad.
	data, err := readRange(inst.LogPath, start, start+maxLiveChunk)
	if err != nil {
		return LiveLogChunk{Offset: start, Total: size, Reset: reset}
	}

	// Solo se devuelven líneas completas: si el trozo parte una línea a
	// medias, esa línea se queda para el siguiente trozo.
	idx := bytes.LastIndexByte(data, '\n')
	if idx < 0 {
		return LiveLogChunk{Offset: start, Total: size, Reset: reset}
	}
	data = data[:idx+1]

	return LiveLogChunk{
		Text:   gamelog.DecodeLogBytes(data),
		Offset: start + int64(idx+1),
		Total:  size,
		Reset:  reset,
	}
}

// gameOutputStart devuelve la posición del registro donde empieza la salida
// del juego (después del bloque de arranque del launcher y de la marca
// "GAME OUTPUT FOLLOWS"). Si no hay marca, devuelve 0.
func gameOutputStart(path string) int64 {
	f, err := os.Open(path)
	if err != nil {
		return 0
	}
	defer f.Close()

	// La marca está al principio del registro: no hace falta leerlo entero.
	const head = 256 * 1024
	buf := make([]byte, head)
	n, _ := f.Read(buf)
	buf = buf[:n]

	idx := bytes.LastIndex(buf, []byte(gameOutputMarker))
	if idx < 0 {
		return 0
	}
	pos := idx + len(gameOutputMarker)

	// Se saltan las líneas de borde ("=====") y las vacías que siguen a la
	// marca: la salida del juego empieza en la primera línea de verdad.
	for pos < len(buf) {
		lineStart := pos
		end := bytes.IndexByte(buf[pos:], '\n')
		if end < 0 {
			return int64(lineStart)
		}
		line := strings.TrimSpace(string(buf[pos : pos+end]))
		pos += end + 1
		if line == "" || isBorderLine(line) {
			continue
		}
		return int64(lineStart)
	}
	return int64(pos)
}

// isBorderLine indica si la línea es solo unaraya de bordes ("====" o "----").
func isBorderLine(line string) bool {
	if len(line) < 20 {
		return false
	}
	for _, c := range line {
		if c != '=' && c != '-' {
			return false
		}
	}
	return true
}

// readRange lee los bytes del fichero entre dos posiciones.
func readRange(path string, from, to int64) ([]byte, error) {
	f, err := os.Open(path)
	if err != nil {
		return nil, err
	}
	defer f.Close()

	size := to - from
	if size <= 0 {
		return nil, nil
	}
	buf := make([]byte, size)
	n, err := f.ReadAt(buf, from)
	if n <= 0 {
		if err != nil {
			return nil, err
		}
		return nil, nil
	}
	return buf[:n], nil
}
