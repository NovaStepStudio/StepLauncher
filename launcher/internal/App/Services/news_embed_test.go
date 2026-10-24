package services

import (
	"os"
	"testing"
)

// El embed de News/ lo inyecta main.go. Esta prueba simula esa inyeccion
// leyendo la carpeta real del repo, para comprobar que una ruta de news.json
// (con prefijo "News/") se resuelve contra el archivo de verdad.
func TestReadLocalNewsTextResuelve(t *testing.T) {
	repo, err := os.Getwd()
	if err != nil {
		t.Fatalf("no se pudo obtener el directorio de trabajo: %v", err)
	}
	// internal/App/Services -> raíz del launcher (../../../).
	root := repo + "/../../.."
	SetLocalNewsFS(os.DirFS(root))

	if !HasLocalNews() {
		t.Fatal("HasLocalNews() es false tras inyectar el FS")
	}

	// 1) El índice, tal cual viene en index.json.
	index, err := (&SystemService{}).ReadLocalNewsText("index.json")
	if err != nil {
		t.Fatalf("index.json: %v", err)
	}
	if !contains(index, `"version": "2.6.0"`) && !contains(index, `"version":"2.6.0"`) {
		t.Fatalf("index.json no lista la 2.6.0:\n%s", index)
	}

	// 2) El changelog con el prefijo "News/" que trae el news.json: esta es la
	//    ruta que fallaba con "News/News/...".
	const changelog = "News/StepLauncher-2.6.0/StepLauncher-2.6.0.md"
	doc, err := (&SystemService{}).ReadLocalNewsText(changelog)
	if err != nil {
		t.Fatalf("changelog %q: %v", changelog, err)
	}
	if !contains(doc, "StepLauncher 2.6.0") {
		t.Fatalf("el changelog no trae el titulo de la version:\n%.200s", doc)
	}

	// 3) El banner, que vuelve como data URI.
	banner, err := (&SystemService{}).ReadLocalNewsImage("News/StepLauncher-2.6.0/Banner.png")
	if err != nil {
		t.Fatalf("Banner.png: %v", err)
	}
	if len(banner) < 1000 || !contains(banner, "data:image/png;base64,") {
		t.Fatalf("el banner no es un data URI PNG (%d bytes)", len(banner))
	}

	// 4) Nada fuera de la carpeta.
	if _, err := (&SystemService{}).ReadLocalNewsText("../go.mod"); err == nil {
		t.Fatal("se pudo leer un archivo fuera de News/")
	}
}

func contains(haystack, needle string) bool {
	return len(haystack) >= len(needle) && indexOf(haystack, needle) >= 0
}

func indexOf(haystack, needle string) int {
	for i := 0; i+len(needle) <= len(haystack); i++ {
		if haystack[i:i+len(needle)] == needle {
			return i
		}
	}
	return -1
}
