package process

import (
	"bytes"
	"strings"
	"testing"
)

// La salida de arranque (GL4ES, avisos, bloques de LWJGL) se separa al
// registro nativo, y los eventos log4j XML llegan al registro del juego ya en
// texto plano.
func TestRuntimeOutputSeparaArranqueYJuego(t *testing.T) {
	var game, jvm bytes.Buffer
	w := NewLog4j2XMLWriter(&game)
	w.jvm = &jvm

	entrada := strings.Join([]string{
		"Initialising gl4es",
		"Using GLES 2.0 backend",
		`  <log4j:Event logger="ave" timestamp="1796497487971" level="INFO" thread="Client thread">`,
		`    <log4j:Message><![CDATA[Setting user: Step]]></log4j:Message>`,
		`  </log4j:Event>`,
		"[LWJGL] [ERROR] Incompatible Java and native library versions detected.",
		"Possible reasons:",
		"	a) -Djava.library.path apunta a otra versión",
		"",
		`  <log4j:Event logger="ave" timestamp="1796497490840" level="INFO" thread="Client thread">`,
		`    <log4j:Message><![CDATA[LWJGL Version: 3.3.3]]></log4j:Message>`,
		`  </log4j:Event>`,
	}, "\n") + "\n"

	if _, err := w.Write([]byte(entrada)); err != nil {
		t.Fatal(err)
	}
	if err := w.Flush(); err != nil {
		t.Fatal(err)
	}

	juego := game.String()
	nativo := jvm.String()

	if strings.Contains(juego, "<log4j:Event") || strings.Contains(juego, "log4j:Message") {
		t.Fatalf("el registro del juego conserva XML: %q", juego)
	}
	if !strings.Contains(juego, "[INFO] [Client thread] Setting user: Step") {
		t.Fatalf("falta el evento limpiado en el registro del juego: %q", juego)
	}
	if strings.Contains(juego, "Initialising gl4es") {
		t.Fatalf("la salida de GL4ES no debería ir al registro del juego: %q", juego)
	}
	if strings.Contains(juego, "Possible reasons:") {
		t.Fatalf("el bloque nativo de LWJGL no debería ir al registro del juego: %q", juego)
	}
	if !strings.Contains(nativo, "Initialising gl4es") {
		t.Fatalf("falta GL4ES en el registro nativo: %q", nativo)
	}
	if !strings.Contains(nativo, "Possible reasons:") {
		t.Fatalf("el bloque de LWJGL debe quedar entero en el registro nativo: %q", nativo)
	}
}

// A partir de que el juego arranca, HotSpot puede seguir escribiendo (log
// unificado, avisos y crashpad). Esas líneas deben seguir yendo al registro
// nativo y no colarse en el del juego.
func TestRuntimeOutputEnviaJVMPosteriorAlJuego(t *testing.T) {
	var game, jvm bytes.Buffer
	w := NewLog4j2XMLWriter(&game)
	w.jvm = &jvm

	entrada := strings.Join([]string{
		"[16:52:51] [INFO] [main] Setting user: Step",
		"[6.752s][info][library] Loaded library /data/libpojavexec.so",
		"[5.537s][info ][library    ] Found JNI_OnLoad",
		"  continuación del bloque de la JVM",
		"[1208/165310.123456:WARNING:elf_dynamic_array_reader.h:64] tag not found",
		"OpenJDK 64-Bit Server VM warning: Option UseCompressedOops was deprecated",
		"",
		"[16:52:52] [Client thread/INFO]: LWJGL Version: 3.3.3",
	}, "\n") + "\n"

	if _, err := w.Write([]byte(entrada)); err != nil {
		t.Fatal(err)
	}
	if err := w.Flush(); err != nil {
		t.Fatal(err)
	}

	juego := game.String()
	nativo := jvm.String()

	if !strings.Contains(juego, "Setting user: Step") {
		t.Fatalf("falta la línea de juego con formato [HH:mm:ss] [NIVEL] [hilo]: %q", juego)
	}
	if !strings.Contains(juego, "LWJGL Version: 3.3.3") {
		t.Fatalf("la segunda línea de juego debe seguir en su registro: %q", juego)
	}
	for _, fuga := range []string{"[6.752s]", "[5.537s]", "continuación del bloque", "elf_dynamic_array_reader", "OpenJDK 64-Bit"} {
		if strings.Contains(juego, fuga) {
			t.Fatalf("la salida de la JVM se coló en el registro del juego (%q): %q", fuga, juego)
		}
		if !strings.Contains(nativo, fuga) {
			t.Fatalf("falta %q en el registro nativo: %q", fuga, nativo)
		}
	}
}

// Con configuración de log4j en texto plano, las líneas de Minecraft (y sus
// trazas) siguen yendo al registro del juego.
func TestRuntimeOutputConservaJuegoEnTextoPlano(t *testing.T) {
	var game, jvm bytes.Buffer
	w := NewLog4j2XMLWriter(&game)
	w.jvm = &jvm

	entrada := strings.Join([]string{
		"GL4ES: arrancando",
		"[19:04:44] [Client thread/INFO]: Setting user: Step",
		"[19:04:44] [Client thread/ERROR]: Falló algo",
		"\tat net.minecraft.Foo.bar(Foo.java:1)",
	}, "\n") + "\n"

	if _, err := w.Write([]byte(entrada)); err != nil {
		t.Fatal(err)
	}
	if err := w.Flush(); err != nil {
		t.Fatal(err)
	}

	juego := game.String()
	nativo := jvm.String()

	if !strings.Contains(nativo, "GL4ES: arrancando") {
		t.Fatalf("el arranque nativo debe ir al registro nativo: %q", nativo)
	}
	if !strings.Contains(juego, "Setting user: Step") {
		t.Fatalf("falta la línea de Minecraft en el registro del juego: %q", juego)
	}
	if !strings.Contains(juego, "net.minecraft.Foo.bar") {
		t.Fatalf("la traza debe quedar en el registro del juego: %q", juego)
	}
}

// Sin destino nativo (escritorio) el writer se comporta como siempre.
func TestRuntimeOutputSinJVMTodoAlJuego(t *testing.T) {
	var game bytes.Buffer
	w := NewLog4j2XMLWriter(&game)

	if _, err := w.Write([]byte("Initialising gl4es\n")); err != nil {
		t.Fatal(err)
	}
	if err := w.Flush(); err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(game.String(), "Initialising gl4es") {
		t.Fatalf("sin .jvm.log la salida debe seguir en el registro del juego: %q", game.String())
	}
}
