package process

import (
	"fmt"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"sync"
	"time"
)

// StepRuntimeSession es el registro legible de una ejecución del motor. Un
// lanzamiento = un archivo (.running.log): dispositivo, Java elegido,
// classpath real, bibliotecas nativas, perfil gráfico, duración del arranque y
// resultado. La salida nativa del arranque (GL4ES, JLI, avisos del runtime) va
// al .jvm.log de la misma sesión y la salida de Minecraft al registro del
// juego (el que ve el panel en vivo y el que analiza los crashes).
type StepRuntimeSession struct {
	mu    sync.Mutex
	file  *os.File
	start time.Time
	path  string
}

// stepRuntimeLogPrefix identifica los registros del motor dentro de la carpeta
// de logs. La retención usa el mismo prefijo (sin distinguir mayúsculas, para
// seguir limpiando los archivos antiguos en minúscula).
const stepRuntimeLogPrefix = "StepRuntime-"

// StepRuntimeLogNames son los nombres fijos (sin fecha) de los dos archivos del
// motor en Android: el resumen legible y la salida nativa de la JVM. En
// escritorio se sigue usando un nombre con fecha y hora por sesión.
const (
	stepRuntimeRunningLogName = "StepRuntime.running.log"
	stepRuntimeJVMLogName     = "StepRuntime.jvm.log"
)

// StepRuntimeLogDir devuelve la carpeta de los registros del motor. En Android
// el registro del juego ya vive en <logs>/<versión>/, así que el motor usa esa
// misma carpeta; en escritorio se mantiene la subcarpeta stepruntime junto al
// registro del juego.
func StepRuntimeLogDir(logPath string) string {
	if runtime.GOOS == "android" {
		return filepath.Dir(logPath)
	}
	return filepath.Join(filepath.Dir(filepath.Dir(logPath)), "stepruntime")
}

// StartStepRuntimeSession abre el registro de una ejecución y escribe su
// cabecera. En escritorio el nombre lleva la fecha y la hora para que la lista
// del panel sea legible sin abrir nada; en Android el nombre es fijo y la
// carpeta ya identifica la versión. Cada sesión tiene dos archivos: este
// (.running.log) con el resumen legible y el .jvm.log con la salida nativa.
func StartStepRuntimeSession(logDir string) *StepRuntimeSession {
	return startStepRuntimeSession(logDir, false)
}

// startStepRuntimeSession es el núcleo; androidLayout activa los nombres fijos
// sin fecha y la limpieza por antigüedad (en Android un nombre fijo no debe
// borrarse por el corte de días).
func startStepRuntimeSession(logDir string, androidLayout bool) *StepRuntimeSession {
	if logDir == "" {
		return nil
	}
	_ = os.MkdirAll(logDir, 0755)
	if !androidLayout {
		CleanStepRuntimeLogs(logDir, 7)
	}

	name := stepRuntimeLogPrefix + time.Now().Format("2006-01-02_15-04-05") + ".running.log"
	if androidLayout {
		name = stepRuntimeRunningLogName
	}
	path := filepath.Join(logDir, name)
	// O_APPEND es obligatorio: la salida de la JVM la escribe el proceso nativo
	// abriendo este mismo archivo. Sin append, las dos posiciones de escritura
	// acabarían pisándose.
	file, err := os.OpenFile(path, os.O_CREATE|os.O_WRONLY|os.O_TRUNC|os.O_APPEND, 0644)
	if err != nil {
		return nil
	}
	session := &StepRuntimeSession{file: file, start: time.Now(), path: path}
	session.writeHeader()
	session.Event("device", "%s", deviceInfo())
	return session
}

// JVMLog abre el registro nativo (.jvm.log) de la misma sesión. Ahí va la
// salida de GL4ES/JLI, los avisos del runtime y los mensajes [StepRuntime],
// separada del registro del juego (que solo lleva la salida de Minecraft).
func (s *StepRuntimeSession) JVMLog() (*os.File, string) {
	if s == nil || s.path == "" {
		return nil, ""
	}
	path := strings.TrimSuffix(s.path, ".running.log") + ".jvm.log"
	if filepath.Base(s.path) == stepRuntimeRunningLogName {
		path = filepath.Join(filepath.Dir(s.path), stepRuntimeJVMLogName)
	}
	file, err := os.OpenFile(path, os.O_CREATE|os.O_WRONLY|os.O_TRUNC, 0644)
	if err != nil {
		return nil, path
	}
	return file, path
}

// writeHeader pinta el título de la sesión.
func (s *StepRuntimeSession) writeHeader() {
	if s == nil || s.file == nil {
		return
	}
	rule := strings.Repeat("=", 64)
	fmt.Fprintf(s.file, "%s\n StepRuntime · sesión del %s a las %s\n%s\n",
		rule,
		time.Now().Format("02/01/2006"),
		time.Now().Format("15:04:05"),
		rule)
}

// Event escribe una línea con la hora, el tiempo transcurrido desde el inicio
// de la sesión y una etiqueta legible (Java, Gráficos, Classpath…).
func (s *StepRuntimeSession) Event(module, format string, args ...interface{}) {
	if s == nil || s.file == nil {
		return
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	fmt.Fprintf(s.file, "%s  %8s  %-11s %s\n",
		time.Now().Format("2006-01-02 15:04:05.000"),
		fmt.Sprintf("%+.3fs", time.Since(s.start).Seconds()),
		moduleLabel(module),
		fmt.Sprintf(format, args...))
}

// Error deja constancia de un fallo real del motor.
func (s *StepRuntimeSession) Error(format string, args ...interface{}) {
	s.Event("error", format, args...)
}

// Warn deja constancia de algo que puede acabar en fallo.
func (s *StepRuntimeSession) Warn(format string, args ...interface{}) {
	s.Event("warn", format, args...)
}

// Stage devuelve una función que registra la duración de una fase. Uso:
// defer session.Stage("arranque de la JVM")().
func (s *StepRuntimeSession) Stage(name string) func() {
	begin := time.Now()
	return func() {
		if s != nil {
			s.Event("stage", "«%s»: %.3f s", name, time.Since(begin).Seconds())
		}
	}
}

// Close cierra la sesión con una frase que resuma el resultado.
func (s *StepRuntimeSession) Close(result string) {
	if s == nil || s.file == nil {
		return
	}
	s.Event("session", "Resultado: %s", result)
	s.file.Close()
	s.file = nil
}

// moduleLabel traduce las etiquetas internas a algo que se entienda sin saber
// cómo está programado el motor.
func moduleLabel(module string) string {
	switch module {
	case "session":
		return "Sesión"
	case "device":
		return "Dispositivo"
	case "stage":
		return "Etapa"
	case "jre":
		return "Java"
	case "classpath":
		return "Classpath"
	case "graphics":
		return "Gráficos"
	case "natives":
		return "Natives"
	case "permisos":
		return "Permisos"
	case "engine":
		return "Motor"
	case "error":
		return "ERROR"
	case "warn":
		return "AVISO"
	}
	return module
}

// CleanStepRuntimeLogs borra los registros del motor más antiguos que maxDays.
func CleanStepRuntimeLogs(logDir string, maxDays int) {
	if logDir == "" || maxDays <= 0 {
		return
	}
	limit := time.Now().AddDate(0, 0, -maxDays)
	entries, err := os.ReadDir(logDir)
	if err != nil {
		return
	}
	for _, entry := range entries {
		name := entry.Name()
		// Se aceptan los nombres nuevos (StepRuntime-….running.log /
		// .jvm.log) y los antiguos (stepruntime-….log) para que la limpieza
		// no deje atrás los archivos de versiones anteriores.
		if entry.IsDir() || !strings.HasSuffix(strings.ToLower(name), ".log") ||
			!strings.HasPrefix(strings.ToLower(name), "stepruntime-") {
			continue
		}
		info, err := entry.Info()
		if err == nil && info.ModTime().Before(limit) {
			_ = os.Remove(filepath.Join(logDir, name))
		}
	}
}

func deviceInfo() string {
	model := firstMatching("/proc/cpuinfo", "Hardware", "Model")
	if model == "" {
		model = firstLine("/proc/device-tree/model")
	}
	mem := ""
	if data, err := os.ReadFile("/proc/meminfo"); err == nil {
		for _, line := range strings.Split(string(data), "\n") {
			if strings.HasPrefix(line, "MemTotal:") {
				mem = strings.TrimSpace(strings.TrimPrefix(line, "MemTotal:"))
				break
			}
		}
	}
	return fmt.Sprintf("os=%s arch=%s cpu=%d modelo=%s ram=%s",
		runtime.GOOS, runtime.GOARCH, runtime.NumCPU(), orDefault(model, "desconocido"),
		orDefault(mem, "desconocida"))
}

func firstMatching(path string, keys ...string) string {
	data, err := os.ReadFile(path)
	if err != nil {
		return ""
	}
	for _, line := range strings.Split(string(data), "\n") {
		for _, key := range keys {
			if strings.Contains(line, key+":") {
				parts := strings.SplitN(line, ":", 2)
				if len(parts) == 2 {
					return strings.TrimSpace(parts[1])
				}
			}
		}
	}
	return ""
}

func firstLine(path string) string {
	data, err := os.ReadFile(path)
	if err != nil {
		return ""
	}
	return strings.TrimSpace(strings.SplitN(string(data), "\n", 2)[0])
}

func orDefault(value, fallback string) string {
	if strings.TrimSpace(value) == "" {
		return fallback
	}
	return value
}
