package engine

import (
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"time"

	"StepLauncher/internal/Game"
	launcherUtils "StepLauncher/internal/Game/Process"

	"runtime"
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

// androidLogs agrupa los registros por versión de Minecraft en Android; en
// escritorio se mantiene la vista plana de siempre.
func androidLogs() bool {
	return runtime.GOOS == "android"
}

// ListGameLogs devuelve los registros de juego guardados en disco: los del
// launcher y los de cada instancia, del más reciente al más viejo.
func (e *Engine) ListGameLogs() []game.LogFile {
	var files []game.LogFile
	if androidLogs() {
		files = filterGameLogs(game.ListVersionLogFilesIn(e.launcher.LogDir(), ""))
	} else {
		files = e.launcher.ListLogFiles()
	}
	if e.instances != nil {
		for _, inst := range e.instances.List() {
			if inst == nil || inst.Name == "" {
				continue
			}
			dir := e.instances.LogDir(inst.Name)
			if dir == "" {
				continue
			}
			if androidLogs() {
				files = append(files, filterGameLogs(game.ListVersionLogFilesIn(dir, inst.Name))...)
			} else {
				files = append(files, game.ListLogFilesIn(dir, inst.Name)...)
			}
		}
	}
	game.SortLogFiles(files)
	return files
}

// filterGameLogs deja solo los registros del juego de una lista que, en
// Android, comparte carpeta con los del motor (StepRuntime*.log).
func filterGameLogs(files []game.LogFile) []game.LogFile {
	out := files[:0]
	for _, f := range files {
		if !strings.HasPrefix(filepath.Base(f.Name), "StepRuntime") {
			out = append(out, f)
		}
	}
	return out
}

// filterRuntimeLogs deja solo los registros del motor (StepRuntime.*.log) de
// una lista que, en Android, comparte carpeta con los del juego.
func filterRuntimeLogs(files []game.LogFile) []game.LogFile {
	out := files[:0]
	for _, f := range files {
		if strings.HasPrefix(filepath.Base(f.Name), "StepRuntime") {
			out = append(out, f)
		}
	}
	return out
}

// ReadGameLog lee un registro de juego guardado. "name" es el nombre del
// fichero y "instance" la instancia a la que pertenece (vacío = launcher).
// Solo se leen ficheros que estén dentro de las carpetas de registros.
func (e *Engine) ReadGameLog(name, instance string) string {
	dir := e.launcher.LogDir()
	if instance != "" && e.instances != nil {
		if instDir := e.instances.LogDir(instance); instDir != "" {
			dir = instDir
		}
	}
	if androidLogs() {
		return game.ReadVersionLogFileIn(dir, name)
	}
	return game.ReadLogFileIn(dir, filepath.Base(strings.TrimSpace(name)))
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

// ListStepRuntimeLogs devuelve los registros del motor StepRuntime. En
// Android viven en <WorkDir>/logs/<version>/ (junto al registro del juego) y se
// agrupan por versión; en escritorio siguen en <WorkDir>/logs/stepruntime/.
func (e *Engine) ListStepRuntimeLogs() []game.LogFile {
	dir := e.launcherLogDir()
	if dir == "" {
		return nil
	}
	var files []game.LogFile
	if androidLogs() {
		files = filterRuntimeLogs(game.ListVersionLogFilesIn(dir, ""))
	} else {
		files = game.ListLogFilesIn(filepath.Join(dir, "stepruntime"), "")
		// El nombre de estos registros lleva fecha y hora, no versión: se
		// limpia para que la lista no muestre un número de versión inventado.
		for i := range files {
			files[i].Version = ""
		}
	}
	game.SortLogFiles(files)
	return files
}

// ReadStepRuntimeLog lee un registro del motor.
func (e *Engine) ReadStepRuntimeLog(name string) string {
	dir := e.launcherLogDir()
	if dir == "" {
		return ""
	}
	if androidLogs() {
		return game.ReadVersionLogFileIn(dir, name)
	}
	return game.ReadLogFileIn(filepath.Join(dir, "stepruntime"), filepath.Base(strings.TrimSpace(name)))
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
	case "stepruntime":
		dir := e.launcherLogDir()
		if dir == "" {
			return errors.New("la carpeta de registros no está disponible")
		}
		if androidLogs() {
			if strings.TrimSpace(name) == "" {
				return errors.New("no hay ningún registro seleccionado")
			}
			return openVersionLogFileIn(dir, name)
		}
		clean := filepath.Base(strings.TrimSpace(name))
		if clean == "" {
			return errors.New("no hay ningún registro seleccionado")
		}
		return openLogFileIn(filepath.Join(dir, "stepruntime"), clean)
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
		dir := e.launcher.LogDir()
		if instance != "" && e.instances != nil {
			if instDir := e.instances.LogDir(instance); instDir != "" {
				dir = instDir
			}
		}
		if androidLogs() {
			if strings.TrimSpace(name) == "" {
				return errors.New("no hay ningún registro seleccionado")
			}
			return openVersionLogFileIn(dir, name)
		}
		clean := filepath.Base(strings.TrimSpace(name))
		if clean == "" {
			return errors.New("no hay ningún registro seleccionado")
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
		if androidLogs() {
			if parts := strings.Split(strings.TrimSpace(name), "/"); len(parts) >= 2 {
				dir = filepath.Join(dir, parts[len(parts)-2])
			}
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

// openVersionLogFileIn abre un registro de una subcarpeta de versión
// ("version/nombre.log") dentro de la carpeta base indicada.
func openVersionLogFileIn(base, name string) error {
	clean := filepath.Base(strings.TrimSpace(name))
	if clean == "" {
		return errors.New("no hay ningún registro seleccionado")
	}
	dir := base
	if parts := strings.Split(strings.TrimSpace(name), "/"); len(parts) >= 2 {
		version := parts[len(parts)-2]
		if version != "" && version != "." && version != ".." {
			dir = filepath.Join(base, version)
		}
	}
	return openLogFileIn(dir, clean)
}

// launcherLogDir es la carpeta de registros del launcher.
func (e *Engine) launcherLogDir() string {
	if e.log == nil {
		return ""
	}
	return e.log.LogDir()
}

// logDirs devuelve las carpetas donde viven los registros: la del launcher,
// la de las partidas globales y la de cada instancia.
func (e *Engine) logDirs() []string {
	seen := map[string]bool{}
	dirs := []string{}
	add := func(dir string) {
		dir = strings.TrimSpace(dir)
		if dir == "" || seen[dir] {
			return
		}
		seen[dir] = true
		dirs = append(dirs, dir)
	}
	add(e.launcherLogDir())
	// Los registros del motor viven aparte: en escritorio, en la subcarpeta
	// stepruntime; en Android, en <WorkDir>/logs/<version>/, que ya cubre
	// add(e.launcher.LogDir()) más abajo. ReadDir no entra solo en las
	// subcarpetas, así que se añaden explícitamente para que la retención de
	// Ajustes > Almacenamiento también las tenga en cuenta.
	if dir := e.launcherLogDir(); dir != "" && !androidLogs() {
		add(filepath.Join(dir, "stepruntime"))
	}
	if e.launcher != nil {
		base := e.launcher.LogDir()
		add(base)
		if androidLogs() {
			addVersionDirs(base, add)
		}
	}
	if e.instances != nil {
		for _, inst := range e.instances.List() {
			if inst == nil || inst.Name == "" {
				continue
			}
			base := e.instances.LogDir(inst.Name)
			add(base)
			if androidLogs() {
				addVersionDirs(base, add)
			}
		}
	}
	return dirs
}

// addVersionDirs añade las subcarpetas de versión (<base>/<version>/) que haya
// en disco, para que la retención las tenga en cuenta.
func addVersionDirs(base string, add func(string)) {
	if base == "" {
		return
	}
	entries, err := os.ReadDir(base)
	if err != nil {
		return
	}
	for _, e := range entries {
		if e.IsDir() {
			add(filepath.Join(base, e.Name()))
		}
	}
}

// PruneLogs aplica la retención configurada en Ajustes > Almacenamiento a
// todos los registros del launcher y de las partidas: borra los más viejos
// que "keepDays" y, si el conjunto supera "maxSizeMB", sigue borrando del
// más antiguo al más nuevo hasta bajar del tope. Los registros en uso
// (el del launcher que se escribe ahora y los de las partidas en marcha)
// nunca se tocan. Un límite en 0 significa "sin límite".
func (e *Engine) PruneLogs(keepDays, maxSizeMB int) LogCleanupResult {
	result := LogCleanupResult{}
	if keepDays <= 0 && maxSizeMB <= 0 {
		return result
	}

	type candidate struct {
		path      string
		size      int64
		mod       time.Time
		protected bool
	}

	protected := e.protectedPaths()
	candidates := []candidate{}
	for _, dir := range e.logDirs() {
		entries, err := os.ReadDir(dir)
		if err != nil {
			continue
		}
		for _, entry := range entries {
			if entry.IsDir() || !strings.HasSuffix(strings.ToLower(entry.Name()), ".log") {
				continue
			}
			info, err := entry.Info()
			if err != nil {
				continue
			}
			path := filepath.Join(dir, entry.Name())
			candidates = append(candidates, candidate{
				path:      path,
				size:      info.Size(),
				mod:       info.ModTime(),
				protected: protected[filepath.Clean(path)],
			})
		}
	}

	remove := func(file candidate) bool {
		if file.protected {
			result.Kept++
			return false
		}
		if err := os.Remove(file.path); err != nil {
			return false
		}
		result.Deleted++
		result.Bytes += file.size
		return true
	}

	// 1) Antigüedad: fuera los que superan los días configurados.
	remaining := make([]candidate, 0, len(candidates))
	cutoff := time.Now().AddDate(0, 0, -keepDays)
	for _, file := range candidates {
		if keepDays > 0 && !file.protected && file.mod.Before(cutoff) {
			remove(file)
			continue
		}
		remaining = append(remaining, file)
	}

	// 2) Tamaño total: del más viejo al más nuevo hasta bajar del tope.
	if maxSizeMB > 0 {
		var total int64
		for _, file := range remaining {
			total += file.size
		}
		limit := int64(maxSizeMB) * 1024 * 1024
		if total > limit {
			sort.SliceStable(remaining, func(i, j int) bool {
				return remaining[i].mod.Before(remaining[j].mod)
			})
			for _, file := range remaining {
				if total <= limit {
					break
				}
				if file.protected {
					continue
				}
				if remove(file) {
					total -= file.size
				}
			}
		}
	}

	if result.Deleted > 0 && e.log != nil {
		e.log.Info("Retención de registros: %d borrados (%d bytes), %d en uso conservados", result.Deleted, result.Bytes, result.Kept)
	}
	return result
}
