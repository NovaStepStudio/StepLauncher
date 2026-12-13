// Paquete temp: los archivos temporales del launcher (la caché, los
// registros, las descargas a medias, las herramientas de desofuscación…).
// Es la fuente de verdad de lo que el usuario puede limpiar desde
// Ajustes > General > Archivos temporales.
//
// Cada zona es un conjunto de carpetas con la misma regla de limpieza. Las
// zonas que guardan registros respetan una lista de rutas protegidas: el
// registro del launcher que se está escribiendo ahora mismo y los de las
// partidas en marcha nunca se borran.
package temp

import (
	"os"
	"path/filepath"
	"runtime"
	"sort"
	"strings"
	"sync"
)

// Category es una zona de archivos temporales que el usuario puede limpiar.
type Category struct {
	// Key identifica la zona (la usa el frontend para pedir su limpieza).
	Key string `json:"key"`
	// Label es el nombre visible de la zona.
	Label string `json:"label"`
	// Hint explica qué contiene la zona.
	Hint string `json:"hint"`
	// Path es la carpeta donde vive (la primera si hay varias).
	Path string `json:"path"`
	// Entries es el número de ficheros que hay ahora mismo.
	Entries int `json:"entries"`
	// Bytes es el tamaño total en disco.
	Bytes int64 `json:"bytes"`
}

// Info es la foto de los archivos temporales del launcher.
type Info struct {
	// Root es la carpeta de trabajo del launcher.
	Root string `json:"root"`
	// Categories son las zonas que se pueden limpiar.
	Categories []Category `json:"categories"`
	// TotalEntries es el número de ficheros en todas las zonas.
	TotalEntries int `json:"totalEntries"`
	// TotalBytes es el tamaño total de todo lo temporal.
	TotalBytes int64 `json:"totalBytes"`
}

// Result dice qué se borró y qué se conservó en una limpieza.
type Result struct {
	// Deleted es el número de ficheros eliminados.
	Deleted int `json:"deleted"`
	// Bytes es el espacio liberado.
	Bytes int64 `json:"bytes"`
	// Kept es el número de ficheros que no se tocaron (los que estaban en uso).
	Kept int `json:"kept"`
}

// Config son las rutas que el gestor necesita conocer.
type Config struct {
	// WorkDir es la carpeta de trabajo del launcher.
	WorkDir string
	// CacheDir es la carpeta de caché.
	CacheDir string
	// LogDir es la carpeta de registros (el launcher y las partidas).
	LogDir string
	// GameDir es la carpeta del juego (donde Minecraft guarda sus archivos).
	GameDir string
}

// zone es una zona de limpieza: un conjunto de carpetas con la misma regla.
type zone struct {
	key   string
	label string
	hint  string
	// dirs devuelve las carpetas de la zona en este momento (la caché puede
	// ganar carpetas nuevas, así que se calculan cada vez).
	dirs func(cfg Config, instanceDirs []string) []string
	// ext, si no está vacío, solo borra ficheros con esa extensión.
	ext string
	// recurse baja a las subcarpetas.
	recurse bool
}

// Manager sabe dónde están los archivos temporales y los limpia.
type Manager struct {
	mu  sync.RWMutex
	cfg Config
	// instanceLogDirs son las carpetas de registros de cada instancia.
	instanceLogDirs []string
}

// NewManager crea el gestor con las rutas del launcher.
func NewManager(cfg Config) *Manager {
	return &Manager{cfg: cfg}
}

// AddInstanceLogDir añade la carpeta de registros de una instancia.
func (m *Manager) AddInstanceLogDir(dir string) {
	if dir == "" {
		return
	}
	m.mu.Lock()
	m.instanceLogDirs = append(m.instanceLogDirs, dir)
	m.mu.Unlock()
}

// snapshot devuelve las rutas fijas y las carpetas de registros de las
// instancias (una copia: así las zonas no necesitan el lock).
func (m *Manager) snapshot() (Config, []string) {
	m.mu.RLock()
	defer m.mu.RUnlock()
	dirs := make([]string, len(m.instanceLogDirs))
	copy(dirs, m.instanceLogDirs)
	return m.cfg, dirs
}

// cacheChildren son las carpetas de la caché que se limpian con la zona
// general: todo menos las herramientas y el authlib-injector, que tienen
// su propia zona (se pueden limpiar sin tocar el resto de la caché).
func cacheChildren(cacheDir string) []string {
	entries, err := os.ReadDir(cacheDir)
	if err != nil {
		return nil
	}
	out := make([]string, 0, len(entries))
	for _, e := range entries {
		if !e.IsDir() {
			continue
		}
		name := strings.ToLower(e.Name())
		if name == "tools" || name == "authlib" {
			continue
		}
		out = append(out, filepath.Join(cacheDir, e.Name()))
	}
	sort.Strings(out)
	return out
}

// versionSubdirs devuelve las subcarpetas de versión de una base de logs
// Android (<base>/<version>/). Así la zona de registros de las partidas no
// incluye los .log sueltos del launcher que viven en la propia base.
func versionSubdirs(base string) []string {
	entries, err := os.ReadDir(base)
	if err != nil {
		return nil
	}
	out := make([]string, 0, len(entries))
	for _, e := range entries {
		if e.IsDir() {
			out = append(out, filepath.Join(base, e.Name()))
		}
	}
	sort.Strings(out)
	return out
}

// zones son las zonas de limpieza, en el orden en que se enseñan.
func zones() []zone {
	return []zone{
		{
			key:   "cache",
			label: "Caché de descargas",
			hint:  "Manifiestos, metadatos de versiones, Java, modloaders y archivos de Mojang.",
			dirs: func(cfg Config, _ []string) []string {
				return cacheChildren(cfg.CacheDir)
			},
			recurse: true,
		},
		{
			key:   "tools",
			label: "Herramientas de desofuscación",
			hint:  "Motores Java y mappings de la desofuscación del cliente.",
			dirs: func(cfg Config, _ []string) []string {
				return []string{filepath.Join(cfg.CacheDir, "tools")}
			},
			recurse: true,
		},
		{
			key:   "authlib",
			label: "authlib-injector",
			hint:  "El jar que se inyecta en el juego para las cuentas con sesión.",
			dirs: func(cfg Config, _ []string) []string {
				return []string{filepath.Join(cfg.CacheDir, "authlib")}
			},
			recurse: true,
		},
		{
			key:   "logsLauncher",
			label: "Registros del launcher",
			hint:  "Un registro por día. El de hoy se conserva mientras el launcher está abierto.",
			dirs: func(cfg Config, _ []string) []string {
				return []string{cfg.LogDir}
			},
			ext: ".log",
		},
		{
			key:   "logsGame",
			label: "Registros de las partidas",
			hint:  "Un registro por partida (global y de cada instancia). Los de las partidas en marcha se conservan.",
			dirs: func(cfg Config, instanceDirs []string) []string {
				// En Android la base de logs agrupa por versión en
				// <WorkDir>/logs/<version>/: solo se limpian esas subcarpetas
				// (el registro propio del launcher queda en "Registros del
				// launcher"). En escritorio los registros globales viven en
				// <LogDir>/game.
				if runtime.GOOS == "android" {
					out := versionSubdirs(cfg.LogDir)
					for _, dir := range instanceDirs {
						out = append(out, versionSubdirs(dir)...)
					}
					return out
				}
				out := []string{filepath.Join(cfg.LogDir, "game")}
				out = append(out, instanceDirs...)
				return out
			},
			ext: ".log",
		},
		{
			key:   "logsStepRuntime",
			label: "Registros de StepRuntime",
			hint:  "Un registro por ejecución del motor: dispositivo, Java, classpath y resultado del arranque.",
			dirs: func(cfg Config, _ []string) []string {
				// En Android los registros del motor viven en
				// <LogDir>/logs/<version>/ (los cubre "logsGame"); en
				// escritorio siguen en <LogDir>/stepruntime.
				if runtime.GOOS == "android" {
					return nil
				}
				return []string{filepath.Join(cfg.LogDir, "stepruntime")}
			},
			ext: ".log",
		},
		{
			key:   "crashReports",
			label: "Informes de errores",
			hint:  "Los crash-reports que Minecraft escribe cuando el juego se cae.",
			dirs: func(cfg Config, _ []string) []string {
				return []string{filepath.Join(cfg.GameDir, "crash-reports")}
			},
			recurse: true,
		},
		{
			key:   "minecraftLogs",
			label: "Registros de Minecraft",
			hint:  "Los logs que escribe el propio juego (latest.log y los comprimidos).",
			dirs: func(cfg Config, _ []string) []string {
				return []string{filepath.Join(cfg.GameDir, "logs")}
			},
			recurse: true,
		},
		{
			key:   "downloads",
			label: "Descargas a medias",
			hint:  "Archivos de descargas que se quedaron sin terminar.",
			dirs: func(cfg Config, _ []string) []string {
				return []string{filepath.Join(cfg.GameDir, "downloads")}
			},
			recurse: true,
		},
	}
}

// zoneByKey busca una zona por su clave.
func zoneByKey(key string) (zone, bool) {
	for _, z := range zones() {
		if z.key == key {
			return z, true
		}
	}
	return zone{}, false
}

// Info devuelve la foto de los archivos temporales (tamaño y número de
// ficheros de cada zona).
func (m *Manager) Info() Info {
	cfg, instanceDirs := m.snapshot()

	info := Info{Root: cfg.WorkDir}
	for _, z := range zones() {
		dirs := z.dirs(cfg, instanceDirs)
		cat := Category{
			Key:   z.key,
			Label: z.label,
			Hint:  z.hint,
		}
		if len(dirs) > 0 {
			cat.Path = dirs[0]
		}
		for _, dir := range dirs {
			count, size := measure(dir, z.ext, z.recurse)
			cat.Entries += count
			cat.Bytes += size
		}
		info.Categories = append(info.Categories, cat)
		info.TotalEntries += cat.Entries
		info.TotalBytes += cat.Bytes
	}
	return info
}

// Clean limpia una zona concreta. Las rutas de "protect" no se borran (el
// registro del launcher en vivo y los de las partidas en marcha).
func (m *Manager) Clean(key string, protect map[string]bool) (Result, error) {
	z, ok := zoneByKey(key)
	if !ok {
		return Result{}, os.ErrNotExist
	}
	cfg, instanceDirs := m.snapshot()
	return cleanZone(z, cfg, instanceDirs, protect), nil
}

// CleanAll limpia todas las zonas menos las protegidas.
func (m *Manager) CleanAll(protect map[string]bool) (Result, error) {
	cfg, instanceDirs := m.snapshot()
	total := Result{}
	for _, z := range zones() {
		res := cleanZone(z, cfg, instanceDirs, protect)
		total.Deleted += res.Deleted
		total.Bytes += res.Bytes
		total.Kept += res.Kept
	}
	return total, nil
}

// cleanZone borra los ficheros de una zona.
func cleanZone(z zone, cfg Config, instanceDirs []string, protect map[string]bool) Result {
	res := Result{}
	for _, dir := range z.dirs(cfg, instanceDirs) {
		cleanDir(dir, z, protect, &res)
	}
	return res
}

// cleanDir borra los ficheros de una carpeta (y sus subcarpetas si toca).
func cleanDir(dir string, z zone, protect map[string]bool, res *Result) {
	entries, err := os.ReadDir(dir)
	if err != nil {
		return
	}
	for _, e := range entries {
		full := filepath.Join(dir, e.Name())
		if e.IsDir() {
			if z.recurse {
				cleanDir(full, z, protect, res)
				// Las carpetas que quedan vacías se van: la zona limpia
				// se lee como si nunca hubiera tenido nada dentro.
				if isEmptyDir(full) {
					_ = os.Remove(full)
				}
			}
			continue
		}
		if z.ext != "" && !strings.EqualFold(filepath.Ext(e.Name()), z.ext) {
			continue
		}
		if protect != nil && protect[filepath.Clean(full)] {
			res.Kept++
			continue
		}
		info, statErr := e.Info()
		size := int64(0)
		if statErr == nil {
			size = info.Size()
		}
		if err := os.Remove(full); err != nil {
			continue
		}
		res.Deleted++
		res.Bytes += size
	}
}

// measure cuenta los ficheros de una carpeta y suma su tamaño.
func measure(dir, ext string, recurse bool) (int, int64) {
	count := 0
	var size int64
	entries, err := os.ReadDir(dir)
	if err != nil {
		return 0, 0
	}
	for _, e := range entries {
		full := filepath.Join(dir, e.Name())
		if e.IsDir() {
			if recurse {
				c, s := measure(full, ext, recurse)
				count += c
				size += s
			}
			continue
		}
		if ext != "" && !strings.EqualFold(filepath.Ext(e.Name()), ext) {
			continue
		}
		info, statErr := e.Info()
		if statErr != nil {
			continue
		}
		count++
		size += info.Size()
	}
	return count, size
}

// isEmptyDir dice si una carpeta está vacía (o no existe).
func isEmptyDir(dir string) bool {
	entries, err := os.ReadDir(dir)
	if err != nil {
		return false
	}
	return len(entries) == 0
}
