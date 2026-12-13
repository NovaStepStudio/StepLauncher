package process

import (
	"bytes"
	"fmt"
	"html"
	"io"
	"os"
	"regexp"
	"strconv"
	"strings"
	"sync"
	"time"
)

var (
	xmlEventOpenRe  = regexp.MustCompile(`(?i)<log4j:event(\s|>)`)
	xmlEventCloseRe = regexp.MustCompile(`(?i)</log4j:event\s*>`)
	xmlEventSetRe   = regexp.MustCompile(`(?i)</?log4j:eventset\b`)
	xmlPrologRe     = regexp.MustCompile(`^\s*<\?xml\b`)
	xmlTimestampRe  = regexp.MustCompile(`(?is)\btimestamp="(\d+)"`)
	xmlLevelRe      = regexp.MustCompile(`(?is)\blevel="([^"]+)"`)
	xmlThreadRe     = regexp.MustCompile(`(?is)\bthread="([^"]*)"`)
	xmlMessageRe    = regexp.MustCompile(`(?is)<log4j:message\b[^>]*>(.*?)</log4j:message>`)

	// mcPlainLogRe reconoce una línea de registro normal de Minecraft: sirve
	// tanto el patrón de vanilla/Forge ([19:04:44] [Client thread/INFO]: …)
	// como el de log4j2 con nivel y hilo separados
	// ([16:52:51] [DEBUG] [main] …). Marca el inicio de la salida del juego
	// cuando la configuración de log4j no usa XML.
	mcPlainLogRe = regexp.MustCompile(`^\[\d{2}:\d{2}:\d{2}\]\s+\[[^\]]+\]`)

	// jvmUnifiedLogRe reconoce el log unificado de HotSpot (-Xlog:…), con o
	// sin padding: "[6.752s][info][library]" y "[5.537s][info ][library    ]".
	// Es salida de la JVM, nunca de Minecraft, así que no debe acabar en el
	// registro del juego ni siquiera después de que el juego haya arrancado.
	jvmUnifiedLogRe = regexp.MustCompile(`^\[\s*\d+(?:[.,]\d+)?s\]\[\s*[A-Za-z]+\s*\]\[[^\]]+\]`)

	// jvmCrashpadRe reconoce los avisos del handler de crashpad que viaja en
	// libwails.so: "[1208/165310.123456:WARNING:elf_dynamic_array_reader.h:64] …".
	jvmCrashpadRe = regexp.MustCompile(`^\[\d{4}/\d{6}\.\d+:[A-Z]+:[^\]]*\]`)
)

type log4j2Event struct {
	lines []string
}

// Log4j2XMLWriter convierte a texto plano las líneas del output del juego que
// llegan en formato XML de log4j2 (usado por BatMod y otras versiones de
// terceros que declaran logging tipo "log4j2-xml"). Los eventos
// <log4j:Event timestamp=... level=... thread=...><log4j:Message><![CDATA[...]]>
// se emiten como "[HH:mm:ss] [LEVEL] [thread] mensaje"; cualquier otra línea
// se reenvía tal cual. Es seguro para usar como stdout y stderr del proceso.
type Log4j2XMLWriter struct {
	mu      sync.Mutex
	w       io.Writer
	jvm     io.Writer
	jvmFile *os.File
	pending []byte
	event   *log4j2Event
	// booted pasa a true en cuanto aparece la primera línea de Minecraft:
	// antes de eso la salida es del arranque nativo (GL4ES, JLI, avisos) y
	// cuando hay un destino .jvm.log se separa del registro del juego.
	booted bool
	// inNativeBlock agrupa las líneas de continuación de un bloque nativo
	// (p. ej. el bloque de varias líneas de [LWJGL]) para mandarlas enteras
	// al registro nativo.
	inNativeBlock bool
	done          chan struct{}
}

func NewLog4j2XMLWriter(w io.Writer) *Log4j2XMLWriter {
	return &Log4j2XMLWriter{w: w}
}

// NewRuntimeOutputWriter crea el writer del lanzamiento en proceso: la salida
// del juego (log4j ya limpio) va a game y la salida nativa/de arranque
// (GL4ES, JLI, [StepRuntime]) a jvm. Si jvm es nil se comporta como el writer
// de escritorio y todo va a game.
func NewRuntimeOutputWriter(game io.Writer, jvm *os.File) *Log4j2XMLWriter {
	return &Log4j2XMLWriter{w: game, jvm: jvm, jvmFile: jvm}
}

// StartConsuming lee la salida del proceso en segundo plano y la entrega a
// Write. Es la pieza que permite limpiar el XML del log del juego cuando la
// JVM escribe directamente en un pipe (lanzamiento en proceso).
func (d *Log4j2XMLWriter) StartConsuming(r io.Reader) {
	if d == nil || r == nil {
		return
	}
	done := make(chan struct{})
	d.mu.Lock()
	d.done = done
	d.mu.Unlock()

	go func() {
		defer close(done)
		if closer, ok := r.(io.Closer); ok {
			defer closer.Close()
		}
		buf := make([]byte, 64*1024)
		for {
			n, err := r.Read(buf)
			if n > 0 {
				_, _ = d.Write(buf[:n])
			}
			if err != nil {
				break
			}
		}
		_ = d.Flush()
	}()
}

// Close espera a que termine la lectura del pipe, vacía lo pendiente y cierra
// el registro nativo (el del juego lo cierra su dueño).
func (d *Log4j2XMLWriter) Close() error {
	if d == nil {
		return nil
	}
	d.mu.Lock()
	done := d.done
	d.mu.Unlock()
	if done != nil {
		// El pipe se cierra cuando vuelve JLI_Launch, pero si algún proceso
		// hijo heredó el descriptor la lectura no terminaría nunca: no se
		// bloquea el cierre del registro del juego por eso.
		select {
		case <-done:
		case <-time.After(5 * time.Second):
		}
	}
	err := d.Flush()
	d.mu.Lock()
	if d.jvmFile != nil {
		_ = d.jvmFile.Close()
		d.jvmFile = nil
		d.jvm = nil
	}
	d.mu.Unlock()
	return err
}

func (d *Log4j2XMLWriter) Write(p []byte) (int, error) {
	d.mu.Lock()
	defer d.mu.Unlock()

	total := len(p)
	d.pending = append(d.pending, p...)
	for {
		idx := bytes.IndexByte(d.pending, '\n')
		if idx < 0 {
			break
		}
		line := string(d.pending[:idx])
		d.pending = d.pending[idx+1:]
		if err := d.processLine(strings.TrimSuffix(line, "\r")); err != nil {
			return total, err
		}
	}
	return total, nil
}

// Flush procesa la última línea incompleta y cualquier evento XML abierto.
// Debe llamarse al terminar el proceso, antes de cerrar el archivo de log.
func (d *Log4j2XMLWriter) Flush() error {
	d.mu.Lock()
	defer d.mu.Unlock()

	if len(d.pending) > 0 {
		line := d.pending
		d.pending = nil
		if err := d.processLine(strings.TrimSuffix(string(line), "\r")); err != nil {
			return err
		}
	}
	if d.event != nil {
		return d.flushEvent()
	}
	return nil
}

func (d *Log4j2XMLWriter) processLine(line string) error {
	trimmed := strings.TrimSpace(line)

	switch {
	case d.event != nil:
		d.event.lines = append(d.event.lines, line)
		if xmlEventCloseRe.MatchString(trimmed) {
			return d.flushEvent()
		}
		return nil

	case xmlEventOpenRe.MatchString(trimmed):
		d.event = &log4j2Event{lines: []string{line}}
		if xmlEventCloseRe.MatchString(trimmed) {
			return d.flushEvent()
		}
		return nil

	case xmlEventSetRe.MatchString(trimmed) || xmlPrologRe.MatchString(trimmed):
		// Cabeceras del stream XML de log4j2: no aportan información.
		return nil
	}

	return d.routeLine(line)
}

// routeLine decide a qué registro va una línea que no forma parte de un
// evento XML. Sin destino nativo (escritorio) todo va al registro del juego.
// Con .jvm.log, la salida de arranque y los avisos nativos se separan.
func (d *Log4j2XMLWriter) routeLine(line string) error {
	trimmed := strings.TrimSpace(line)
	if d.jvm == nil {
		_, err := fmt.Fprintln(d.w, line)
		return err
	}

	// Las continuaciones de un bloque nativo ([LWJGL], GL4ES…) se quedan
	// juntas en el registro nativo hasta una línea vacía o el inicio real
	// del juego.
	if d.inNativeBlock {
		switch {
		case trimmed == "":
			d.inNativeBlock = false
			return d.writeJVM(line)
		case mcPlainLogRe.MatchString(trimmed) || xmlEventOpenRe.MatchString(trimmed):
			d.inNativeBlock = false
		default:
			return d.writeJVM(line)
		}
	}

	if isNativeRuntimeLine(trimmed) {
		d.inNativeBlock = true
		return d.writeJVM(line)
	}

	// Antes de la primera línea del juego todo es arranque (GL4ES, JLI,
	// avisos del runtime), así que va al registro nativo; la primera línea
	// con formato de Minecraft marca el cambio al registro del juego.
	if !d.booted {
		if mcPlainLogRe.MatchString(trimmed) {
			d.booted = true
			_, err := fmt.Fprintln(d.w, line)
			return err
		}
		return d.writeJVM(line)
	}

	_, err := fmt.Fprintln(d.w, line)
	return err
}

// isNativeRuntimeLine reconoce la salida propia del motor y del runtime
// nativo que no forma parte del registro de Minecraft. Los detectores de la
// JVM (log unificado, crashpad y avisos de HotSpot) se aplican siempre, no
// solo antes de booted: HotSpot puede seguir escribiendo mientras el juego ya
// registra (cargas de bibliotecas, resolución de símbolos, crashpad).
func isNativeRuntimeLine(line string) bool {
	switch {
	case strings.HasPrefix(line, "StepRuntime:"),
		strings.Contains(line, "[StepRuntime]"),
		strings.HasPrefix(line, "[LWJGL]"),
		strings.HasPrefix(line, "[ALSOFT]"),
		strings.HasPrefix(line, "WARNING:"),
		strings.HasPrefix(line, "Initialising gl4es"),
		jvmUnifiedLogRe.MatchString(line),
		jvmCrashpadRe.MatchString(line):
		return true
	case strings.HasPrefix(line, "OpenJDK "), strings.HasPrefix(line, "Java HotSpot(TM) "):
		return strings.Contains(line, " warning:")
	}
	return false
}

func (d *Log4j2XMLWriter) writeJVM(line string) error {
	if d.jvm == nil {
		_, err := fmt.Fprintln(d.w, line)
		return err
	}
	_, err := fmt.Fprintln(d.jvm, line)
	return err
}

func (d *Log4j2XMLWriter) flushEvent() error {
	ev := d.event
	d.event = nil
	if ev == nil {
		return nil
	}

	block := strings.Join(ev.lines, "\n")

	ts := ""
	if m := xmlTimestampRe.FindStringSubmatch(block); m != nil {
		if ms, err := strconv.ParseInt(m[1], 10, 64); err == nil && ms > 0 {
			ts = time.UnixMilli(ms).Format("15:04:05")
		}
	}
	level := ""
	if m := xmlLevelRe.FindStringSubmatch(block); m != nil {
		level = strings.ToUpper(m[1])
	}
	thread := ""
	if m := xmlThreadRe.FindStringSubmatch(block); m != nil {
		thread = m[1]
	}
	message := ""
	if m := xmlMessageRe.FindStringSubmatch(block); m != nil {
		raw := m[1]
		if strings.Contains(raw, "<![CDATA[") {
			raw = strings.TrimSuffix(strings.TrimPrefix(raw, "<![CDATA["), "]]>")
		}
		message = strings.TrimSpace(html.UnescapeString(raw))
	}
	if message == "" {
		return nil
	}

	var b strings.Builder
	if ts != "" {
		b.WriteString("[" + ts + "] ")
	}
	if level != "" {
		b.WriteString("[" + level + "] ")
	}
	if thread != "" {
		b.WriteString("[" + thread + "] ")
	}
	b.WriteString(message)
	_, err := fmt.Fprintln(d.w, b.String())
	// Un evento log4j es salida del juego: a partir de aquí las líneas
	// sueltas ya no se consideran arranque nativo.
	d.booted = true
	return err
}
