package services

import (
	"net"
	"sync"
	"time"
)

// Sonda de conexión a internet.
// El frontend pregunta por IsOnline (de ahí salen los badges de Descargas,
// Noticias y Mods, y el aviso de cuenta online sin red), así que el resultado
// se cachea: comprobarlo de verdad cuesta un dial y varias zonas pueden
// preguntar a la vez.

const (
	// Vigencia de la caché: menos que el sondeo del frontend para que un corte
	// se note en la siguiente pasada.
	onlineCacheTTL = 10 * time.Second
	// Margen del dial: corto, para no dejar esperando al binding.
	onlineDialTimeout = 2 * time.Second
)

// Destinos de sondeo en IP literal (no dependen del DNS, que también cae sin
// red). Con que uno conteste ya hay salida a internet.
var onlineProbeTargets = []string{"1.1.1.1:443", "8.8.8.8:53"}

// Último sondeo conocido. El mutex solo cubre estos campos: el dial va fuera
// para no bloquear ni el hilo principal ni a otro binding.
var (
	onlineMu      sync.Mutex
	onlineResult  bool
	onlineChecked time.Time
	onlinePending bool
)

// probeInternet diala los destinos de sondeo: si alguno contesta, hay red.
func probeInternet() bool {
	for _, target := range onlineProbeTargets {
		conn, err := net.DialTimeout("tcp", target, onlineDialTimeout)
		if err != nil {
			continue
		}
		// Solo importa que haya conectado: se cierra ya.
		_ = conn.Close()
		return true
	}
	return false
}

// IsOnline dice si hay internet ahora mismo (sin cachear: el frontend lo pide
// cada pocos segundos). Siempre responde con algo: si el sondeo falla se
// informa de que no hay red, nunca de un error.
func (s *SystemService) IsOnline() bool {
	onlineMu.Lock()
	if !onlineChecked.IsZero() && time.Since(onlineChecked) < onlineCacheTTL {
		result := onlineResult
		onlineMu.Unlock()
		return result
	}
	// Ya hay un sondeo en marcha: se devuelve lo último que se sepa en lugar
	// de abrir un segundo dial a la vez.
	if onlinePending {
		result := onlineResult
		onlineMu.Unlock()
		return result
	}
	onlinePending = true
	onlineMu.Unlock()

	result := probeInternet()

	onlineMu.Lock()
	onlineResult = result
	onlineChecked = time.Now()
	onlinePending = false
	onlineMu.Unlock()

	return result
}
