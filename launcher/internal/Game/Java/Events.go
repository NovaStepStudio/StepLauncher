package java

import "encoding/json"

// Eventos que consume la UI para pintar el progreso de una descarga de Java.
const (
	EventProgress = "java_download_progress"
	EventState    = "java_download_state"
)

// Progress es el avance de una descarga de Java.
type Progress struct {
	ID         string  `json:"id"`
	Phase      string  `json:"phase"`
	Downloaded int64   `json:"downloaded"`
	Total      int64   `json:"total"`
	Percent    float64 `json:"percent"`
	SpeedMbps  float64 `json:"speedMbps"`
	Message    string  `json:"message,omitempty"`
	// Indeterminate avisa a la UI de que esta fase no tiene avance medible:
	// debe mostrar la barra ocupada en vez de un porcentaje fijo.
	Indeterminate bool `json:"indeterminate,omitempty"`
}

// Fases estables de una instalación (la UI decide el texto visible).
const (
	PhaseDownloading = "downloading"
	PhaseVerifying   = "verifying"
	PhaseExtracting  = "extracting"
	PhaseInstalling  = "installing"
	PhaseDone        = "done"
)

// State es el estado de una instalación de Java.
type State struct {
	ID      string `json:"id"`
	State   string `json:"state"`
	Message string `json:"message,omitempty"`
	// Installation viaja al terminar para que la UI la seleccione sin
	// tener que volver a listar el disco.
	Installation *Installation `json:"installation,omitempty"`
}

// SetEventFn registra el emisor de eventos (el motor lo conecta con Wails).
func (m *Manager) SetEventFn(fn func(eventType string, data []byte)) {
	m.mu.Lock()
	m.eventFn = fn
	m.mu.Unlock()
}

// broadcast envía un evento con el sobre {type, id, data} que ya espera el
// frontend para el resto de descargas del launcher.
func (m *Manager) broadcast(eventType, id string, data interface{}) {
	m.mu.RLock()
	fn := m.eventFn
	m.mu.RUnlock()
	if fn == nil {
		return
	}
	raw, err := json.Marshal(map[string]interface{}{
		"type": eventType,
		"id":   id,
		"data": data,
	})
	if err != nil {
		return
	}
	fn(eventType, raw)
}
