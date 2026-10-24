package engine

import (
	"os"
	"path/filepath"
)

// migrateLegacyTempDirs mueve a la carpeta de caché las carpetas que las
// versiones antiguas del launcher dejaban en la raíz:
//
//	<workDir>/tools             -> <cacheDir>/tools
//	<workDir>/authlib-injector  -> <cacheDir>/authlib
//
// Si el destino ya existe, no se toca nada (no se pisa lo nuevo por lo
// viejo). Es best-effort: si algo falla, el launcher arranca igual.
func (e *Engine) migrateLegacyTempDirs() {
	cfg := e.config.Get()
	cacheDir := cfg.CacheDir
	if cacheDir == "" {
		cacheDir = filepath.Join(cfg.WorkDir, "cache")
	}
	moves := []struct {
		from string
		to   string
	}{
		{filepath.Join(cfg.WorkDir, "tools"), filepath.Join(cacheDir, "tools")},
		{filepath.Join(cfg.WorkDir, "authlib-injector"), filepath.Join(cacheDir, "authlib")},
	}
	for _, move := range moves {
		if _, err := os.Stat(move.from); err != nil {
			continue
		}
		if _, err := os.Stat(move.to); err == nil {
			// Ya existe el destino: se deja la carpeta vieja como está (no
			// se mezclan contenidos a mitad).
			continue
		}
		if err := os.MkdirAll(filepath.Dir(move.to), 0755); err != nil {
			continue
		}
		if err := os.Rename(move.from, move.to); err != nil {
			if e.log != nil {
				e.log.Warn("No se pudo mover %s a %s: %v", move.from, move.to, err)
			}
			continue
		}
		if e.log != nil {
			e.log.Info("Carpeta temporal movida: %s -> %s", move.from, move.to)
		}
	}
}
