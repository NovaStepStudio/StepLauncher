package services

import (
	"context"
	"embed"
	"errors"
	"fmt"
	"io/fs"
	"log"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"

	engine "StepLauncher/internal/App/Engine"
	gameprocess "StepLauncher/internal/Game/Process"

	"github.com/wailsapp/wails/v3/pkg/application"
)

// Contenido del motor StepRuntime que viaja dentro del propio binario del
// launcher: ejecutable ARM64, JAR de LWJGL tomados de Pojav, puente JNI y
// bibliotecas nativas de render. En escritorio nunca se extrae nada.
//
//go:embed all:stepruntime_assets
var stepRuntimeAssets embed.FS

// StepRuntimeInfo describe el estado del motor nativo para la UI.
// StepRuntime solo existe en Android: en escritorio se reporta como no
// aplicable y el launcher sigue lanzando Java directamente.
type StepRuntimeInfo struct {
	Platform string `json:"platform"`
	Enabled  bool   `json:"enabled"`
	Version  string `json:"version"`
	Binary   string `json:"binary"`
	JarsDir  string `json:"jarsDir"`
	Message  string `json:"message"`
}

// StepRuntimeService expone el estado del motor y lo despliega al arrancar.
type StepRuntimeService struct {
	engine *engine.Engine
}

func NewStepRuntimeService(eng *engine.Engine) *StepRuntimeService {
	return &StepRuntimeService{engine: eng}
}

// ServiceStartup extrae el motor a la carpeta privada ejecutable. Se ejecuta
// al arrancar Wails, antes de que el usuario pueda pulsar Jugar.
func (s *StepRuntimeService) ServiceStartup(ctx context.Context, options application.ServiceOptions) error {
	if runtime.GOOS != "android" {
		return nil
	}
	if err := DeployStepRuntime(); err != nil {
		// Un fallo de despliegue no debe impedir abrir el launcher: se lanza
		// Java directamente y el estado del motor aparece como desactivado.
		log.Printf("[StepRuntime] no se pudo desplegar el motor: %v", err)
	}
	gameprocess.SetPojavexecPath(filepath.Join(
		gameprocess.StepRuntimeInstallDir(), "natives", "libpojavexec.so"))
	return nil
}

// DeployStepRuntime copia los assets embebidos al directorio privado y marca
// el despliegue con un archivo .deployed para no repetirlo en cada arranque.
func DeployStepRuntime() error {
	dest := gameprocess.StepRuntimeInstallDir()
	if dest == "" {
		return errors.New("no hay directorio privado ejecutable disponible")
	}
	// El marcador lleva versión: si el APK cambió la forma de desplegar, se
	// ignora la copia anterior y se extrae de nuevo con los permisos correctos.
	const deployVersion = "15"
	marker := filepath.Join(dest, ".deployed")
	if data, err := os.ReadFile(marker); err == nil &&
		strings.TrimSpace(string(data)) == deployVersion {
		ensureStepRuntimeExecutables(dest)
		log.Printf("[StepRuntime] motor ya desplegado en %s (v%s)", dest, deployVersion)
		return nil
	}

	tmp := dest + ".tmp"
	_ = os.RemoveAll(tmp)
	_ = os.RemoveAll(dest)
	if err := os.MkdirAll(tmp, 0700); err != nil {
		return fmt.Errorf("crear directorio del motor: %w", err)
	}

	const root = "stepruntime_assets"
	extracted := 0
	err := fs.WalkDir(stepRuntimeAssets, root, func(path string, entry fs.DirEntry, walkErr error) error {
		if walkErr != nil {
			return walkErr
		}
		rel, err := filepath.Rel(root, path)
		if err != nil {
			return err
		}
		target := filepath.Join(tmp, rel)
		if entry.IsDir() {
			return os.MkdirAll(target, 0700)
		}

		data, err := stepRuntimeAssets.ReadFile(path)
		if err != nil {
			return err
		}
		mode := os.FileMode(0644)
		if strings.HasPrefix(rel, "bin"+string(filepath.Separator)) ||
			strings.HasPrefix(rel, "natives"+string(filepath.Separator)) ||
			strings.HasPrefix(rel, "natives34"+string(filepath.Separator)) {
			mode = 0755
		}
		if err := os.WriteFile(target, data, mode); err != nil {
			return err
		}
		extracted++
		return os.Chmod(target, mode)
	})
	if err != nil {
		_ = os.RemoveAll(tmp)
		return fmt.Errorf("extraer motor: %w", err)
	}

	// El JRE ya NO viaja en el binario: se descarga del proveedor Java en el
	// primer lanzamiento (Engine.EnsureAndroidJava). Si algún día se vuelve a
	// embeber un archivo en stepruntime_assets/jre/, se extrae aquí.
	jreData, err := stepRuntimeAssets.ReadFile("stepruntime_assets/jre/jre17-arm64.tar.gz")
	if err == nil {
		archive := filepath.Join(tmp, "jre17-arm64.tar.gz")
		if err := os.WriteFile(archive, jreData, 0644); err != nil {
			_ = os.RemoveAll(tmp)
			return fmt.Errorf("guardar JRE: %w", err)
		}
		jreDir := filepath.Join(tmp, "jre")
		if err := os.MkdirAll(jreDir, 0755); err != nil {
			_ = os.RemoveAll(tmp)
			return fmt.Errorf("crear carpeta del JRE: %w", err)
		}
		output, err := exec.Command("/system/bin/tar", "-xzf", archive, "-C", jreDir).CombinedOutput()
		if err != nil {
			_ = os.RemoveAll(tmp)
			return fmt.Errorf("extraer JRE: %w (%s)", err, strings.TrimSpace(string(output)))
		}
		_ = os.Chmod(filepath.Join(jreDir, "bin", "java"), 0755)
		_ = os.Remove(archive)
		extracted++
		log.Printf("[StepRuntime] JRE ARM64 extraído en %s", jreDir)
	} else {
		log.Printf("[StepRuntime] sin JRE embebido: se usará el descargado por el launcher")
	}

	if err := os.WriteFile(filepath.Join(tmp, ".deployed"), []byte(deployVersion+"\n"), 0644); err != nil {
		_ = os.RemoveAll(tmp)
		return fmt.Errorf("marcar despliegue: %w", err)
	}
	if err := os.Rename(tmp, dest); err != nil {
		_ = os.RemoveAll(tmp)
		return fmt.Errorf("finalizar despliegue: %w", err)
	}

	log.Printf("[StepRuntime] motor desplegado en %s (%d archivos: bin, lwjgl, lwjgl34, clases y natives)", dest, extracted)
	return nil
}

// ensureStepRuntimeExecutables garantiza el bit de ejecución de los binarios
// desplegados, incluso si vienen de un APK anterior o de una copia en caché.
func ensureStepRuntimeExecutables(dest string) {
	for _, dir := range []string{"bin", "natives", "natives34", filepath.Join("jre", "bin"), filepath.Join("jre", "lib")} {
		_ = fs.WalkDir(os.DirFS(filepath.Join(dest, dir)), ".",
			func(path string, entry fs.DirEntry, err error) error {
				if err == nil && entry != nil && !entry.IsDir() {
					_ = os.Chmod(filepath.Join(dest, dir, path), 0755)
				}
				return nil
			})
	}
}

func (s *StepRuntimeService) rootDir() string {
	if s.engine == nil || s.engine.ConfigManager() == nil {
		return ""
	}
	return s.engine.ConfigManager().RootDir()
}

// Info devuelve el estado del motor. No hace I/O de red ni mantiene bloqueos.
func (s *StepRuntimeService) Info() StepRuntimeInfo {
	info := StepRuntimeInfo{
		Platform: runtime.GOOS,
		Version:  "0.3.0",
	}

	if runtime.GOOS != "android" {
		info.Message = "StepRuntime solo se aplica en Android; en escritorio se lanza Java directamente."
		return info
	}

	binary, jarsDir, _ := gameprocess.StepRuntimePaths(s.rootDir())
	info.Binary = binary
	info.JarsDir = jarsDir
	info.Enabled = gameprocess.StepRuntimeAvailable(s.rootDir())
	if info.Enabled {
		info.Message = "Motor StepRuntime disponible: usará los JAR de LWJGL de Pojav."
	} else {
		info.Message = "Motor StepRuntime no desplegado; se lanza Java directamente."
	}
	return info
}

// IsEnabled permite consultar rápidamente si el motor se usará en esta sesión.
func (s *StepRuntimeService) IsEnabled() bool {
	return runtime.GOOS == "android" && gameprocess.StepRuntimeAvailable(s.rootDir())
}
