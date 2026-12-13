package services

import (
	"context"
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
	// Presupuesto total del sondeo. Se lanzan todos los destinos a la vez y en
	// cuanto uno responde hay red, así que rara vez se agota.
	onlineProbeBudget = 3 * time.Second
)

// Destinos de sondeo. Se prueban varios en paralelo porque una red puede
// bloquear una IP concreta (firewalls de empresa, ISPs) sin que el usuario
// esté sin internet. Los literales de IP no dependen del DNS; los nombres son
// los servicios que el launcher necesita de verdad.
var onlineProbeTargets = []string{
	"1.1.1.1:443",
	"8.8.8.8:53",
	"9.9.9.9:53",
	"launchermeta.mojang.com:443",
	"api.modrinth.com:443",
}

// Último sondeo conocido. El mutex solo cubre estos campos: el dial va fuera
// para no bloquear ni el hilo principal ni a otro binding.
var (
	onlineMu      sync.Mutex
	onlineResult  bool
	onlineChecked time.Time
	onlinePending bool
)

// probeInternet diala los destinos de sondeo en paralelo: si alguno contesta,
// hay red. El presupuesto total está acotado para no dejar colgado al binding.
func probeInternet() bool {
	ctx, cancel := context.WithTimeout(context.Background(), onlineProbeBudget)
	defer cancel()

	success := make(chan struct{}, 1)
	for _, target := range onlineProbeTargets {
		go func(address string) {
			var dialer net.Dialer
			conn, err := dialer.DialContext(ctx, "tcp", address)
			if err != nil {
				return
			}
			// Solo importa que haya conectado: se cierra ya.
			_ = conn.Close()
			select {
			case success <- struct{}{}:
			default:
			}
		}(target)
	}

	select {
	case <-success:
		return true
	case <-ctx.Done():
		return false
	}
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
