package platform

import "runtime"

// IsAndroid indica si el launcher corre dentro de la app de Android. Se usa
// para desactivar funciones de escritorio (bandeja, autostart, pantalla
// completa, presencia de Discord) y para adaptar los comandos del sistema.
func IsAndroid() bool {
	return runtime.GOOS == "android"
}

func OsName() string {
	switch runtime.GOOS {
	case "windows":
		return "windows"
	case "darwin":
		return "osx"
	default:
		return "linux"
	}
}

func OsArch() string {
	switch runtime.GOARCH {
	case "amd64":
		return "x86_64"
	case "arm64":
		return "arm64"
	case "386":
		return "x86"
	}
	return "x86_64"
}

func OsKey() string {
	switch runtime.GOOS {
	case "windows":
		return "windows-x64"
	case "darwin":
		switch runtime.GOARCH {
		case "arm64":
			return "mac-os-arm64"
		default:
			return "mac-os"
		}
	default:
		return "linux"
	}
}

func NativeClassifierFor(osName, arch string) string {
	switch osName {
	case "windows":
		switch arch {
		case "x86":
			return "natives-windows-x86"
		case "arm64":
			return "natives-windows-arm64"
		default:
			return "natives-windows"
		}
	case "osx":
		if arch == "arm64" {
			return "natives-macos-arm64"
		}
		return "natives-macos"
	default:
		switch arch {
		case "x86":
			return "natives-linux-i386"
		case "arm64":
			return "natives-linux-arm64"
		default:
			return "natives-linux"
		}
	}
}

// NativeClassifierCandidatesFor devuelve los clasificadores de nativos que
// puede usar el SO, del más específico (arquitectura) al genérico. Las
// versiones recientes de Minecraft (p. ej. 26.3) publican un único jar
// "natives-linux" con los binarios por SO, mientras que otras publican
// clasificadores por arquitectura ("natives-linux-arm64"). Probar ambos evita
// que esas versiones se queden sin descargar sus nativos.
func NativeClassifierCandidatesFor(osName, arch string) []string {
	exact := NativeClassifierFor(osName, arch)
	generic := nativeGenericClassifier(osName)
	if exact == "" {
		return []string{generic}
	}
	if generic == "" || generic == exact {
		return []string{exact}
	}
	return []string{exact, generic}
}

// nativeGenericClassifier es el clasificador sin arquitectura de cada SO.
func nativeGenericClassifier(osName string) string {
	switch osName {
	case "windows":
		return "natives-windows"
	case "osx":
		return "natives-macos"
	default:
		return "natives-linux"
	}
}

func NativeClassifier() string {
	return NativeClassifierFor(OsName(), OsArch())
}

func TotalRAMMB() int64 {
	return totalRAMMB()
}
