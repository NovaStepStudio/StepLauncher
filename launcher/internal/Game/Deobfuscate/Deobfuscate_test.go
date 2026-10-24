package deobfuscate

import (
	"archive/zip"
	"os"
	"path/filepath"
	"testing"
)

// TestDetectObfuscationCovers verifica la heurística con jars sintéticos:
// un jar con muchas clases net/minecraft/ se considera limpio y uno con
// clases en la raíz se considera ofuscado.
func TestDetectObfuscationCovers(t *testing.T) {
	dir := t.TempDir()

	limpio := filepath.Join(dir, "limpio.jar")
	writeZip(t, limpio, func(add func(name string)) {
		for i := 0; i < 500; i++ {
			add("net/minecraft/clase" + itoa(i) + ".class")
		}
	})
	obf, official, err := DetectObfuscation(limpio)
	if err != nil {
		t.Fatal(err)
	}
	if obf {
		t.Fatalf("un jar con 500 clases net/minecraft no debe verse ofuscado")
	}
	if official != 500 {
		t.Fatalf("clases oficiales: %d (esperado 500)", official)
	}

	ofuscado := filepath.Join(dir, "ofuscado.jar")
	writeZip(t, ofuscado, func(add func(name string)) {
		add("ave.class")
		add("net/minecraft/client/Minecraft.class")
	})
	obf, official, err = DetectObfuscation(ofuscado)
	if err != nil {
		t.Fatal(err)
	}
	if !obf {
		t.Fatalf("un jar con clases en la raíz debe verse ofuscado")
	}
	if official != 1 {
		t.Fatalf("clases oficiales: %d (esperado 1)", official)
	}
}

// TestZipDirectoryRoundTrip comprueba que el empaquetado de un directorio
// produce un jar legible con las rutas internas correctas y el manifiesto
// en cabeza.
func TestZipDirectoryRoundTrip(t *testing.T) {
	dir := t.TempDir()
	src := filepath.Join(dir, "src")
	if err := os.MkdirAll(filepath.Join(src, "net", "minecraft"), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.MkdirAll(filepath.Join(src, "META-INF"), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(src, "META-INF", "MANIFEST.MF"), []byte("Manifest-Version: 1.0\n"), 0o644); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(src, "net", "minecraft", "Minecraft.class"), []byte("clase"), 0o644); err != nil {
		t.Fatal(err)
	}

	dest := filepath.Join(dir, "salida.jar")
	if err := zipDirectory(src, dest); err != nil {
		t.Fatal(err)
	}
	zr, err := zip.OpenReader(dest)
	if err != nil {
		t.Fatal(err)
	}
	defer zr.Close()
	if len(zr.File) != 2 {
		t.Fatalf("entradas: %d (esperado 2)", len(zr.File))
	}
	if zr.File[0].Name != "META-INF/MANIFEST.MF" {
		t.Fatalf("la primera entrada debe ser el manifiesto, es %q", zr.File[0].Name)
	}
	found := false
	for _, f := range zr.File {
		if f.Name == "net/minecraft/Minecraft.class" {
			found = true
		}
	}
	if !found {
		t.Fatalf("falta la clase en el jar")
	}
}

// TestRemappedJarName comprueba el nombre del jar desofuscado.
func TestRemappedJarName(t *testing.T) {
	if got := RemappedJarName("1.8.9"); got != "1.8.9-remapped.jar" {
		t.Fatalf("nombre inesperado: %s", got)
	}
}

// writeZip crea un zip con las entradas que indique la función.
func writeZip(t *testing.T, path string, fill func(add func(name string))) {
	t.Helper()
	f, err := os.Create(path)
	if err != nil {
		t.Fatal(err)
	}
	defer f.Close()
	zw := zip.NewWriter(f)
	fill(func(name string) {
		w, err := zw.Create(name)
		if err != nil {
			t.Fatal(err)
		}
		if _, err := w.Write([]byte("x")); err != nil {
			t.Fatal(err)
		}
	})
	if err := zw.Close(); err != nil {
		t.Fatal(err)
	}
}

// itoa convierte un entero en texto (evita depender de strconv en el test).
func itoa(n int) string {
	if n == 0 {
		return "0"
	}
	var b []byte
	for n > 0 {
		b = append([]byte{byte('0' + n%10)}, b...)
		n /= 10
	}
	return string(b)
}
