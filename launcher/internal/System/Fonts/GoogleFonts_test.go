// Pruebas de Google Fonts: los helpers puros siempre y la red solo con
// `go test -short` saltado (para que CI sin internet no rompa).
package fonts

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

// El nombre de archivo sale limpio y acotado.
func TestSafeFileName(t *testing.T) {
	cases := map[string]string{
		"Roboto":           "Roboto",
		"Noto Sans JP":     "Noto-Sans-JP",
		"A/B:C":            "ABC",
		"  ":               "font",
		"Playfair Display": "Playfair-Display",
	}
	for family, want := range cases {
		if got := safeFileName(family); got != want {
			t.Errorf("safeFileName(%q) = %q, se esperaba %q", family, got, want)
		}
	}
	if got := safeFileName(strings.Repeat("a", 120)); len(got) > 60 {
		t.Errorf("safeFileName no acota el largo: %d", len(got))
	}
}

// La URL del woff2 se saca del CSS de Google (prefiere el subconjunto latin).
func TestWoff2URL(t *testing.T) {
	css := `/* cyrillic */
@font-face {
  font-family: 'Roboto';
  font-style: normal;
  src: url(https://fonts.gstatic.com/s/roboto/v30/cyr.woff2) format('woff2');
}
/* latin-ext */
@font-face {
  src: url(https://fonts.gstatic.com/s/roboto/v30/latin-ext.woff2) format('woff2');
}
/* latin */
@font-face {
  src: url(https://fonts.gstatic.com/s/roboto/v30/latin.woff2) format('woff2');
}`
	if got := woff2URL(css); got != "https://fonts.gstatic.com/s/roboto/v30/latin.woff2" {
		t.Errorf("woff2URL = %q, se esperaba el subconjunto latin", got)
	}
	sinLatin := `/* greek */
@font-face { src: url(https://fonts.gstatic.com/s/x/g.woff2) format('woff2'); }`
	if got := woff2URL(sinLatin); got != "https://fonts.gstatic.com/s/x/g.woff2" {
		t.Errorf("woff2URL sin latin = %q", got)
	}
	if got := woff2URL("sin nada"); got != "" {
		t.Errorf("woff2URL con CSS vacío = %q, se esperaba vacío", got)
	}
}

// Búsqueda en el catálogo real de Google (requiere internet).
func TestSearchFamiliesOnline(t *testing.T) {
	if testing.Short() {
		t.Skip("prueba de red omitida en modo corto")
	}
	found, err := SearchFamilies("roboto", 8)
	if err != nil {
		t.Fatalf("SearchFamilies: %v", err)
	}
	if len(found) == 0 {
		t.Fatal("SearchFamilies no devolvió nada para «roboto»")
	}
	if !strings.Contains(strings.ToLower(found[0].Family), "roboto") {
		t.Errorf("primer resultado inesperado: %q", found[0].Family)
	}
	if empty, err := SearchFamilies("  ", 8); err != nil || len(empty) != 0 {
		t.Errorf("búsqueda vacía = %v, %v", empty, err)
	}
}

// Descarga real de una familia y guardado en el directorio destino (variable).
func TestImportFamilyOnline(t *testing.T) {
	if testing.Short() {
		t.Skip("prueba de red omitida en modo corto")
	}
	checkImported(t, "Roboto")
}

// Las familias sin eje de peso (estáticas) también se importan: el pedido
// con wght@100..900 falla y se repite el simple.
func TestImportStaticFamilyOnline(t *testing.T) {
	if testing.Short() {
		t.Skip("prueba de red omitida en modo corto")
	}
	checkImported(t, "Abril Fatface")
}

// checkImported baja la familia a un directorio temporal y valida el archivo.
func checkImported(t *testing.T, family string) {
	t.Helper()
	dir := t.TempDir()
	file, err := ImportFamily(family, dir)
	if err != nil {
		t.Fatalf("ImportFamily(%q): %v", family, err)
	}
	data, err := os.ReadFile(filepath.Join(dir, file))
	if err != nil {
		t.Fatalf("no se pudo leer el archivo descargado: %v", err)
	}
	if len(data) < 4 || string(data[:4]) != "wOF2" {
		t.Errorf("el archivo descargado de %q no parece un woff2 (%d bytes)", family, len(data))
	}
}
