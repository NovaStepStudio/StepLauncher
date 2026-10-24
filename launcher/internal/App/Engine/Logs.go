package engine

import (
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"strings"

	"StepLauncher/internal/Game"
	launcherUtils "StepLauncher/internal/Game/Process"
)

// LogCleanupResult dice qué se borró y qué se conservó al limpiar los
// registros.
type LogCleanupResult struct {
	// Deleted es el número de ficheros eliminados.
	Deleted int `json:"deleted"`
	// Bytes es el espacio liberado.
	Bytes int64 `json:"bytes"`
	// Kept es el número de registros que se conservaron (los que estaban
	// en uso: el del launcher en vivo y los de las partidas en marcha).
	Kept int `json:"kept"`
}

// ListGameLogs devuelve los registros de juego guardados en disco: los del
// launcher y los de cada instancia, del más reciente al más viejo.
func (e *Engine) ListGameLogs() []game.LogFile {
	files := e.launcher.ListLogFiles()
	if e.instances != nil {
		for _, inst := range e.instances.List() {
			if inst == nil || inst.Name == "" {
				continue
			}
			dir := e.instances.LogDir(inst.Name)
			if dir == "" {
				continue
			}
			files = append(files, game.ListLogFilesIn(dir, inst.Name)...)
		}
	}
	game.SortLogFiles(files)
	return files
}

// ReadGameLog lee un registro de juego guardado. "name" es el nombre del
// fichero y "instance" la instancia a la que pertenece (vacío = launcher).
// Solo se leen ficheros que estén dentro de las carpetas de registros.
func (e *Engine) ReadGameLog(name, instance string) string {
	clean := filepath.Base(strings.TrimSpace(name))
	if clean == "" {
		return ""
	}
	dir := e.launcher.LogDir()
	if instance != "" && e.instances != nil {
		if instDir := e.instances.LogDir(instance); instDir != "" {
			dir = instDir
		}
	}
	return game.ReadLogFileIn(dir, clean)
}

// GetLiveGameLog devuelve el log en vivo de una partida en marcha (las
// últimas líneas que hay en memoria). Vacío si la partida ya terminó.
func (e *Engine) GetLiveGameLog(id string) []string {
	return e.launcher.LiveLog(id)
}

// ReadLiveGameLogChunk devuelve lo que el proceso del juego ha escrito en su
// registro desde la posición "offset" (la salida del juego, no el bloque de
// arranque del launcher). Con offset 0 empieza por la salida del juego.
func (e *Engine) ReadLiveGameLogChunk(id string, offset int64) game.LiveLogChunk {
	if e.launcher == nil {
		return game.LiveLogChunk{}
	}
	return e.launcher.ReadLiveLogChunk(id, offset)
}

// LiveGameLogPaths devuelve la ruta del registro en disco de cada partida en
// marcha (id -> ruta).
func (e *Engine) LiveGameLogPaths() map[string]string {
	return e.launcher.LiveLogPaths()
}

// ListLauncherLogs devuelve los registros propios del launcher (los .log de
// su carpeta de registros, uno por día), del más reciente al más viejo.
// Van aparte de los del juego: son el registro del launcher, no de Minecraft.
func (e *Engine) ListLauncherLogs() []game.LogFile {
	dir := e.launcherLogDir()
	if dir == "" {
		return nil
	}
	files := game.ListLogFilesIn(dir, "")
	game.SortLogFiles(files)
	return files
}

// ReadLauncherLog lee un registro del launcher. Solo se leen ficheros que
// estén dentro de la carpeta de registros del launcher.
func (e *Engine) ReadLauncherLog(name string) string {
	dir := e.launcherLogDir()
	if dir == "" {
		return ""
	}
	return game.ReadLogFileIn(dir, filepath.Base(strings.TrimSpace(name)))
}

// CurrentLauncherLog devuelve el nombre del registro que se está escribiendo
// ahora mismo (el de hoy), o vacío si no hay ninguno.
func (e *Engine) CurrentLauncherLog() string {
	if e.log == nil {
		return ""
	}
	return filepath.Base(e.log.GetLogPath())
}

// OpenLogFile abre un registro con la aplicación por defecto del sistema.
// "kind" dice de qué registro se trata: "launcher" (el del launcher),
// "game" (el de una partida guardada) o "live" (el de una partida en
// marcha). Solo se abren ficheros que estén dentro de las carpetas de
// registros.
func (e *Engine) OpenLogFile(kind, name, instance string) error {
	switch strings.ToLower(strings.TrimSpace(kind)) {
	case "live":
		return e.openLiveGameLog(name)
	case "launcher":
		clean := filepath.Base(strings.TrimSpace(name))
		if clean == "" {
			return errors.New("no hay ningún registro seleccionado")
		}
		dir := e.launcherLogDir()
		if dir == "" {
			return errors.New("la carpeta de registros no está disponible")
		}
		return openLogFileIn(dir, clean)
	case "game":
		clean := filepath.Base(strings.TrimSpace(name))
		if clean == "" {
			return errors.New("no hay ningún registro seleccionado")
		}
		dir := e.launcher.LogDir()
		if instance != "" && e.instances != nil {
			if instDir := e.instances.LogDir(instance); instDir != "" {
				dir = instDir
			}
		}
		return openLogFileIn(dir, clean)
	default:
		return errors.New("tipo de registro desconocido")
	}
}

// openLiveGameLog abre el registro en disco de una partida en marcha.
func (e *Engine) openLiveGameLog(id string) error {
	if e.launcher == nil {
		return errors.New("no hay partidas en marcha")
	}
	paths := e.launcher.LiveLogPaths()
	path := strings.TrimSpace(paths[strings.TrimSpace(id)])
	if path == "" {
		return errors.New("esa partida ya no está en marcha")
	}
	return launcherUtils.OpenFileDefault(path)
}

// OpenLogFolder abre la carpeta que contiene el registro que se está viendo
// (el del launcher, el de una partida guardada o el de una en marcha) en el
// explorador de archivos del sistema. Si no hay ninguno seleccionado, abre la
// carpeta de registros correspondiente.
func (e *Engine) OpenLogFolder(kind, name, instance string) error {
	switch strings.ToLower(strings.TrimSpace(kind)) {
	case "live":
		if e.launcher == nil {
			return errors.New("no hay partidas en marcha")
		}
		paths := e.launcher.LiveLogPaths()
		path := strings.TrimSpace(paths[strings.TrimSpace(name)])
		if path == "" {
			return errors.New("esa partida ya no está en marcha")
		}
		return launcherUtils.OpenInExplorer(filepath.Dir(path))
	case "launcher":
		dir := e.launcherLogDir()
		if dir == "" {
			return errors.New("la carpeta de registros no está disponible")
		}
		return launcherUtils.OpenInExplorer(dir)
	case "game":
		dir := e.launcher.LogDir()
		if instance != "" && e.instances != nil {
			if instDir := e.instances.LogDir(instance); instDir != "" {
				dir = instDir
			}
		}
		if dir == "" {
			return errors.New("la carpeta de registros no está disponible")
		}
		return launcherUtils.OpenInExplorer(dir)
	default:
		return errors.New("tipo de registro desconocido")
	}
}

func openLogFileIn(dir, name string) error {
	path := filepath.Join(dir, name)
	info, err := os.Stat(path)
	if err != nil || info.IsDir() {
		return fmt.Errorf("el registro no existe: %s", name)
	}
	return launcherUtils.OpenFileDefault(path)
}

// launcherLogDir es la carpeta de registros del launcher.
func (e *Engine) launcherLogDir() string {
	if e.log == nil {
		return ""
	}
	return e.log.LogDir()
}
