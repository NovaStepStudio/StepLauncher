package services

// Avisos del sistema (notificaciones nativas del escritorio) para dos cosas:
//
//   - Instalación terminada (versión o instancia): solo salta si el usuario NO
//     está mirando el launcher, porque dentro de la app ya lo ve.
//   - Lanzamiento de Minecraft: se arma al pedirlo y se confirma cuando el
//     juego arranca; si pasan launchConfirmTimeout segundos sin arrancar, o si
//     antes llega un crash/parada, se avisa del fallo.
//
// Los dos se apagan desde Ajustes > General > Notificaciones
// (launcher.notifyInstall / launcher.notifyLaunch). Nada de esto bloquea a los
// eventos del motor: los avisos se mandan en goroutine y las consultas de
// ventana no retienen el hilo del motor.
// Identificadores en inglés; comentarios y textos en español.
import (
	"encoding/json"
	"strconv"
	"strings"
	"sync"
	"time"

	engine "StepLauncher/internal/App/Engine"

	"github.com/wailsapp/wails/v3/pkg/services/notifications"
)

// launchConfirmTimeout son los segundos que se espera para dar Minecraft por
// arrancado antes de avisar de que no arrancó (10 s, como pidió el owner).
const launchConfirmTimeout = 10 * time.Second

// notificationService es el servicio de notificaciones de Wails (lo crea y
// registra main; sin él no hay avisos del sistema).
var notificationService *notifications.NotificationService

// SetNotificationService inyecta el servicio de notificaciones (desde main, que
// es quien lo crea porque debe registrarse en la app antes de arrancar).
func SetNotificationService(ns *notifications.NotificationService) { notificationService = ns }

// launchWatch lleva el seguimiento de un lanzamiento pendiente de confirmar.
// Los eventos del motor llegan en goroutines distintas, así que va con mutex.
type launchWatch struct {
	mu    sync.Mutex
	armed bool        // hay un lanzamiento esperando confirmación
	label string      // nombre a enseñar (instancia o versión)
	timer *time.Timer // fin del plazo de confirmación
}

// arm deja pendiente un lanzamiento y programa su plazo de confirmación.
func (w *launchWatch) arm(label string, onTimeout func()) {
	w.mu.Lock()
	defer w.mu.Unlock()
	if w.timer != nil {
		w.timer.Stop()
	}
	w.armed = true
	w.label = label
	w.timer = time.AfterFunc(launchConfirmTimeout, onTimeout)
}

// take descuenta el lanzamiento pendiente: devuelve su etiqueta y true si
// seguía esperando confirmación (cancelando el plazo). False = no había nada
// pendiente (o ya se había resuelto), así que no se avisa.
func (w *launchWatch) take() (string, bool) {
	w.mu.Lock()
	defer w.mu.Unlock()
	pending := w.armed
	if w.timer != nil {
		w.timer.Stop()
		w.timer = nil
	}
	w.armed = false
	return w.label, pending
}

// onEngineNotifications atiende los eventos del motor para los avisos del
// sistema. No bloquea ni cambia el resto del pipeline.
func (s *SystemService) onEngineNotifications(eventType string, data []byte) {
	switch eventType {
	case "download_state", "instance_version_ready", "modpack_installed":
		s.notifyInstallDone(eventType, data)
	case "game_starting":
		s.armLaunchNotice(data)
	case "game_started":
		s.confirmLaunchNotice(data)
	case "game_crashed", "game_stopped":
		s.failLaunchNotice(eventType, data)
	}
}

// notifyInstallDone avisa de una instalación terminada si el ajuste está activo
// y el usuario no está mirando el launcher.
func (s *SystemService) notifyInstallDone(eventType string, data []byte) {
	if notificationService == nil || s.handler == nil || !s.handler.GetNotifyInstallEnabled() {
		return
	}
	title, body := installNoticeText(s.engine, eventType, data)
	if title == "" {
		return
	}
	// Con el launcher delante el aviso sobra: el usuario lo ve dentro.
	if s.launcherInForeground() {
		return
	}
	go s.notifySystem(title, body)
}

// installNoticeText compone el aviso de instalación a partir del evento.
func installNoticeText(eng *engine.Engine, eventType string, data []byte) (string, string) {
	evt := struct {
		ID   string `json:"id"`
		Data struct {
			State    string `json:"state"`
			Instance string `json:"instance"`
			Version  string `json:"version"`
			Name     string `json:"name"`
		} `json:"data"`
	}{}
	_ = json.Unmarshal(data, &evt)

	switch eventType {
	case "download_state":
		// Solo el final feliz de una descarga de versión compartida ("ver-").
		// Las versiones de instancia llegan por instance_version_ready.
		if evt.Data.State != "completed" || !strings.HasPrefix(evt.ID, "ver-") {
			return "", ""
		}
		version := eng.VersionOfDownload(evt.ID)
		if version == "" {
			return "", ""
		}
		return "Instalación completada", version + " ya está lista para jugar"
	case "instance_version_ready":
		inst := strings.TrimSpace(evt.Data.Instance)
		if inst == "" {
			return "", ""
		}
		body := inst + " ya está lista"
		if version := strings.TrimSpace(evt.Data.Version); version != "" {
			body = inst + " · " + version
		}
		return "Instalación completada", body
	case "modpack_installed":
		inst := strings.TrimSpace(evt.Data.Instance)
		if inst == "" {
			inst = strings.TrimSpace(evt.Data.Name)
		}
		if inst == "" {
			return "", ""
		}
		return "Instancia lista", inst + " ya está lista para jugar"
	}
	return "", ""
}

// armLaunchNotice arma el aviso de lanzamiento (con su plazo de confirmación).
func (s *SystemService) armLaunchNotice(data []byte) {
	if notificationService == nil || s.handler == nil || !s.handler.GetNotifyLaunchEnabled() {
		s.launch.take()
		return
	}
	s.launch.arm(launchLabel(data), s.launchTimedOut)
}

// confirmLaunchNotice avisa de que Minecraft arrancó.
func (s *SystemService) confirmLaunchNotice(data []byte) {
	if notificationService == nil || s.handler == nil || !s.handler.GetNotifyLaunchEnabled() {
		s.launch.take()
		return
	}
	label, pending := s.launch.take()
	if !pending {
		return
	}
	go s.notifySystem("Minecraft abierto", label+" se está ejecutando")
}

// failLaunchNotice avisa de que el lanzamiento falló (crash o parada antes de
// arrancar). Si el juego ya había arrancado, el cierre es normal y no avisa:
// el aviso de éxito ya se dio y aquí el plazo está desarmado.
func (s *SystemService) failLaunchNotice(eventType string, data []byte) {
	if notificationService == nil || s.handler == nil || !s.handler.GetNotifyLaunchEnabled() {
		s.launch.take()
		return
	}
	label, pending := s.launch.take()
	if !pending {
		return
	}
	body := label + " se cerró sin llegar a arrancar"
	if eventType == "game_crashed" {
		body = label + " se cerró con un error al arrancar"
	}
	go s.notifySystem("Minecraft no arrancó", body)
}

// launchTimedOut avisa de que el juego no arrancó en el plazo.
func (s *SystemService) launchTimedOut() {
	label, pending := s.launch.take()
	if !pending {
		return
	}
	go s.notifySystem("Minecraft no arrancó",
		label+" no arrancó en "+strconv.Itoa(int(launchConfirmTimeout.Seconds()))+" s")
}

// launchLabel saca el nombre a enseñar del evento de juego (la instancia si la
// hay; si no, la versión).
func launchLabel(data []byte) string {
	evt := struct {
		Data struct {
			Version      string `json:"version"`
			InstanceName string `json:"instanceName"`
		} `json:"data"`
	}{}
	_ = json.Unmarshal(data, &evt)
	if name := strings.TrimSpace(evt.Data.InstanceName); name != "" {
		return name
	}
	if version := strings.TrimSpace(evt.Data.Version); version != "" {
		return version
	}
	return "Minecraft"
}

// launcherInForeground dice si el usuario está mirando el launcher ahora mismo
// (ventana visible y con el foco). Sin ventana (p. ej. cerrada a la bandeja) el
// aviso sí sale: es justo cuando hace falta.
func (s *SystemService) launcherInForeground() bool {
	if s.app == nil {
		return false
	}
	win, ok := s.app.Window.Get("main")
	if !ok || win == nil {
		return false
	}
	return win.IsVisible() && win.IsFocused()
}

// notifySystem manda un aviso del sistema (la llaman en goroutine para no
// retener ni el evento del motor ni el hilo principal).
func (s *SystemService) notifySystem(title, body string) {
	if notificationService == nil {
		return
	}
	err := notificationService.SendNotification(notifications.NotificationOptions{
		ID:    "steplauncher-" + strconv.FormatInt(time.Now().UnixNano(), 36),
		Title: title,
		Body:  body,
	})
	if err != nil && s.engine != nil && s.engine.Logger() != nil {
		s.engine.Logger().Warn("[Notificaciones] %s: %v", title, err)
	}
}
