package java

import (
	"fmt"
	"runtime"
	"strings"
)

// DefaultMajors son las versiones mayores que interesan a Minecraft: las LTS
// de OpenJDK más Java 16 (1.17) y Java 25 (versiones nuevas del juego).
var DefaultMajors = []int{8, 11, 16, 17, 21, 25}

// PlatformTarget es la plataforma actual traducida al vocabulario de cada API
// de proveedor (sistema, arquitectura y formato del archivo).
type PlatformTarget struct {
	OS          string
	OSLabel     string
	Arch        string
	ArchLabel   string
	ArchiveType string
}

// CurrentPlatform traduce runtime.GOOS/GOARCH a la plataforma de descarga.
func CurrentPlatform() (PlatformTarget, error) {
	target := PlatformTarget{}
	switch runtime.GOOS {
	case "windows":
		target.OS = "windows"
		target.OSLabel = "Windows"
		target.ArchiveType = "zip"
	case "linux":
		target.OS = "linux"
		target.OSLabel = "Linux"
		target.ArchiveType = "tar.gz"
	case "darwin":
		target.OS = "macos"
		target.OSLabel = "macOS"
		target.ArchiveType = "tar.gz"
	case "android":
		// StepRuntime corre en una APK: el único Java válido es el binpack
		// multiarch aarch64 (tar.xz), no un JRE de escritorio.
		target.OS = "android"
		target.OSLabel = "Android"
		target.ArchiveType = "tar.xz"
	default:
		return PlatformTarget{}, fmt.Errorf("sistema operativo no soportado para Java: %s", runtime.GOOS)
	}
	switch runtime.GOARCH {
	case "amd64":
		target.Arch = "x64"
		target.ArchLabel = "x64"
	case "arm64":
		target.Arch = "arm64"
		target.ArchLabel = "ARM64"
	default:
		return PlatformTarget{}, fmt.Errorf("arquitectura no soportada para Java: %s", runtime.GOARCH)
	}
	return target, nil
}

// Platform devuelve la plataforma actual para mostrarla en la UI.
func Platform() (PlatformInfo, error) {
	target, err := CurrentPlatform()
	if err != nil {
		return PlatformInfo{}, err
	}
	return PlatformInfo{
		OS:        target.OS,
		OSLabel:   target.OSLabel,
		Arch:      target.Arch,
		ArchLabel: target.ArchLabel,
	}, nil
}

// ArchiveFromName deduce el formato del archivo por su nombre.
func ArchiveFromName(name, fallback string) string {
	lower := strings.ToLower(name)
	switch {
	case strings.HasSuffix(lower, ".zip"):
		return "zip"
	case strings.HasSuffix(lower, ".tar.gz"), strings.HasSuffix(lower, ".tgz"):
		return "tar.gz"
	default:
		return fallback
	}
}

// SafeIDPart deja solo caracteres seguros para una carpeta.
func SafeIDPart(value string) string {
	value = strings.TrimSpace(value)
	if value == "" {
		return "sin-id"
	}
	var builder strings.Builder
	for _, char := range value {
		switch {
		case char >= 'a' && char <= 'z':
			builder.WriteRune(char)
		case char >= 'A' && char <= 'Z':
			builder.WriteRune(char)
		case char >= '0' && char <= '9':
			builder.WriteRune(char)
		case char == '.', char == '_', char == '+', char == '-':
			builder.WriteRune(char)
		default:
			builder.WriteRune('-')
		}
	}
	result := strings.Trim(builder.String(), "-")
	if result == "" {
		return "sin-id"
	}
	if len(result) > 80 {
		result = result[:80]
	}
	return result
}

// JavaVersionMajor extrae la versión mayor de un nombre de versión de Java.
func JavaVersionMajor(version string) int {
	clean := strings.TrimSpace(strings.ToLower(version))
	clean = strings.TrimPrefix(clean, "jdk-")
	clean = strings.TrimPrefix(clean, "jre-")
	if clean == "" {
		return 0
	}
	// Formatos tipo 1.8.0_291.
	if strings.HasPrefix(clean, "1.") {
		rest := clean[2:]
		if idx := strings.IndexAny(rest, ".u_+-"); idx >= 0 {
			rest = rest[:idx]
		}
		return atoi(rest)
	}
	// Formatos 21.0.7, 8u202, 17, 25.0.1.
	end := strings.IndexAny(clean, ".u_+-")
	if end >= 0 {
		clean = clean[:end]
	}
	return atoi(clean)
}

// atoi convierte un texto numérico en entero (0 si no lo es).
func atoi(value string) int {
	result := 0
	for _, char := range value {
		if char < '0' || char > '9' {
			return 0
		}
		result = result*10 + int(char-'0')
	}
	return result
}
