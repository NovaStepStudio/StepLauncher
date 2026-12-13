package engine

import (
	"fmt"
	"os"
	"path/filepath"
	"runtime"
	"strings"

	engineconfig "StepLauncher/internal/Config/Engine"
	"StepLauncher/internal/Game/Downloads"
	"StepLauncher/internal/System/Utils"
)

// DirectoryInfo describe el estado actual del directorio de trabajo para la UI.
type DirectoryInfo struct {
	Mode            engineconfig.DirMode `json:"mode"`
	CustomPath      string               `json:"customPath"`
	Configured      bool                 `json:"configured"`
	WorkDir         string               `json:"workDir"`
	NormalDir       string               `json:"normalDir"`
	MinecraftDir    string               `json:"minecraftDir"`
	MinecraftExists bool                 `json:"minecraftExists"`
	PortableDir     string               `json:"portableDir"`
	CanPickFolder   bool                 `json:"canPickFolder"`
	Platform        string               `json:"platform"`
}

func (e *Engine) DirectoryInfo() DirectoryInfo {
	b := e.config.Bootstrap()
	normal := engineconfig.DefaultNormalDir()
	portable := engineconfig.PortableDir()
	// En Android el selector es el puente Java (SAF); en escritorio lo abre
	// el diálogo nativo de Wails. Ambos son capaces de elegir una carpeta.
	pickable := true
	platform := "desktop"
	if runtime.GOOS == "android" {
		platform = "android"
	}
	return DirectoryInfo{
		Mode:            b.Mode,
		CustomPath:      b.CustomPath,
		Configured:      b.Configured,
		WorkDir:         e.config.Get().WorkDir,
		NormalDir:       normal,
		MinecraftDir:    engineconfig.DefaultMinecraftDir(),
		MinecraftExists: engineconfig.DetectMinecraftDir() != "",
		PortableDir:     portable,
		CanPickFolder:   pickable,
		Platform:        platform,
	}
}

// SetDirectory cambia el modo/ubicación del directorio de trabajo moviendo
// todo el contenido a la nueva carpeta. Es la versión sin progreso; el binding
// usa MigrateDirectory para informar al bootstrap mientras trabaja.
func (e *Engine) SetDirectory(mode engineconfig.DirMode, customPath string) error {
	return e.MigrateDirectory(mode, customPath, nil)
}

// MigrateDirectory mueve la raíz completa del launcher a la carpeta elegida,
// actualiza la preferencia persistida y deja el motor listo para recargarse.
// La recarga del motor (nuevos managers apuntando al nuevo WorkDir) la hace
// la capa de servicios justo después de que esta función termina.
func (e *Engine) MigrateDirectory(mode engineconfig.DirMode, customPath string, report func(utils.MoveProgress)) error {
	if mode != engineconfig.ModeNormal && mode != engineconfig.ModeMinecraft &&
		mode != engineconfig.ModePortable && mode != engineconfig.ModeCustom {
		return fmt.Errorf("modo de directorio invalido: %s", mode)
	}
	customPath = strings.TrimSpace(customPath)
	if mode == engineconfig.ModeCustom && customPath == "" {
		return fmt.Errorf("la ruta personalizada no puede estar vacia")
	}
	if mode == engineconfig.ModeCustom {
		if err := engineconfig.EnsureWritableDir(customPath); err != nil {
			return fmt.Errorf("la carpeta elegida no se puede usar: %w", err)
		}
	}
	if e.hasActiveSessions() {
		return fmt.Errorf("no se puede cambiar el directorio con juegos o descargas activos")
	}

	oldWorkDir := e.config.Bootstrap().ResolveWorkDir()
	next := e.config.Bootstrap()
	next.Mode = mode
	next.CustomPath = customPath
	next.Configured = true
	newWorkDir := next.ResolveWorkDir()

	if newWorkDir != oldWorkDir {
		if err := engineconfig.EnsureWritableDir(newWorkDir); err != nil {
			return fmt.Errorf("la carpeta elegida no es válida: %w", err)
		}
		// El log actual está abierto: en Windows eso impide moverlo. Se
		// cierra antes de tocar los archivos; la recarga crea uno nuevo.
		if e.log != nil {
			_ = e.log.Close()
		}
		if err := utils.MoveDirectoryContents(oldWorkDir, newWorkDir, report); err != nil {
			// La mudanza falló: se conserva la carpeta vieja y se reabre el
			// log ahí para que el launcher siga usable esta sesión.
			if e.log != nil {
				e.log.SetLauncher(engineconfig.AppName, engineconfig.AppVersion)
			}
			return err
		}
	}
	if err := e.config.SetBootstrap(next); err != nil {
		return err
	}

	e.applyDirectoryMode()
	return nil
}

func (e *Engine) hasActiveSessions() bool {
	for _, g := range e.ListGames() {
		if g.Status == GameRunning || g.Status == GameStarting {
			return true
		}
	}
	for _, d := range e.ListDownloads() {
		if isActiveDownloadState(d.State) {
			return true
		}
	}
	if e.sharedDl != nil {
		for _, d := range e.sharedDl.List() {
			info := e.sharedDl.GetInfo(d.ID)
			if info != nil && isActiveDownloadState(info.State) {
				return true
			}
		}
	}
	return false
}

func isActiveDownloadState(state downloads.DownloadState) bool {
	switch state {
	case downloads.StatePending, downloads.StateDownloading, downloads.StatePaused, downloads.StateVerifying, downloads.StateReDownload:
		return true
	default:
		return false
	}
}

func (e *Engine) applyDirectoryMode() {
	if e.config.Bootstrap().Mode == engineconfig.ModeMinecraft {
		e.applySeparateGameDir(false)
		return
	}
	e.applySeparateGameDir(e.config.Get().SeparateGameDirValue())
}

// copyLauncherConfigIfMissing copia launcher_config.json de un WorkDir a otro
// SOLO si el destino no tiene uno (nunca sobrescribe archivos existentes).
func copyLauncherConfigIfMissing(srcDir, dstDir string) error {
	src := filepath.Join(srcDir, "launcher_config.json")
	dst := filepath.Join(dstDir, "launcher_config.json")
	if _, err := os.Stat(dst); err == nil {
		return nil
	}
	data, err := os.ReadFile(src)
	if err != nil {
		return nil
	}
	if err := os.MkdirAll(dstDir, 0755); err != nil {
		return err
	}
	return os.WriteFile(dst, data, 0644)
}
