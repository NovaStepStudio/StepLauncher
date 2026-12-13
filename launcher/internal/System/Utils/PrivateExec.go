package utils

import (
	"bytes"
	"log"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"sync"
)

// La raíz privada no cambia durante la vida del proceso, así que se resuelve
// una sola vez: evita crear y borrar el archivo de prueba en cada lanzamiento
// y que el registro se llene de la misma línea.
var (
	privateExecOnce sync.Once
	privateExecDir  string
)

// PrivateExecRoot devuelve SIEMPRE un directorio privado y ejecutable en
// Android. El almacenamiento compartido (/storage/...) se monta sin exec, así
// que se descarta aunque sea escribible.
//
// El nombre del paquete se lee de /proc/self/cmdline: desde la librería
// c-shared de Wails ese valor es el processName de la app, no una ruta fija.
// Con eso se construyen /data/user/0/<pkg>/cache y /data/data/<pkg>/cache,
// que son privados y ejecutables. No se toca el WorkDir que elige el usuario.
func PrivateExecRoot() string {
	privateExecOnce.Do(func() {
		privateExecDir = resolvePrivateExecRoot()
	})
	return privateExecDir
}

func resolvePrivateExecRoot() string {
	var candidates []string

	if runtime.GOOS == "android" {
		// Primero las carpetas privadas derivadas del paquete real. files/ va
		// antes que cache/: algunos dispositivos montan cache sin exec.
		if pkg := androidPackageName(); pkg != "" {
			candidates = append(candidates,
				filepath.Join("/data/user/0", pkg, "files"),
				filepath.Join("/data/data", pkg, "files"),
				filepath.Join("/data/user/0", pkg, "cache"),
				filepath.Join("/data/data", pkg, "cache"),
			)
		}
		if home, err := os.UserHomeDir(); err == nil && home != "" {
			candidates = append(candidates, filepath.Join(home, "files"))
		}
		candidates = append(candidates, os.Getenv("TMPDIR"), os.TempDir())
		// Último recurso: /data/local/tmp suele ser ejecutable para la app.
		candidates = append(candidates, "/data/local/tmp")
	} else {
		candidates = append(candidates, os.Getenv("TMPDIR"), os.TempDir())
	}
	if home, err := os.UserHomeDir(); err == nil && home != "" {
		candidates = append(candidates, filepath.Join(home, "cache"))
	}

	for _, candidate := range candidates {
		dir := filepath.Clean(candidate)
		if dir == "" || dir == "." || !filepath.IsAbs(dir) {
			continue
		}
		if runtime.GOOS == "android" && strings.HasPrefix(dir, "/storage/") {
			continue
		}
		if err := os.MkdirAll(dir, 0700); err != nil {
			continue
		}
		probe := filepath.Join(dir, ".steplauncher-exec-test")
		file, err := os.Create(probe)
		if err != nil {
			continue
		}
		file.Close()
		_ = os.Remove(probe)
		log.Printf("[StepRuntime] raíz privada ejecutable seleccionada: %s", dir)
		return dir
	}
	log.Printf("[StepRuntime] ERROR: ninguna raíz privada ejecutable. Candidatos: %v", candidates)
	return ""
}

// JavaRuntimeRoot devuelve la carpeta donde viven los Java ejecutables.
//
// En Android es SIEMPRE la carpeta privada de la app, nunca el WorkDir: el
// almacenamiento compartido (/sdcard, microSD, /storage) está montado sin
// exec y el enlazador de Android no puede cargar libjli.so ni libjava.so
// desde ahí. PojavLauncher hace exactamente lo mismo: instala sus runtimes en
// getFilesDir() en vez de en el almacenamiento visible.
//
// Como la raíz privada no depende del WorkDir, cambiar la carpeta del
// launcher ya no rompe Java ni obliga a copiar el JRE cada vez.
func JavaRuntimeRoot(workDir string) string {
	if runtime.GOOS == "android" {
		if root := PrivateExecRoot(); root != "" {
			return filepath.Join(root, "StepLauncher", "runtime")
		}
	}
	return filepath.Join(workDir, "runtime")
}

// InsidePrivateRoot indica si una ruta ya está en el almacenamiento privado de
// la app y, por tanto, se puede ejecutar o dlopen desde ella sin copiarla.
// Compara las rutas reales porque /data/data y /data/user/0 son el mismo sitio
// a través de un enlace simbólico.
func InsidePrivateRoot(path string) bool {
	root := PrivateExecRoot()
	if root == "" || path == "" {
		return false
	}
	realRoot := root
	if resolved, err := filepath.EvalSymlinks(root); err == nil {
		realRoot = resolved
	}
	realPath := filepath.Clean(path)
	if resolved, err := filepath.EvalSymlinks(realPath); err == nil {
		realPath = resolved
	}
	rel, err := filepath.Rel(realRoot, realPath)
	if err != nil {
		return false
	}
	return rel != ".." && !strings.HasPrefix(rel, ".."+string(filepath.Separator))
}

func androidPackageName() string {
	data, err := os.ReadFile("/proc/self/cmdline")
	if err != nil || len(data) == 0 {
		return ""
	}
	for _, raw := range bytes.Split(data, []byte{0}) {
		name := strings.TrimSpace(string(raw))
		if i := strings.IndexByte(name, ':'); i > 0 {
			name = name[:i]
		}
		// Un paquete Android: sin barras, con al menos un punto y sin
		// caracteres de ruta. Se recorren todos los argumentos porque en
		// en algunas compilaciones el primero es la ruta de la librería.
		if name == "" || strings.ContainsAny(name, "/\\ ") || !strings.Contains(name, ".") {
			continue
		}
		return name
	}
	return ""
}
