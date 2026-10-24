package engine

import (
	"path/filepath"

	temp "StepLauncher/internal/System/Temp"
)

// TempInfo es la foto de los archivos temporales del launcher.
type TempInfo = temp.Info

// TempCleanupResult dice qué se borró y qué se conservó al limpiar.
type TempCleanupResult = temp.Result

// tempManager construye el gestor de archivos temporales con las rutas
// actuales del launcher (la caché, los registros y la carpeta del juego).
func (e *Engine) tempManager() *temp.Manager {
	cfg := e.config.Get()
	gameDir := filepath.Join(cfg.WorkDir, "game")
	if !cfg.SeparateGameDirValue() {
		gameDir = cfg.WorkDir
	}
	mgr := temp.NewManager(temp.Config{
		WorkDir:  cfg.WorkDir,
		CacheDir: cfg.CacheDir,
		LogDir:   cfg.LogDir,
		GameDir:  gameDir,
	})
	if e.instances != nil {
		for _, inst := range e.instances.List() {
			if inst == nil || inst.Name == "" {
				continue
			}
			mgr.AddInstanceLogDir(e.instances.LogDir(inst.Name))
		}
	}
	return mgr
}

// protectedPaths son los ficheros que nunca se borran al limpiar: el
// registro del launcher que se está escribiendo ahora mismo y los de las
// partidas en marcha (el proceso los tiene abiertos).
func (e *Engine) protectedPaths() map[string]bool {
	protected := map[string]bool{}
	if e.log != nil {
		if path := e.log.GetLogPath(); path != "" {
			protected[filepath.Clean(path)] = true
		}
	}
	if e.launcher != nil {
		for _, path := range e.launcher.LiveLogPaths() {
			if path == "" {
				continue
			}
			protected[filepath.Clean(path)] = true
		}
	}
	return protected
}

// TempInfo devuelve la foto de los archivos temporales (tamaño y número de
// ficheros de cada zona).
func (e *Engine) TempInfo() TempInfo {
	return e.tempManager().Info()
}

// ClearTempCategory limpia una zona de archivos temporales concreta.
func (e *Engine) ClearTempCategory(key string) (TempCleanupResult, error) {
	return e.tempManager().Clean(key, e.protectedPaths())
}

// ClearAllTemp limpia todas las zonas de archivos temporales.
func (e *Engine) ClearAllTemp() (TempCleanupResult, error) {
	return e.tempManager().CleanAll(e.protectedPaths())
}

// DeleteAllLogs borra todos los registros del launcher y de las partidas,
// menos los que están en uso (el del launcher que se escribe ahora mismo y
// los de las partidas en marcha).
func (e *Engine) DeleteAllLogs() LogCleanupResult {
	protected := e.protectedPaths()
	mgr := e.tempManager()
	total := LogCleanupResult{}
	for _, key := range []string{"logsLauncher", "logsGame"} {
		res, err := mgr.Clean(key, protected)
		if err != nil {
			continue
		}
		total.Deleted += res.Deleted
		total.Bytes += res.Bytes
		total.Kept += res.Kept
	}
	if e.log != nil {
		e.log.Info("Registros limpiados: %d borrados, %d conservados", total.Deleted, total.Kept)
	}
	return total
}
