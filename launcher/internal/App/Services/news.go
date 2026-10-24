package services

import (
	"encoding/base64"
	"errors"
	"io/fs"
	"path"
	"strings"
)

// Contenido de `launcher/News/` embebido en el binario (lo inyecta main.go
// con //go:embed). Es la copia local de las noticias del launcher: el frontend
// la lee por bindings para que funcione sin red y sin servidor de desarrollo.
//
// En la app compilada es la única fuente disponible (la ventana se sirve desde
// el dist embebido, no desde el vite dev server). En el navegador de
// desarrollo la sirve vite en /news-local/ y este lector no hace falta.
var localNewsFS fs.FS

// newsFSReady dice si el embed de News/ está disponible.
var newsFSReady bool

// SetLocalNewsFS inyecta el embed de `launcher/News/` (lo llama main.go).
func SetLocalNewsFS(fsys fs.FS) {
	localNewsFS = fsys
	newsFSReady = fsys != nil
}

// HasLocalNews indica si el launcher trae la carpeta News/ embebida.
func HasLocalNews() bool {
	return newsFSReady
}

// cleanNewsRel sanea la ruta dentro de News/: sin rutas absolutas, sin ".."
// y solo archivos de la carpeta. Devuelve la ruta limpia o error.
// Admite tanto "StepLauncher-2.6.0/news.json" como "News/StepLauncher-2.6.0/
// news.json" (los news.json guardan la ruta con el prefijo, heredado del
// bucket): el prefijo se quita para no acabar en News/News/….
func cleanNewsRel(rel string) (string, error) {
	clean := strings.TrimSpace(rel)
	clean = strings.ReplaceAll(clean, "\\", "/")
	clean = strings.TrimPrefix(clean, "./")
	if clean == "" {
		return "", errors.New("ruta vacía")
	}
	if strings.HasPrefix(clean, "/") {
		return "", errors.New("ruta no permitida")
	}
	// path.Clean resuelve los ".." y los "//"; si se sale de la carpeta,
	// empezaría por "../" (o quedaría en "."), y aquí se rechaza.
	clean = path.Clean(clean)
	if clean == "." || clean == ".." || strings.HasPrefix(clean, "../") {
		return "", errors.New("ruta no permitida")
	}
	// Quita el prefijo News/ si viene (idempotente: solo una vez).
	if strings.HasPrefix(clean, "News/") {
		clean = strings.TrimPrefix(clean, "News/")
	}
	if clean == "" {
		return "", errors.New("ruta vacía")
	}
	return clean, nil
}

// ReadLocalNewsText devuelve el texto de un archivo de News/ (index.json,
// news.json y los changelogs en Markdown).
func (s *SystemService) ReadLocalNewsText(rel string) (string, error) {
	if !newsFSReady {
		return "", errors.New("noticias locales no disponibles")
	}
	clean, err := cleanNewsRel(rel)
	if err != nil {
		return "", err
	}
	data, err := fs.ReadFile(localNewsFS, path.Join("News", clean))
	if err != nil {
		return "", err
	}
	return string(data), nil
}

// ReadLocalNewsImage devuelve un archivo de imagen de News/ (los banners de
// versión) como data URI lista para un <img src>.
func (s *SystemService) ReadLocalNewsImage(rel string) (string, error) {
	if !newsFSReady {
		return "", errors.New("noticias locales no disponibles")
	}
	clean, err := cleanNewsRel(rel)
	if err != nil {
		return "", err
	}
	data, err := fs.ReadFile(localNewsFS, path.Join("News", clean))
	if err != nil {
		return "", err
	}
	mime := "image/png"
	switch strings.ToLower(path.Ext(clean)) {
	case ".webp":
		mime = "image/webp"
	case ".jpg", ".jpeg":
		mime = "image/jpeg"
	case ".svg":
		mime = "image/svg+xml"
	}
	return "data:" + mime + ";base64," + base64.StdEncoding.EncodeToString(data), nil
}
