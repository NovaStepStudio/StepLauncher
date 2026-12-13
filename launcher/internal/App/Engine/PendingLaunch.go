package engine

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"time"
)

// pendingLaunchFile guarda la partida que debe arrancar sola después de
// reiniciar el proceso. En Android HotSpot solo admite una JVM por proceso:
// al cerrar Minecraft el proceso queda usado y una segunda partida exige uno
// nuevo, así que el frontend anota la versión/instancia, reinicia la app y el
// arranque la retoma desde aquí.
const pendingLaunchFile = "pending_launch.json"

// pendingLaunchTTL evita relanzar una partida vieja si el reinicio no llegó a
// completarse (por ejemplo, si el usuario abrió la app mucho después).
const pendingLaunchTTL = 2 * time.Minute

// PendingGameLaunch describe la partida que debe arrancar tras el reinicio.
type PendingGameLaunch struct {
	// Kind distingue una versión suelta ("version") de una instancia ("instance").
	Kind string `json:"kind"`
	// Value es la versión de Minecraft o el nombre de la instancia.
	Value string `json:"value"`
	// CreatedAt es el instante en que se anotó (epoch en milisegundos).
	CreatedAt int64 `json:"createdAt"`
}

func (e *Engine) pendingLaunchPath() string {
	return filepath.Join(e.config.Get().WorkDir, pendingLaunchFile)
}

// SavePendingGameLaunch deja anotada la próxima partida para que el arranque
// posterior al reinicio la lance sola.
func (e *Engine) SavePendingGameLaunch(kind, value string) error {
	kind = strings.TrimSpace(kind)
	value = strings.TrimSpace(value)
	if value == "" || (kind != "version" && kind != "instance") {
		return fmt.Errorf("partida pendiente inválida")
	}
	data, err := json.Marshal(PendingGameLaunch{
		Kind:      kind,
		Value:     value,
		CreatedAt: time.Now().UnixMilli(),
	})
	if err != nil {
		return err
	}
	path := e.pendingLaunchPath()
	if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
		return err
	}
	return os.WriteFile(path, data, 0o644)
}

// TakePendingGameLaunch lee y borra la partida pendiente. Devuelve nil si no
// hay ninguna, si el archivo está corrupto o si ya caducó.
func (e *Engine) TakePendingGameLaunch() *PendingGameLaunch {
	path := e.pendingLaunchPath()
	data, err := os.ReadFile(path)
	if err != nil {
		return nil
	}
	// Se borra siempre: una partida pendiente se consume una sola vez.
	_ = os.Remove(path)
	var pending PendingGameLaunch
	if err := json.Unmarshal(data, &pending); err != nil {
		return nil
	}
	if pending.Value == "" || (pending.Kind != "version" && pending.Kind != "instance") {
		return nil
	}
	if time.Since(time.UnixMilli(pending.CreatedAt)) > pendingLaunchTTL {
		return nil
	}
	return &pending
}
