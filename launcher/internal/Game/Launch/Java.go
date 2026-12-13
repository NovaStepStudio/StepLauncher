package launch

import (
	"encoding/json"
	"fmt"
	"log"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"

	"StepLauncher/internal/System/Utils"
)

func ResolveJava(component, runtimeDir string, useOfficialJava bool, javaExec string) (string, error) {
	if useOfficialJava {
		return resolveOfficialJava(component, runtimeDir)
	}
	return resolveCustomJava(javaExec)
}

func resolveOfficialJava(component, runtimeDir string) (string, error) {
	// Las versiones antiguas (pre-1.17) no declaran javaVersion.component en su
	// version.json; el launcher oficial usa entonces jre-legacy (Java 8), que
	// es el único compatible con los modloaders de esas versiones.
	if component == "" {
		component = "jre-legacy"
	}
	if runtimeDir == "" {
		return "", fmt.Errorf("no runtime dir configured")
	}

	osKey := utils.OsKey()
	javaDir := filepath.Join(runtimeDir, component, osKey)
	javaName := "java"
	if runtime.GOOS == "windows" {
		javaName = "javaw.exe"
	}
	javaPath := filepath.Join(javaDir, "bin", javaName)

	if _, err := os.Stat(javaPath); err != nil {
		alt := filepath.Join(javaDir, "bin", "java.exe")
		if runtime.GOOS == "windows" {
			if _, err2 := os.Stat(alt); err2 == nil {
				return alt, nil
			}
		}
		return "", fmt.Errorf("official Java not found at %s", javaPath)
	}

	// En Unix los archivos descargados llegan con modo 0644 (sin +x); si no se
	// marca el binario como ejecutable, el sistema operativo impide lanzarlo.
	// Se asegura el permiso sobre todos los ejecutables de la carpeta bin
	// (incluido jspawnhelper) para evitar fallos silenciosos al arrancar.
	ensureJavaExecutable(javaPath)

	// En Android el Java oficial vive dentro del WorkDir, que suele estar en
	// almacenamiento compartido (montado sin exec). Se aplica el mismo
	// staging que a los Javas elegidos a mano.
	return stageAndroidJava(javaPath)
}

func resolveCustomJava(javaExec string) (string, error) {
	if runtime.GOOS == "windows" {
		if javaExec == "" || javaExec == "java" || javaExec == "java.exe" {
			if p, err := exec.LookPath("javaw"); err == nil {
				return p, nil
			}
			if p, err := exec.LookPath("java"); err == nil {
				return p, nil
			}
			return "", fmt.Errorf("Java not found (se busco javaw/java en el sistema)")
		}

		dir := javaExec
		base := ""
		if filepath.Ext(javaExec) != "" {
			dir = filepath.Dir(javaExec)
			base = filepath.Base(javaExec)
		}
		if base == "" || strings.EqualFold(base, "java") || strings.EqualFold(base, "java.exe") {
			javawPath := filepath.Join(dir, "javaw.exe")
			if _, err := os.Stat(javawPath); err == nil {
				return javawPath, nil
			}
		}

		if _, err := os.Stat(javaExec); err == nil {
			return javaExec, nil
		}
		if p, err := exec.LookPath(javaExec); err == nil {
			return p, nil
		}
		return "", fmt.Errorf("Java not found: %s", javaExec)
	}

	if javaExec == "" {
		javaExec = "java"
	}

	// Las rutas absolutas (modo gestionado/manual) se comprueban directamente.
	// exec.LookPath exige el bit de ejecución y devuelve un error opaco cuando
	// el binario llegó con 0644 desde Syncthing, SAF o un ZIP: antes eso se
	// informaba como "Java not found" aunque el archivo sí existiera.
	if filepath.IsAbs(javaExec) {
		info, err := os.Stat(javaExec)
		if err != nil {
			return "", fmt.Errorf("Java not found: %s (%v)", javaExec, err)
		}
		if info.IsDir() {
			return "", fmt.Errorf("Java not found: %s es una carpeta", javaExec)
		}
		// Corrige el modo 0644 con el que llegan estos binarios en Android.
		ensureJavaExecutable(javaExec)

		// En Android el almacenamiento compartido se monta sin exec: aunque el
		// permiso esté bien, fork/exec devuelve "permission denied". Copiar el
		// JRE al directorio privado de la app antes de lanzarlo.
		return stageAndroidJava(javaExec)
	}

	path, err := exec.LookPath(javaExec)
	if err != nil {
		return "", fmt.Errorf("Java not found: %s (%v)", javaExec, err)
	}
	return path, nil
}

// stageAndroidJava devuelve un Java realmente ejecutable. En Android, si el
// JRE está en almacenamiento compartido (/sdcard, microSD…), se copia una vez
// a la carpeta privada de la app; en escritorio devuelve la ruta tal cual.
func stageAndroidJava(javaPath string) (string, error) {
	if runtime.GOOS != "android" {
		return javaPath, nil
	}
	jreHome := filepath.Dir(filepath.Dir(javaPath))
	stagedRoot, err := StageAndroidExecutable(jreHome, filepath.Base(jreHome))
	if err != nil {
		return "", err
	}
	if stagedRoot != filepath.Clean(jreHome) {
		stagedJava := filepath.Join(stagedRoot, "bin", filepath.Base(javaPath))
		log.Printf("[StepRuntime] Java ejecutable preparado: %s", stagedJava)
		return stagedJava, nil
	}
	return javaPath, nil
}

func GetJavaVersion(javaPath string) (string, error) {
	cmd := exec.Command(javaPath, "-version")
	out, err := cmd.CombinedOutput()
	if err != nil {
		return "", fmt.Errorf("get Java version: %w", err)
	}
	return string(out), nil
}

// JavaVersionLabel devuelve la versión limpia del ejecutable de Java indicado
// (p. ej. "1.8.0_291", "21.0.4"), extraída de la primera línea de `-version`.
// Si no se puede ejecutar o parsear, devuelve "desconocida".
func JavaVersionLabel(javaPath string) string {
	out, err := exec.Command(javaPath, "-version").CombinedOutput()
	if err != nil {
		return "desconocida"
	}
	line := strings.TrimSpace(strings.SplitN(string(out), "\n", 2)[0])
	if idx := strings.LastIndex(line, "\""); idx >= 0 {
		start := strings.LastIndex(line[:idx], "\"")
		if start >= 0 {
			return line[start+1 : idx]
		}
	}
	return line
}

func DetectJavaMajorVersion(javaPath string) int {
	out, err := exec.Command(javaPath, "-version").CombinedOutput()
	if err != nil {
		return 8
	}
	output := string(out)
	var major int
	if _, err := fmt.Sscanf(output, `java version "1.%d`, &major); err == nil {
		return major
	}
	if _, err := fmt.Sscanf(output, `java version "%d`, &major); err == nil {
		return major
	}
	if _, err := fmt.Sscanf(output, `openjdk version "%d`, &major); err == nil {
		return major
	}
	return 8
}

// ResolveMinecraftJava devuelve el Java oficial que el launcher ya descargó
// para una versión base de Minecraft (runtime/<component>/<osKey>/bin/java),
// leyendo el javaVersion.component del version.json instalado. Es el Java
// exacto que Mojang eligió para esa versión, por lo que también es el adecuado
// para ejecutar el instalador del modloader correspondiente. Devuelve error si
// la versión no está instalada, no declara componente o el runtime no existe en
// disco (p. ej. la versión nunca se ha lanzado).
func ResolveMinecraftJava(runtimeDir, instancePath, mcVersion string) (string, error) {
	verPath := filepath.Join(instancePath, "versions", mcVersion, mcVersion+".json")
	data, err := os.ReadFile(verPath)
	if err != nil {
		return "", fmt.Errorf("no version json for %s: %w", mcVersion, err)
	}
	var ver struct {
		JavaVersion struct {
			Component string `json:"component"`
		} `json:"javaVersion"`
	}
	if err := json.Unmarshal(data, &ver); err != nil {
		return "", fmt.Errorf("parse version json for %s: %w", mcVersion, err)
	}
	if ver.JavaVersion.Component == "" {
		return "", fmt.Errorf("version %s has no javaVersion.component", mcVersion)
	}
	if runtimeDir == "" {
		return "", fmt.Errorf("runtime dir not configured")
	}
	return ResolveJava(ver.JavaVersion.Component, runtimeDir, true, "")
}

// ensureJavaExecutable marca como ejecutable el Java descargado por el launcher
// y el resto de binarios auxiliares de su carpeta bin. En Windows no hace nada
// (el permiso de ejecución se gestiona por extensión); en Unix corrige el modo
// 0644 con el que llegan los archivos del runtime oficial de Mojang, que si no
// provocan "permission denied" al intentar lanzar Minecraft.
func ensureJavaExecutable(javaPath string) {
	if runtime.GOOS == "windows" {
		return
	}
	binDir := filepath.Dir(javaPath)
	entries, err := os.ReadDir(binDir)
	if err != nil {
		_ = os.Chmod(javaPath, 0755)
		return
	}
	for _, entry := range entries {
		if entry.IsDir() {
			continue
		}
		_ = os.Chmod(filepath.Join(binDir, entry.Name()), 0755)
	}
}
