package game

import (
	"archive/zip"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

// Crea un .jar temporal VÁLIDO (zip con manifiesto y Premain-Class).
// Un archivo cualquiera no vale: la JVM lo rechaza al arrancar.
func writeTempJar(t *testing.T, pattern string) string {
	t.Helper()
	return writeTempJarWithManifest(t, pattern, "Manifest-Version: 1.0\r\nPremain-Class: com.ejemplo.Agente\r\n")
}

// Crea un .jar temporal con el manifiesto indicado (vacío = sin manifiesto).
func writeTempJarWithManifest(t *testing.T, pattern, manifest string) string {
	t.Helper()
	name := strings.Replace(pattern, "*", "agente", 1)
	path := filepath.Join(t.TempDir(), name)
	f, err := os.Create(path)
	if err != nil {
		t.Fatalf("no se pudo crear el jar temporal: %v", err)
	}
	zw := zip.NewWriter(f)
	if manifest != "" {
		w, err := zw.Create("META-INF/MANIFEST.MF")
		if err != nil {
			t.Fatalf("no se pudo crear el manifiesto: %v", err)
		}
		if _, err := w.Write([]byte(manifest)); err != nil {
			t.Fatalf("no se pudo escribir el manifiesto: %v", err)
		}
	}
	// Contenido mínimo para que el jar no esté vacío.
	w, err := zw.Create("com/ejemplo/Agente.class")
	if err != nil {
		t.Fatalf("no se pudo crear la clase: %v", err)
	}
	if _, err := w.Write([]byte("clase-falsa")); err != nil {
		t.Fatalf("no se pudo escribir la clase: %v", err)
	}
	if err := zw.Close(); err != nil {
		t.Fatalf("no se pudo cerrar el zip: %v", err)
	}
	if err := f.Close(); err != nil {
		t.Fatalf("no se pudo cerrar el jar temporal: %v", err)
	}
	return path
}

// El flag sale como "-javaagent:ruta" o "-javaagent:ruta=params".
func TestBuildCustomAgentFlagBasic(t *testing.T) {
	jar := writeTempJar(t, "agente-*.jar")
	if flag, err := buildCustomAgentFlag(jar, ""); err != nil || flag != "-javaagent:"+jar {
		t.Fatalf("flag sin params = %q, err = %v", flag, err)
	}
	if flag, err := buildCustomAgentFlag(jar, "opcion=1 otra=2"); err != nil || flag != "-javaagent:"+jar+"=opcion=1 otra=2" {
		t.Fatalf("flag con params = %q, err = %v", flag, err)
	}
}

// El "=" inicial de los parámetros se perdona (hábito de "ruta=params").
func TestBuildCustomAgentFlagLeadingEquals(t *testing.T) {
	jar := writeTempJar(t, "agente-*.jar")
	flag, err := buildCustomAgentFlag(jar, "=opcion=1")
	if err != nil || flag != "-javaagent:"+jar+"=opcion=1" {
		t.Fatalf("flag con = inicial = %q, err = %v", flag, err)
	}
}

// Las rutas pegadas con comillas y con variables de entorno valen.
func TestBuildCustomAgentFlagQuotedAndEnv(t *testing.T) {
	jar := writeTempJar(t, "agente-*.jar")
	t.Setenv("STEP_TEST_AGENT", jar)
	if flag, err := buildCustomAgentFlag(`"$STEP_TEST_AGENT"`, ""); err != nil || flag != "-javaagent:"+jar {
		t.Fatalf("flag con comillas/env = %q, err = %v", flag, err)
	}
}

// Un flag completo pegado en la ruta se desarma y se combina con el campo.
func TestBuildCustomAgentFlagPastedFlag(t *testing.T) {
	jar := writeTempJar(t, "agente-*.jar")
	flag, err := buildCustomAgentFlag("-javaagent:"+jar+"=dentro=1", "")
	if err != nil || flag != "-javaagent:"+jar+"=dentro=1" {
		t.Fatalf("flag pegado = %q, err = %v", flag, err)
	}
	flag, err = buildCustomAgentFlag("-javaagent:"+jar+"=dentro=1", "fuera=2")
	if err != nil || flag != "-javaagent:"+jar+"=dentro=1 fuera=2" {
		t.Fatalf("flag pegado + campo = %q, err = %v", flag, err)
	}
}

// Todo lo inválido falla con mensaje claro: ruta vacía, inexistente,
// carpeta, sin extensión .jar, vacío, ilegible, sin manifiesto o sin
// Premain-Class (la JVM moriría al arrancar con cualquiera de ellos).
func TestBuildCustomAgentFlagInvalid(t *testing.T) {
	jar := writeTempJar(t, "agente-*.jar")
	txt := strings.TrimSuffix(jar, ".jar") + ".txt"
	if err := os.WriteFile(txt, []byte("x"), 0644); err != nil {
		t.Fatalf("no se pudo crear el txt temporal: %v", err)
	}
	for name, raw := range map[string]string{
		"vacía":          "   ",
		"inexistente":    filepath.Join(t.TempDir(), "no-existe.jar"),
		"carpeta":        t.TempDir(),
		"no-jar":         txt,
		"sin-manifiesto": writeTempJarWithManifest(t, "plano-*.jar", ""),
		"sin-premain": writeTempJarWithManifest(t, "lib-*.jar",
			"Manifest-Version: 1.0\r\nMain-Class: com.ejemplo.App\r\n"),
	} {
		if _, err := buildCustomAgentFlag(raw, ""); err == nil {
			t.Fatalf("ruta %s (%q) no falló", name, raw)
		}
	}
	empty := filepath.Join(t.TempDir(), "vacio.jar")
	if f, err := os.Create(empty); err != nil {
		t.Fatalf("no se pudo crear el jar vacío: %v", err)
	} else if err := f.Close(); err != nil {
		t.Fatalf("no se pudo cerrar el jar vacío: %v", err)
	}
	if _, err := buildCustomAgentFlag(empty, ""); err == nil {
		t.Fatalf("jar vacío no falló")
	}
}

// El manifiesto se parsea con continuadas desplegadas (líneas que empiezan
// con espacio) y nombre de atributo insensible a mayúsculas.
func TestManifestHasPremain(t *testing.T) {
	valid := []string{
		"Manifest-Version: 1.0\nPremain-Class: com.ejemplo.Agente\n",
		"Manifest-Version: 1.0\r\nPremain-Class: com.ejemplo.Agente\r\n",
		"Manifest-Version: 1.0\npremain-class: com.ejemplo.Agente\n",
		"Manifest-Version: 1.0\nPremain-Class: com.ejemplo.Agen\n te\n",
	}
	for _, manifest := range valid {
		if !manifestHasPremain([]byte(manifest)) {
			t.Fatalf("manifiesto válido rechazado: %q", manifest)
		}
	}
	invalid := []string{
		"",
		"Manifest-Version: 1.0\nMain-Class: com.ejemplo.App\n",
		"Manifest-Version: 1.0\nPremain-Class: \n",
		"Manifest-Version: 1.0\nX-Premain-Class: com.ejemplo.Agente\n",
	}
	for _, manifest := range invalid {
		if manifestHasPremain([]byte(manifest)) {
			t.Fatalf("manifiesto inválido aceptado: %q", manifest)
		}
	}
}

// El log solo lleva la ruta, nunca los parámetros (pueden traer secretos).
func TestAgentPathForLog(t *testing.T) {
	jar := writeTempJar(t, "agente-*.jar")
	if got := agentPathForLog("-javaagent:" + jar + "=password=secreto"); got != jar {
		t.Fatalf("log del agente = %q, se esperaba solo la ruta", got)
	}
}
