package game

import (
	"os"
	"path/filepath"
	"runtime"
	"sort"
	"strings"
	"time"

	gamelog "StepLauncher/internal/Game/Gamelog"
)

// LogFile describe un registro de juego en disco.
type LogFile struct {
	// Name es el nombre del fichero (sin carpeta).
	Name string `json:"name"`
	// Path es la ruta completa en disco.
	Path string `json:"path"`
	// Instance es la instancia a la que pertenece (vacío = juego global).
	Instance string `json:"instance,omitempty"`
	// Version es la versión de Minecraft de la partida.
	Version string `json:"version,omitempty"`
	// Size es el tamaño en bytes.
	Size int64 `json:"size"`
	// Modified es la fecha de modificación (epoch en segundos).
	Modified int64 `json:"modified"`
}

// LogDir es la carpeta donde se guardan los registros de las partidas
// globales (el launcher). Las instancias tienen la suya propia. En Android es
// la base de logs (<WorkDir>/logs) porque cada versión tiene su subcarpeta.
func (m *LaunchManager) LogDir() string {
	if runtime.GOOS == "android" {
		return m.config.LogDir
	}
	return filepath.Join(m.config.LogDir, "game")
}

// ListLogFiles devuelve los registros de juego guardados en disco, del más
// reciente al más viejo.
func (m *LaunchManager) ListLogFiles() []LogFile {
	return listLogFilesIn(m.LogDir(), "")
}

// ListLogFilesIn lista los registros de una carpeta concreta (la del
// launcher o la de una instancia).
func ListLogFilesIn(dir, instance string) []LogFile {
	return listLogFilesIn(dir, instance)
}

// ListVersionLogFilesIn lista los registros de una carpeta base que en Android
// se agrupan por versión en subcarpetas (<base>/<version>/). "name" es el
// nombre del fichero mostrado (con la versión delante para que el panel lo
// identifique) y "version" la versión de Minecraft deducida de la subcarpeta.
// En escritorio la carpeta no tiene subcarpetas de versión y devuelve nil.
func ListVersionLogFilesIn(base, instance string) []LogFile {
	entries, err := os.ReadDir(base)
	if err != nil {
		return nil
	}
	var out []LogFile
	for _, e := range entries {
		if !e.IsDir() {
			continue
		}
		version := e.Name()
		dir := filepath.Join(base, version)
		for _, f := range listLogFilesIn(dir, instance) {
			f.Name = version + "/" + f.Name
			f.Version = version
			out = append(out, f)
		}
	}
	return out
}

// ReadVersionLogFileIn lee la cola de un registro devuelto por
// ListVersionLogFilesIn: acepta "version/nombre.log" o solo "nombre.log".
func ReadVersionLogFileIn(base, name string) string {
	clean := filepath.Base(strings.TrimSpace(name))
	if clean == "" || clean == "." || clean == string(filepath.Separator) {
		return ""
	}
	dir := base
	if parts := strings.Split(strings.TrimSpace(name), "/"); len(parts) >= 2 {
		version := parts[len(parts)-2]
		if version != "" && version != "." && version != ".." {
			dir = filepath.Join(base, version)
		}
	}
	return readLogFileIn(dir, clean)
}

// ReadLogFileIn lee la cola de un registro de una carpeta concreta.
func ReadLogFileIn(dir, name string) string {
	return readLogFileIn(dir, name)
}

// listLogFilesIn lista los *.log de una carpeta (instancia opcional para
// saber de quién son).
func listLogFilesIn(dir, instance string) []LogFile {
	entries, err := os.ReadDir(dir)
	if err != nil {
		return nil
	}
	out := make([]LogFile, 0, len(entries))
	for _, e := range entries {
		if e.IsDir() || !strings.HasSuffix(strings.ToLower(e.Name()), ".log") {
			continue
		}
		info, err := e.Info()
		if err != nil {
			continue
		}
		out = append(out, LogFile{
			Name:     e.Name(),
			Path:     filepath.Join(dir, e.Name()),
			Instance: instance,
			Version:  versionFromLogName(e.Name()),
			Size:     info.Size(),
			Modified: info.ModTime().Unix(),
		})
	}
	return out
}

// versionFromLogName saca la versión del nombre de un registro del panel:
// "1.8.9/StepLauncher-1.8.9-2026-10-19.log" -> "1.8.9" (Android) o
// "StepLauncher-1.8.9-2026-10-19.log" -> "1.8.9" (escritorio).
func versionFromLogName(name string) string {
	name = strings.TrimSpace(name)
	if idx := strings.LastIndex(name, "/"); idx >= 0 {
		return name[:idx]
	}
	base := strings.TrimSuffix(name, filepath.Ext(name))
	parts := strings.Split(base, "-")
	// La fecha final son tres trozos (AAAA-MM-DD); la versión va justo antes.
	if len(parts) >= 5 {
		return parts[len(parts)-4]
	}
	return ""
}

// ReadLogFile lee la cola de un registro. Solo acepta ficheros que estén
// dentro de la carpeta de registros (nada de rutas fuera).
func (m *LaunchManager) ReadLogFile(name string) string {
	return readLogFileIn(m.LogDir(), name)
}

// readLogFileIn lee la cola de un fichero de la carpeta indicada.
func readLogFileIn(dir, name string) string {
	clean := filepath.Base(strings.TrimSpace(name))
	if clean == "" || clean == "." || clean == string(filepath.Separator) {
		return ""
	}
	path := filepath.Join(dir, clean)
	data, err := os.ReadFile(path)
	if err != nil {
		return ""
	}
	const maxBytes = 256 * 1024
	if len(data) > maxBytes {
		data = data[len(data)-maxBytes:]
	}
	// La salida del proceso del juego va en cp1252: se traduce para que no
	// salgan los caracteres de reemplazo.
	return gamelog.DecodeLogBytes(data)
}

// LiveLog devuelve las últimas líneas que se guardaron en memoria de una
// partida en marcha (vacío si esa partida ya terminó o no existe).
func (m *LaunchManager) LiveLog(id string) []string {
	m.mu.RLock()
	logger := m.loggers[id]
	m.mu.RUnlock()
	if logger == nil {
		return nil
	}
	return logger.GetMemoryBuffer()
}

// LiveLogPaths devuelve la ruta del registro en disco de cada partida en
// marcha (para poder abrirlo desde el panel).
func (m *LaunchManager) LiveLogPaths() map[string]string {
	m.mu.RLock()
	defer m.mu.RUnlock()
	out := make(map[string]string, len(m.games))
	for id, inst := range m.games {
		if inst == nil {
			continue
		}
		out[id] = inst.LogPath
	}
	return out
}

// ReadLiveLogFile lee la cola del registro en disco de una partida en marcha.
func (m *LaunchManager) ReadLiveLogFile(id string) string {
	m.mu.RLock()
	inst := m.games[id]
	m.mu.RUnlock()
	if inst == nil || inst.LogPath == "" {
		return ""
	}
	data, err := os.ReadFile(inst.LogPath)
	if err != nil {
		return ""
	}
	const maxBytes = 256 * 1024
	if len(data) > maxBytes {
		data = data[len(data)-maxBytes:]
	}
	return gamelog.DecodeLogBytes(data)
}

// SortLogFiles ordena los registros del más reciente al más viejo.
func SortLogFiles(files []LogFile) {
	sort.SliceStable(files, func(i, j int) bool {
		return files[i].Modified > files[j].Modified
	})
}

// LogFileTime devuelve la fecha de un registro como texto corto.
func LogFileTime(file LogFile) string {
	if file.Modified <= 0 {
		return ""
	}
	return time.Unix(file.Modified, 0).Format("2006-01-02 15:04")
}
