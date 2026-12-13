package engine

import (
	"context"
	"fmt"
	"log"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"sync"
	"time"

	engineconfig "StepLauncher/internal/Config/Engine"
	javadl "StepLauncher/internal/Game/Java"
	javaprovider "StepLauncher/internal/Game/Java/Provider"
	"StepLauncher/internal/System/Utils"
)

func (e *Engine) DetectJavaInstallations() []string {
	seen := map[string]bool{}
	var results []string

	add := func(path string) {
		path = strings.TrimSpace(path)
		if path == "" {
			return
		}
		real, err := filepath.EvalSymlinks(path)
		if err != nil {
			real = path
		}
		key := strings.ToLower(real)
		if seen[key] {
			return
		}
		if filepath.Base(filepath.Dir(real)) == "javapath" || filepath.Base(filepath.Dir(real)) != "bin" {
			return
		}
		v, err := javaVersion(real)
		if err != nil {
			return
		}
		seen[key] = true
		results = append(results, real+" ("+v+")")
	}

	if runtime.GOOS == "windows" {
		for _, p := range scanWindowsJava() {
			add(p)
		}
	} else {
		for _, p := range scanUnixJava() {
			add(p)
		}
	}

	// Los Javas descargados por el launcher también son instalaciones más:
	// aparecen en el selector del sistema y pueden elegirse allí.
	if e.java != nil {
		for _, installation := range e.java.Installed() {
			add(installation.JavaPath)
		}
	}

	return results
}

// JavaProviders devuelve los proveedores de Java disponibles.
func (e *Engine) JavaProviders() []javadl.ProviderInfo {
	if e == nil || e.java == nil {
		return javaprovider.DefaultRegistry(nil).Infos()
	}
	return e.java.ListProviders()
}

// JavaPlatform devuelve la plataforma para la que se descargan los Javas.
func (e *Engine) JavaPlatform() (javadl.PlatformInfo, error) {
	if e == nil || e.java == nil {
		return javadl.PlatformInfo{}, os.ErrNotExist
	}
	return e.java.Platform()
}

// ListJavaReleases consulta las compilaciones de un proveedor.
func (e *Engine) ListJavaReleases(provider string, major int) ([]javadl.Release, error) {
	if e == nil || e.java == nil {
		return nil, os.ErrNotExist
	}
	ctx, cancel := context.WithTimeout(context.Background(), 90*time.Second)
	defer cancel()
	return e.java.ListReleases(ctx, provider, major)
}

// InstalledJava lista los Javas descargados por el launcher.
func (e *Engine) InstalledJava() []javadl.Installation {
	if e == nil || e.java == nil {
		return []javadl.Installation{}
	}
	return e.java.Installed()
}

// InstallJava arranca la descarga de una compilación y devuelve su id.
func (e *Engine) InstallJava(release javadl.Release) (string, error) {
	if e == nil || e.java == nil {
		return "", os.ErrNotExist
	}
	return e.java.Install(release)
}

// CancelJavaInstall cancela una descarga de Java en curso.
func (e *Engine) CancelJavaInstall(id string) error {
	if e == nil || e.java == nil {
		return os.ErrNotExist
	}
	return e.java.Cancel(id)
}

// RemoveJavaInstall elimina un Java descargado.
func (e *Engine) RemoveJavaInstall(id string) error {
	if e == nil || e.java == nil {
		return os.ErrNotExist
	}
	return e.java.Remove(id)
}

// androidJavaProvider es el proveedor que publica el único JRE que StepRuntime
// puede usar en Android (OpenJDK 17 ARM64 con los parches móviles).
const androidJavaProvider = "pojav-android"

// androidJavaMu evita que dos lanzamientos simultáneos descarguen el JRE dos
// veces.
var androidJavaMu sync.Mutex

// EnsureAndroidJava garantiza que hay un JRE utilizable antes de lanzar en
// Android. La APK ya no embebe el JRE (pesaba ~60 MB): en el primer arranque se
// descarga del proveedor, se registra como Java administrado y queda elegido en
// la config. Fuera de Android no hace nada y es seguro llamarlo siempre.
func (e *Engine) EnsureAndroidJava() error {
	if runtime.GOOS != "android" || e == nil || e.java == nil || e.config == nil {
		return nil
	}
	ec := e.config.Get()
	// En Android solo se acepta un Java que esté en la carpeta privada de la
	// app: uno del almacenamiento compartido (p. ej. una instalación antigua en
	// /sdcard) no se puede ejecutar ni dlopen, así que se ignora y se reinstala
	// en la raíz privada.
	if isJavaBinary(configuredJavaPath(ec)) &&
		(runtime.GOOS != "android" || utils.InsidePrivateRoot(configuredJavaPath(ec))) {
		return nil
	}

	androidJavaMu.Lock()
	defer androidJavaMu.Unlock()
	// Otra goroutine pudo instalarlo mientras se esperaba el mutex.
	ec = e.config.Get()
	if isJavaBinary(configuredJavaPath(ec)) &&
		(runtime.GOOS != "android" || utils.InsidePrivateRoot(configuredJavaPath(ec))) {
		return nil
	}

	if installation, ok := e.installedAndroidJava(); ok {
		e.selectManagedJava(ec, installation.JavaPath)
		return nil
	}

	ctx, cancel := context.WithTimeout(context.Background(), 15*time.Minute)
	defer cancel()
	releases, err := e.java.ListReleases(ctx, androidJavaProvider, 17)
	if err != nil {
		return fmt.Errorf("no se pudo consultar el JRE de Android: %w", err)
	}
	if len(releases) == 0 {
		return fmt.Errorf("el proveedor %s no ofrece ninguna compilación", androidJavaProvider)
	}
	log.Printf("[Java] primer arranque: descargando JRE 17 para Android (%s)", releases[0].Version)
	id, err := e.java.Install(releases[0])
	if err != nil {
		return fmt.Errorf("no se pudo iniciar la descarga del JRE: %w", err)
	}
	installation, err := e.java.WaitInstall(ctx, id)
	if err != nil {
		return fmt.Errorf("no se pudo instalar el JRE de Android: %w", err)
	}
	e.selectManagedJava(ec, installation.JavaPath)
	return nil
}

// configuredJavaPath devuelve el binario de Java que la config tiene elegido,
// sin importar el modo: es la misma prioridad que aplica el lanzamiento.
func configuredJavaPath(ec engineconfig.Config) string {
	switch ec.JavaMode {
	case "managed":
		return strings.TrimSpace(ec.JavaManagedPath)
	case "system":
		return strings.TrimSpace(ec.JavaSystemPath)
	case "custom":
		return strings.TrimSpace(ec.JavaCustomPath)
	}
	return ""
}

// installedAndroidJava busca un JRE del proveedor ya descargado (sin red).
func (e *Engine) installedAndroidJava() (javadl.Installation, bool) {
	for _, installation := range e.java.Installed() {
		if installation.Provider != androidJavaProvider {
			continue
		}
		if isJavaBinary(installation.JavaPath) {
			return installation, true
		}
	}
	return javadl.Installation{}, false
}

// selectManagedJava deja el JRE descargado elegido en el modo administrado.
func (e *Engine) selectManagedJava(ec engineconfig.Config, javaPath string) {
	if ec.JavaMode == "managed" && strings.TrimSpace(ec.JavaManagedPath) == javaPath {
		return
	}
	ec.JavaMode = "managed"
	ec.JavaManagedPath = javaPath
	e.config.UpdateConfig(ec)
	log.Printf("[Java] usando JRE de Android: %s", javaPath)
}

// isJavaBinary comprueba que la ruta existe, es un archivo y es ejecutable.
func isJavaBinary(path string) bool {
	if path == "" {
		return false
	}
	info, err := os.Stat(path)
	return err == nil && !info.IsDir()
}

func javaExe() string {
	if runtime.GOOS == "windows" {
		return "javaw.exe"
	}
	return "java"
}

func javaVersion(path string) (string, error) {
	out, err := exec.Command(path, "-version").CombinedOutput()
	if err != nil {
		return "", err
	}
	line := strings.SplitN(string(out), "\n", 2)[0]
	line = strings.TrimSpace(line)
	if idx := strings.LastIndex(line, "\""); idx >= 0 {
		start := strings.LastIndex(line[:idx], "\"")
		if start >= 0 {
			return line[start+1 : idx], nil
		}
	}
	return line, nil
}

func scanWindowsJava() []string {
	var found []string
	dirs := []string{
		filepath.Join(os.Getenv("ProgramFiles"), "Java"),
		filepath.Join(os.Getenv("ProgramFiles(x86)"), "Java"),
		filepath.Join(os.Getenv("ProgramFiles"), "Eclipse Adoptium"),
		filepath.Join(os.Getenv("ProgramFiles"), "Microsoft"),
		filepath.Join(os.Getenv("LocalAppData"), "Programs", "Eclipse Adoptium"),
	}
	for _, base := range dirs {
		entries, err := os.ReadDir(base)
		if err != nil {
			continue
		}
		for _, entry := range entries {
			if !entry.IsDir() {
				continue
			}
			bin := filepath.Join(base, entry.Name(), "bin", "javaw.exe")
			if _, err := os.Stat(bin); err == nil {
				found = append(found, bin)
			}
		}
	}
	return found
}

func scanUnixJava() []string {
	var found []string
	dirs := []string{"/usr/lib/jvm", "/usr/java", "/Library/Java/JavaVirtualMachines"}
	for _, base := range dirs {
		entries, err := os.ReadDir(base)
		if err != nil {
			continue
		}
		for _, entry := range entries {
			if !entry.IsDir() {
				continue
			}
			var bin string
			if runtime.GOOS == "darwin" {
				bin = filepath.Join(base, entry.Name(), "Contents", "Home", "bin", "java")
			} else {
				bin = filepath.Join(base, entry.Name(), "bin", "java")
			}
			if _, err := os.Stat(bin); err == nil {
				found = append(found, bin)
			}
		}
	}
	return found
}

type MinecraftConfig struct {
	HardwareEnabled        bool   `json:"hardwareEnabled"`
	HardwareAcceleration   bool   `json:"hardwareAcceleration"`
	GPUType                string `json:"gpuType"`
	GPUPreset              string `json:"gpuPreset"`
	GPUDevice              string `json:"gpuDevice"`
	GPUBackend             string `json:"gpuBackend"`
	AndroidRenderer        string `json:"androidRenderer"`
	LwjglStack             string `json:"lwjglStack"`
	AndroidSdlMode         bool   `json:"androidSdlMode,omitempty"`
	GPUShaderCacheDisabled bool   `json:"gpuShaderCacheDisabled"`
	GPUThreading           *bool  `json:"gpuThreading"`
	GPUVsyncOff            bool   `json:"gpuVsyncOff"`

	JavaMode       string `json:"javaMode"`
	JavaCustomPath string `json:"javaCustomPath"`
	// JavaSystemPath es el Java concreto elegido en modo sistema (vacío =
	// automático por PATH).
	JavaSystemPath string `json:"javaSystemPath"`
	// JavaManagedPath es el Java descargado por el launcher (modo managed).
	JavaManagedPath string `json:"javaManagedPath"`

	ProxyEnabled bool   `json:"proxyEnabled"`
	ProxyHost    string `json:"proxyHost"`
	ProxyPort    int    `json:"proxyPort"`
	ProxyUser    string `json:"proxyUser"`
	ProxyPass    string `json:"proxyPass"`

	AuthVerify bool `json:"authVerify"`

	WindowWidth  int  `json:"windowWidth"`
	WindowHeight int  `json:"windowHeight"`
	Fullscreen   bool `json:"fullscreen"`

	JavaArgs            string `json:"javaArgs"`
	GameArgs            string `json:"gameArgs"`
	OfflineMode         bool   `json:"offlineMode"`
	CompatMode          bool   `json:"compatMode"`
	DetailedLogs        bool   `json:"detailedLogs"`
	CustomAgentEnabled  bool   `json:"customAgentEnabled"`
	CustomAgentPath     string `json:"customAgentPath"`
	CustomAgentArgs     string `json:"customAgentArgs"`
	ConcurrentDownloads int    `json:"concurrentDownloads"`
	// SeparateGameDir: true = <workDir>/game, false = workDir como gameDir
	// (nil equivale a true). En modo Minecraft se fuerza a false.
	SeparateGameDir *bool `json:"separateGameDir,omitempty"`
}

func (mc MinecraftConfig) SeparateGameDirValue() bool {
	if mc.SeparateGameDir == nil {
		return true
	}
	return *mc.SeparateGameDir
}

func minecraftFromConfig(cfg engineconfig.Config) MinecraftConfig {
	return MinecraftConfig{
		HardwareEnabled:        cfg.HardwareEnabled,
		HardwareAcceleration:   cfg.HardwareAcceleration,
		GPUType:                cfg.GPUType,
		GPUPreset:              cfg.GPUPreset,
		GPUDevice:              cfg.GPUDevice,
		GPUBackend:             cfg.GPUBackend,
		AndroidRenderer:        cfg.AndroidRenderer,
		LwjglStack:             cfg.LwjglStack,
		AndroidSdlMode:         cfg.AndroidSdlMode,
		GPUShaderCacheDisabled: cfg.GPUShaderCacheDisabled,
		GPUThreading:           cfg.GPUThreading,
		GPUVsyncOff:            cfg.GPUVsyncOff,
		JavaMode:               cfg.JavaMode,
		JavaCustomPath:         cfg.JavaCustomPath,
		JavaSystemPath:         cfg.JavaSystemPath,
		JavaManagedPath:        cfg.JavaManagedPath,
		ProxyEnabled:           cfg.ProxyEnabled,
		ProxyHost:              cfg.ProxyHost,
		ProxyPort:              cfg.ProxyPort,
		ProxyUser:              cfg.ProxyUser,
		ProxyPass:              cfg.ProxyPass,
		AuthVerify:             cfg.AuthVerify,
		WindowWidth:            cfg.WindowWidth,
		WindowHeight:           cfg.WindowHeight,
		Fullscreen:             cfg.Fullscreen,
		JavaArgs:               cfg.JavaArgs,
		GameArgs:               cfg.GameArgs,
		OfflineMode:            cfg.OfflineMode,
		CompatMode:             cfg.CompatMode,
		DetailedLogs:           cfg.DetailedLogs,
		CustomAgentEnabled:     cfg.CustomAgentEnabled,
		CustomAgentPath:        cfg.CustomAgentPath,
		CustomAgentArgs:        cfg.CustomAgentArgs,
		ConcurrentDownloads:    cfg.ConcurrentDownloads,
		SeparateGameDir:        cfg.SeparateGameDir,
	}
}

func configFromMinecraft(mc MinecraftConfig, base engineconfig.Config) engineconfig.Config {
	base.HardwareEnabled = mc.HardwareEnabled
	base.HardwareAcceleration = mc.HardwareAcceleration
	base.GPUType = mc.GPUType
	base.GPUPreset = mc.GPUPreset
	base.GPUDevice = mc.GPUDevice
	base.GPUBackend = mc.GPUBackend
	base.AndroidRenderer = mc.AndroidRenderer
	base.LwjglStack = mc.LwjglStack
	base.AndroidSdlMode = mc.AndroidSdlMode
	base.GPUShaderCacheDisabled = mc.GPUShaderCacheDisabled
	base.GPUThreading = mc.GPUThreading
	base.GPUVsyncOff = mc.GPUVsyncOff
	base.JavaMode = mc.JavaMode
	base.JavaCustomPath = mc.JavaCustomPath
	base.JavaSystemPath = mc.JavaSystemPath
	base.JavaManagedPath = mc.JavaManagedPath
	base.ProxyEnabled = mc.ProxyEnabled
	base.ProxyHost = mc.ProxyHost
	base.ProxyPort = mc.ProxyPort
	base.ProxyUser = mc.ProxyUser
	base.ProxyPass = mc.ProxyPass
	base.AuthVerify = mc.AuthVerify
	base.WindowWidth = mc.WindowWidth
	base.WindowHeight = mc.WindowHeight
	base.Fullscreen = mc.Fullscreen
	base.JavaArgs = mc.JavaArgs
	base.GameArgs = mc.GameArgs
	base.OfflineMode = mc.OfflineMode
	base.CompatMode = mc.CompatMode
	base.DetailedLogs = mc.DetailedLogs
	base.CustomAgentEnabled = mc.CustomAgentEnabled
	base.CustomAgentPath = mc.CustomAgentPath
	base.CustomAgentArgs = mc.CustomAgentArgs
	if mc.ConcurrentDownloads > 0 {
		base.ConcurrentDownloads = mc.ConcurrentDownloads
	}
	base.SeparateGameDir = mc.SeparateGameDir
	return base
}

func (e *Engine) GetMinecraftConfig() MinecraftConfig {
	return minecraftFromConfig(e.config.Get())
}

func (e *Engine) UpdateMinecraftConfig(mc MinecraftConfig) {
	// En modo Minecraft el gameDir SIEMPRE es el propio .minecraft.
	if e.config.Bootstrap().Mode == engineconfig.ModeMinecraft {
		falseVal := false
		mc.SeparateGameDir = &falseVal
	}
	cfg := configFromMinecraft(mc, e.config.Get())
	e.config.UpdateConfig(cfg)
	e.applyNetworkConfig(cfg)
	e.applySeparateGameDir(mc.SeparateGameDirValue())
}

func (e *Engine) applySeparateGameDir(separate bool) {
	if e.launcher != nil {
		e.launcher.SetSeparateGameDir(separate)
	}
	if e.instances != nil {
		e.instances.SetSeparateGameDir(separate)
	}
}
