package engineconfig

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"runtime"
	"strings"
)

// DirMode define los modos de directorio de trabajo del game.
type DirMode string

const (
	ModeNormal    DirMode = "normal"
	ModeMinecraft DirMode = "minecraft"
	ModePortable  DirMode = "portable"
	ModeCustom    DirMode = "custom"
)

// Bootstrap persiste la preferencia de directorio FUERA del WorkDir para que
// pueda leerse antes de resolver la ruta de trabajo (y sobreviva a borrados o
// cambios de carpeta). Solo se copia launcher_config.json al cambiar.
type Bootstrap struct {
	Mode       DirMode `json:"mode"`
	CustomPath string  `json:"customPath,omitempty"`
	Configured bool    `json:"configured"`
}

// androidPackageID debe coincidir con applicationId de build/android/app/build.gradle.
const androidPackageID = "dev.github.novastepstudio.steplauncher"

// androidDataDir devuelve la carpeta de la app en el almacenamiento externo
// (/sdcard/Android/data/<id>/files), NO la interna privada (getFilesDir).
// Así el usuario y las herramientas de diagnóstico pueden ver y extraer los
// archivos del launcher (logs incluidos) y FileProvider puede compartirlos.
func androidDataDir() string {
	if base := os.Getenv("EXTERNAL_STORAGE"); base != "" {
		return filepath.Join(base, "Android", "data", androidPackageID, "files")
	}
	if home, err := os.UserHomeDir(); err == nil && home != "" && home != "/" {
		return filepath.Join(home, "Android", "data", androidPackageID, "files")
	}
	return filepath.Join(os.TempDir(), "StepLauncher")
}

// bootstrapDir devuelve la carpeta fija (fuera del WorkDir) donde se guarda la
// preferencia de directorio, segun el SO.
func bootstrapDir() string {
	switch runtime.GOOS {
	case "android":
		return filepath.Join(androidDataDir(), ".config", "StepLauncher")
	case "windows":
		if appData := os.Getenv("APPDATA"); appData != "" {
			return filepath.Join(appData, "StepLauncher")
		}
	case "darwin":
		if home, _ := os.UserHomeDir(); home != "" {
			return filepath.Join(home, "Library", "Application Support", "StepLauncher")
		}
	default:
		if home, _ := os.UserHomeDir(); home != "" {
			return filepath.Join(home, ".config", "StepLauncher")
		}
	}
	home, _ := os.UserHomeDir()
	return filepath.Join(home, ".config", "StepLauncher")
}

// BootstrapPath es la ruta completa del archivo de preferencia de directorio.
func BootstrapPath() string {
	return filepath.Join(bootstrapDir(), "directory.json")
}

// LoadBootstrap lee la preferencia de directorio (defaults si no existe).
func LoadBootstrap() Bootstrap {
	b := Bootstrap{Mode: ModeNormal}
	data, err := os.ReadFile(BootstrapPath())
	if err != nil {
		return b
	}
	if json.Unmarshal(data, &b) != nil {
		return Bootstrap{Mode: ModeNormal}
	}
	if b.Mode != ModeNormal && b.Mode != ModeMinecraft && b.Mode != ModePortable && b.Mode != ModeCustom {
		b.Mode = ModeNormal
	}
	return b
}

// SaveBootstrap persiste la preferencia de directorio.
func SaveBootstrap(b Bootstrap) error {
	if err := os.MkdirAll(bootstrapDir(), 0755); err != nil {
		return err
	}
	data, err := json.MarshalIndent(b, "", "  ")
	if err != nil {
		return err
	}
	return os.WriteFile(BootstrapPath(), data, 0644)
}

// defaultStepLauncherDir es el WorkDir del modo Normal.
func defaultStepLauncherDir() string {
	if runtime.GOOS == "android" {
		return filepath.Join(androidDataDir(), ".StepLauncher")
	}
	if runtime.GOOS == "windows" {
		if appData := os.Getenv("APPDATA"); appData != "" {
			return filepath.Join(appData, ".StepLauncher")
		}
	}
	home, _ := os.UserHomeDir()
	return filepath.Join(home, ".StepLauncher")
}

// DefaultMinecraftDir devuelve la carpeta del launcher oficial de Minecraft
// segun el SO (la misma que usa la instalacion oficial).
func DefaultMinecraftDir() string {
	switch runtime.GOOS {
	case "windows":
		if appData := os.Getenv("APPDATA"); appData != "" {
			return filepath.Join(appData, ".minecraft")
		}
	case "darwin":
		if home, _ := os.UserHomeDir(); home != "" {
			return filepath.Join(home, "Library", "Application Support", "minecraft")
		}
	default:
		if home, _ := os.UserHomeDir(); home != "" {
			return filepath.Join(home, ".minecraft")
		}
	}
	home, _ := os.UserHomeDir()
	return filepath.Join(home, ".minecraft")
}

// DetectMinecraftDir devuelve la ruta de .minecraft si existe en este SO.
func DetectMinecraftDir() string {
	dir := DefaultMinecraftDir()
	if info, err := os.Stat(dir); err == nil && info.IsDir() {
		return dir
	}
	return ""
}

// DefaultNormalDir es el WorkDir del modo Normal.
func DefaultNormalDir() string {
	return defaultStepLauncherDir()
}

// PortableDir es el WorkDir del modo Portable (junto al ejecutable).
func PortableDir() string {
	if exe, err := os.Executable(); err == nil {
		return filepath.Join(filepath.Dir(exe), ".StepLauncher")
	}
	return defaultStepLauncherDir()
}

// ResolveWorkDir calcula el WorkDir segun el modo del bootstrap.
func (b Bootstrap) ResolveWorkDir() string {
	// En Android los modos portable y .minecraft no son escribibles por una
	// APK, pero SÍ se permite una carpeta personalizada (almacenamiento
	// compartido o microSD) cuando el usuario la elige y es escribible.
	if runtime.GOOS == "android" {
		if b.Mode == ModeCustom && b.CustomPath != "" {
			if EnsureWritableDir(b.CustomPath) == nil {
				return b.CustomPath
			}
		}
		return defaultStepLauncherDir()
	}
	switch b.Mode {
	case ModeMinecraft:
		return DefaultMinecraftDir()
	case ModePortable:
		return PortableDir()
	case ModeCustom:
		if b.CustomPath != "" {
			return b.CustomPath
		}
	}
	return defaultStepLauncherDir()
}

// EnsureWritableDir comprueba (y crea si hace falta) que una carpeta puede
// alojar los datos del launcher. Escribe y borra un archivo de prueba: en
// Android es la única forma fiable de saber si una ruta de la microSD es
// realmente escribible para esta app.
func EnsureWritableDir(path string) error {
	trimmed := strings.TrimSpace(path)
	if trimmed == "" {
		return fmt.Errorf("la ruta no puede estar vacía")
	}
	dir := filepath.Clean(trimmed)
	if info, err := os.Stat(dir); err == nil {
		if !info.IsDir() {
			return fmt.Errorf("la ruta no es una carpeta")
		}
	} else if os.IsNotExist(err) {
		if err := os.MkdirAll(dir, 0755); err != nil {
			return fmt.Errorf("no se pudo crear la carpeta: %w", err)
		}
	} else {
		return fmt.Errorf("no se puede acceder a la carpeta: %w", err)
	}
	probe := filepath.Join(dir, ".steplauncher-write-test")
	file, err := os.Create(probe)
	if err != nil {
		return fmt.Errorf("la carpeta no es escribible: %w", err)
	}
	_ = file.Close()
	_ = os.Remove(probe)
	return nil
}
