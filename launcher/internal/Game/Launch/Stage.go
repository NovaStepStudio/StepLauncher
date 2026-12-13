package launch

import (
	"crypto/sha256"
	"fmt"
	"io"
	"io/fs"
	"log"
	"os"
	"path/filepath"
	"runtime"
	"strings"

	"StepLauncher/internal/System/Utils"
)

// StageAndroidExecutable copia un árbol de binarios desde almacenamiento
// compartido a un directorio privado donde Android sí permite ejecutar.
//
// Android monta /storage/emulated/... sin el flag exec: chmod 0755 no basta y
// fork/exec devuelve "permission denied". El directorio privado de la app
// (TMPDIR / HOME/cache, fuera de /storage/) sí es ejecutable.
//
// La copia se hace una sola vez: el nombre del destino deriva de la ruta y de
// una clave (por ejemplo la versión), y se marca con un archivo .staged.
// Devuelve la raíz del árbol copiado, o la original si no hace falta staging.
func StageAndroidExecutable(sourceRoot, key string) (string, error) {
	clean := filepath.Clean(sourceRoot)
	if runtime.GOOS != "android" {
		return clean, nil
	}
	// /sdcard, /mnt/sdcard y /storage/self/primary apuntan al mismo
	// almacenamiento compartido. Se resuelve el enlace antes de decidir para no
	// depender de cómo lo escriba la configuración: comparar solo con el
	// prefijo "/storage/" dejaba pasar /sdcard, que es justo la ruta por
	// defecto del WorkDir en Android.
	if real, err := filepath.EvalSymlinks(clean); err == nil {
		clean = real
	}
	if !needsAndroidStaging(clean) {
		return clean, nil
	}

	root := privateStageRoot()
	if root == "" {
		return "", fmt.Errorf("Android no permite ejecutar Java desde %s y no hay ninguna carpeta privada escribible donde copiarlo", clean)
	}

	name := fmt.Sprintf("%x", sha256.Sum256([]byte(clean+"|"+key)))[:16]
	target := filepath.Join(root, "StepLauncher", "staged", name)
	marker := filepath.Join(target, ".staged")
	if info, err := os.Stat(marker); err == nil && !info.IsDir() {
		log.Printf("[StepRuntime] staging reutilizado: %s", target)
		return target, nil
	}

	log.Printf("[StepRuntime] copiando Java al almacenamiento privado: %s -> %s", clean, target)
	tmp := target + ".tmp"
	_ = os.RemoveAll(tmp)
	_ = os.RemoveAll(target)
	if err := os.MkdirAll(tmp, 0700); err != nil {
		return "", fmt.Errorf("no se pudo crear la carpeta temporal del staging (%s): %w", tmp, err)
	}

	err := filepath.WalkDir(clean, func(path string, entry fs.DirEntry, walkErr error) error {
		if walkErr != nil {
			return walkErr
		}
		rel, err := filepath.Rel(clean, path)
		if err != nil {
			return err
		}
		dst := filepath.Join(tmp, rel)
		if entry.IsDir() {
			return os.MkdirAll(dst, 0700)
		}
		if entry.Type()&os.ModeSymlink != 0 {
			// Los JRE traen enlaces internos (libjvm.so -> ../libjvm.so, etc.).
			// Se copia el contenido real en lugar de recrear el enlace: el
			// destino puede apuntar fuera del árbol o a una ruta del
			// almacenamiento compartido que Android no deja cargar.
			resolved, err := filepath.EvalSymlinks(path)
			if err != nil {
				log.Printf("[StepRuntime] enlace roto omitido en staging: %s (%v)", path, err)
				return nil
			}
			info, err := os.Stat(resolved)
			if err != nil {
				return nil
			}
			if info.IsDir() {
				return os.MkdirAll(dst, 0700)
			}
			path = resolved
		}

		src, err := os.Open(path)
		if err != nil {
			return err
		}
		out, err := os.OpenFile(dst, os.O_CREATE|os.O_WRONLY|os.O_TRUNC, 0644)
		if err != nil {
			src.Close()
			return err
		}
		_, copyErr := io.Copy(out, src)
		src.Close()
		if copyErr != nil {
			out.Close()
			return copyErr
		}
		if err := out.Close(); err != nil {
			return err
		}

		// Solo binarios y bibliotecas necesitan el bit de ejecución.
		mode := os.FileMode(0644)
		if strings.HasPrefix(rel, "bin"+string(filepath.Separator)) ||
			strings.HasSuffix(rel, ".so") || strings.Contains(rel, ".so.") {
			mode = 0755
		}
		return os.Chmod(dst, mode)
	})
	if err != nil {
		_ = os.RemoveAll(tmp)
		return "", fmt.Errorf("no se pudo copiar %s al almacenamiento privado (%s): %w (comprueba el espacio libre del dispositivo)", clean, tmp, err)
	}

	// El marcador se escribe en la copia temporal: la ruta final todavía no
	// existe hasta que Rename la coloca en su sitio.
	if err := os.WriteFile(filepath.Join(tmp, ".staged"), []byte(clean+"\n"), 0644); err != nil {
		_ = os.RemoveAll(tmp)
		return "", fmt.Errorf("marcar staging: %w", err)
	}
	if err := os.Rename(tmp, target); err != nil {
		_ = os.RemoveAll(tmp)
		return "", fmt.Errorf("finalizar staging: %w", err)
	}

	log.Printf("[StepRuntime] staging completado: %s -> %s", clean, target)
	return target, nil
}

// needsAndroidStaging decide si un árbol de binarios tiene que copiarse al
// almacenamiento privado. Android solo permite dlopen/exec desde la carpeta
// privada de la app: /storage, /sdcard y /mnt/sdcard están montados sin exec y
// cualquier otra ruta (incluida /data/local/tmp) queda fuera del namespace de
// la aplicación. Por eso el criterio es "¿está ya dentro de la raíz privada?"
// y no una lista de prefijos prohibidos.
func needsAndroidStaging(clean string) bool {
	if runtime.GOOS != "android" {
		return false
	}
	return !utils.InsidePrivateRoot(clean)
}

// privateStageRoot delega en la utilidad compartida con el servicio de
// StepRuntime, para que JRE y motor usen exactamente la misma raíz privada.
func privateStageRoot() string {
	return utils.PrivateExecRoot()
}
