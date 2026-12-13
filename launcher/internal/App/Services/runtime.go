package services

import (
	"path/filepath"
	"sync"

	app "StepLauncher/internal/App"
	engine "StepLauncher/internal/App/Engine"

	"github.com/wailsapp/wails/v3/pkg/application"
)

// RuntimeSetter permite sustituir el motor y el handler de un servicio sin
// recrear el servicio (los bindings de Wails apuntan a la misma instancia).
type RuntimeSetter interface {
	SetRuntime(eng *engine.Engine, handler *app.App)
}

var runtimeRegistry = struct {
	mu       sync.Mutex
	setters  []RuntimeSetter
	engine   *engine.Engine
	handler  *app.App
	rootFn   func(string)
	eventFn  engine.EventHandler
	wailsApp *application.App
}{}

// RegisterRuntimeSetters registra los servicios que deben apuntar al motor
// nuevo tras una migración de carpeta. Se llama una sola vez al arrancar.
func RegisterRuntimeSetters(setters ...RuntimeSetter) {
	runtimeRegistry.mu.Lock()
	runtimeRegistry.setters = append(runtimeRegistry.setters, setters...)
	runtimeRegistry.mu.Unlock()
}

// SetRuntimeCurrent guarda el motor/handler inicial para poder cerrarlos al
// recargar tras mover la carpeta.
func SetRuntimeCurrent(eng *engine.Engine, handler *app.App) {
	runtimeRegistry.mu.Lock()
	runtimeRegistry.engine = eng
	runtimeRegistry.handler = handler
	runtimeRegistry.mu.Unlock()
}

// SetRuntimeRootCallback registra quién debe enterarse de la nueva raíz (el
// servidor de fondos de main.go).
func SetRuntimeRootCallback(fn func(string)) {
	runtimeRegistry.mu.Lock()
	runtimeRegistry.rootFn = fn
	runtimeRegistry.mu.Unlock()
}

// SetRuntimeEventCallback guarda el puente de eventos hacia el frontend para
// volver a conectarlo al motor nuevo.
func SetRuntimeEventCallback(fn engine.EventHandler) {
	runtimeRegistry.mu.Lock()
	runtimeRegistry.eventFn = fn
	runtimeRegistry.mu.Unlock()
}

// SetRuntimeApp guarda la app de Wails para poder inyectar el puente nativo
// en el handler que se crea tras la mudanza.
func SetRuntimeApp(wailsApp *application.App) {
	runtimeRegistry.mu.Lock()
	runtimeRegistry.wailsApp = wailsApp
	runtimeRegistry.mu.Unlock()
}

// ReloadRuntime crea un motor nuevo leyendo la preferencia ya migrada y
// redirige todos los servicios a él. El proceso no se cierra: la pausa del
// bootstrap tapa el cambio de workdir mientras esto ocurre.
func ReloadRuntime() error {
	runtimeRegistry.mu.Lock()
	oldEngine, oldHandler := runtimeRegistry.engine, runtimeRegistry.handler
	eventFn := runtimeRegistry.eventFn
	wailsApp := runtimeRegistry.wailsApp
	runtimeRegistry.mu.Unlock()

	// Construimos primero el motor nuevo: si falla, el antiguo sigue vivo y la
	// app no se queda sin motor.
	newEngine, err := engine.NewEngine()
	if err != nil {
		return err
	}
	cfgPath := filepath.Join(newEngine.ConfigManager().RootDir(), "launcher_config.json")
	newHandler := app.NewApp(newEngine, cfgPath)
	if wailsApp != nil {
		newHandler.SetRuntimeBridge(&runtimeBridge{app: wailsApp})
	}
	newHandler.SetEventCallback(eventFn)
	newHandler.Startup()

	if oldHandler != nil {
		oldHandler.Shutdown()
	}
	if oldEngine != nil {
		oldEngine.Shutdown()
	}

	runtimeRegistry.mu.Lock()
	runtimeRegistry.engine = newEngine
	runtimeRegistry.handler = newHandler
	setters := append([]RuntimeSetter(nil), runtimeRegistry.setters...)
	rootFn := runtimeRegistry.rootFn
	runtimeRegistry.mu.Unlock()

	for _, setter := range setters {
		setter.SetRuntime(newEngine, newHandler)
	}
	if rootFn != nil {
		rootFn(newEngine.ConfigManager().RootDir())
	}
	return nil
}

// Métodos de sustitución. Viven aquí juntos para no repartir código de
// cableado por los nueve servicios; cada uno solo cambia dos punteros.
func (s *SystemService) SetRuntime(eng *engine.Engine, handler *app.App) {
	s.engine, s.handler = eng, handler
	if s.tray != nil {
		s.tray.SetRuntime(eng, handler)
	}
}
func (s *ConfigService) SetRuntime(eng *engine.Engine, handler *app.App) {
	s.engine, s.handler = eng, handler
}
func (s *InstanceService) SetRuntime(eng *engine.Engine, handler *app.App) {
	s.engine, s.handler = eng, handler
}
func (s *AppearanceService) SetRuntime(eng *engine.Engine, handler *app.App) {
	s.engine, s.handler = eng, handler
}
func (s *AccountService) SetRuntime(eng *engine.Engine, handler *app.App) {
	s.engine, s.handler = eng, handler
}
func (s *GameService) SetRuntime(eng *engine.Engine, _ *app.App)     { s.engine = eng }
func (s *DownloadService) SetRuntime(eng *engine.Engine, _ *app.App) { s.engine = eng }
func (s *ModLoaderService) SetRuntime(eng *engine.Engine, _ *app.App) {
	s.engine = eng
}
func (s *ModsService) SetRuntime(eng *engine.Engine, _ *app.App)        { s.engine = eng }
func (s *JavaService) SetRuntime(eng *engine.Engine, _ *app.App)        { s.engine = eng }
func (s *StepRuntimeService) SetRuntime(eng *engine.Engine, _ *app.App) { s.engine = eng }
