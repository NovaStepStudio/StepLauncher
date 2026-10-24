// Google Fonts: búsqueda de familias por texto e importación de una familia
// al launcher. La búsqueda usa el catálogo público que usa la propia web de
// Google Fonts (fonts.google.com/metadata/fonts) y la importación baja el
// archivo woff2 desde fonts.googleapis.com (css2), sin claves de API.
//
// El catálogo se cachea en memoria un rato (no se vuelve a pedir por cada
// tecla) y el archivo descargado se guarda en launcher/fonts, que es donde el
// gestor de assets ya guarda las tipografías importadas a mano.
// Identificadores en inglés; comentarios y textos en español.
package fonts

import (
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"sync"
	"time"
)

const (
	// catalogURL es el catálogo público de Google Fonts (el mismo que consume
	// la web para su buscador).
	catalogURL = "https://fonts.google.com/metadata/fonts"
	// cssURL entrega el CSS con la URL exacta del woff2 de una familia. Se pide
	// primero el eje de peso completo (una sola fuente variable) y, si la
	// familia no lo tiene (Google contesta 400), se repite sin él.
	cssURL      = "https://fonts.googleapis.com/css2?family=%s:wght@100..900&display=swap"
	cssURLPlain = "https://fonts.googleapis.com/css2?family=%s&display=swap"
	// browserUA hace que Google devuelva woff2 (con un UA viejo devuelve ttf).
	browserUA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36"
	// catalogTTL es lo que aguanta el catálogo en memoria.
	catalogTTL = 30 * time.Minute
	// maxFontBytes corta una descarga descomunada (un woff2 ocupa menos de 1 MB).
	maxFontBytes = 8 << 20
)

// Family es una familia del catálogo con lo que la UI necesita.
type Family struct {
	Family   string   `json:"family"`
	Category string   `json:"category,omitempty"`
	Variants []string `json:"variants,omitempty"`
}

// catalogFamily es una entrada del catálogo tal como lo sirve Google.
type catalogFamily struct {
	Family   string   `json:"family"`
	Category string   `json:"category"`
	Variants []string `json:"variants"`
}

// catalog es la envoltura del JSON del catálogo.
type catalog struct {
	FamilyMetadataList []catalogFamily `json:"familyMetadataList"`
	Popularity         []string        `json:"popularity"`
}

var (
	catalogMu     sync.Mutex
	catalogLoaded []Family
	catalogAt     time.Time
	catalogRank   map[string]int
)

// httpClient propio: el de red del motor no está disponible aquí y este solo
// habla con Google (nunca con destinos del usuario).
var httpClient = &http.Client{Timeout: 15 * time.Second}

// LoadCatalog baja (o reutiliza de caché) el catálogo de Google Fonts.
func LoadCatalog() ([]Family, error) {
	catalogMu.Lock()
	if len(catalogLoaded) > 0 && time.Since(catalogAt) < catalogTTL {
		out := make([]Family, len(catalogLoaded))
		copy(out, catalogLoaded)
		catalogMu.Unlock()
		return out, nil
	}
	catalogMu.Unlock()

	req, err := http.NewRequest(http.MethodGet, catalogURL, nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("User-Agent", browserUA)
	req.Header.Set("Accept", "application/json")
	resp, err := httpClient.Do(req)
	if err != nil {
		return nil, fmt.Errorf("no se pudo contactar con Google Fonts: %w", err)
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("Google Fonts respondió %d", resp.StatusCode)
	}
	body, err := io.ReadAll(io.LimitReader(resp.Body, 8<<20))
	if err != nil {
		return nil, err
	}
	var parsed catalog
	if err := json.Unmarshal(body, &parsed); err != nil {
		return nil, fmt.Errorf("catálogo de Google Fonts ilegible: %w", err)
	}
	families := make([]Family, 0, len(parsed.FamilyMetadataList))
	for _, entry := range parsed.FamilyMetadataList {
		name := strings.TrimSpace(entry.Family)
		if name == "" {
			continue
		}
		families = append(families, Family{Family: name, Category: entry.Category, Variants: entry.Variants})
	}
	rank := make(map[string]int, len(parsed.Popularity))
	for i, name := range parsed.Popularity {
		rank[name] = i
	}

	catalogMu.Lock()
	catalogLoaded = families
	catalogRank = rank
	catalogAt = time.Now()
	catalogMu.Unlock()
	return families, nil
}

// SearchFamilies busca familias por texto (sin resultados si va vacío).
// Primero las que empiezan por lo buscado y, a igualdad, las más populares.
func SearchFamilies(query string, limit int) ([]Family, error) {
	text := strings.ToLower(strings.TrimSpace(query))
	if text == "" {
		return []Family{}, nil
	}
	if limit <= 0 || limit > 40 {
		limit = 16
	}
	families, err := LoadCatalog()
	if err != nil {
		return nil, err
	}
	catalogMu.Lock()
	rank := catalogRank
	catalogMu.Unlock()

	found := make([]Family, 0, limit)
	for _, entry := range families {
		if !strings.Contains(strings.ToLower(entry.Family), text) {
			continue
		}
		found = append(found, entry)
	}
	sort.SliceStable(found, func(i, j int) bool {
		li := strings.HasPrefix(strings.ToLower(found[i].Family), text)
		lj := strings.HasPrefix(strings.ToLower(found[j].Family), text)
		if li != lj {
			return li
		}
		ri, okI := rank[found[i].Family]
		rj, okJ := rank[found[j].Family]
		if okI != okJ {
			return okI
		}
		if okI && ri != rj {
			return ri < rj
		}
		return found[i].Family < found[j].Family
	})
	if len(found) > limit {
		found = found[:limit]
	}
	return found, nil
}

// ImportFamily descarga la familia de Google Fonts en destDir y devuelve el
// nombre del archivo guardado (para registrarlo como tipografía importada).
func ImportFamily(family, destDir string) (string, error) {
	name := strings.TrimSpace(family)
	if name == "" {
		return "", fmt.Errorf("familia vacía")
	}
	css, err := fetchCSS(name)
	if err != nil {
		return "", err
	}
	remote := woff2URL(css)
	if remote == "" {
		return "", fmt.Errorf("Google Fonts no devolvió un archivo para «%s»", name)
	}
	data, err := download(remote)
	if err != nil {
		return "", err
	}
	if err := os.MkdirAll(destDir, 0755); err != nil {
		return "", err
	}
	file := safeFileName(name) + ".woff2"
	if err := os.WriteFile(filepath.Join(destDir, file), data, 0644); err != nil {
		return "", err
	}
	return file, nil
}

// fetchCSS pide a Google el CSS de la familia (sin claves de API). Primero
// intenta el eje de peso completo y, si la familia es estática, repite la
// petición simple.
func fetchCSS(family string) (string, error) {
	css, err := fetchCSSFrom(fmt.Sprintf(cssURL, url.QueryEscape(family)))
	if err == nil {
		return css, nil
	}
	return fetchCSSFrom(fmt.Sprintf(cssURLPlain, url.QueryEscape(family)))
}

// fetchCSSFrom hace la petición y devuelve el cuerpo (o el error).
func fetchCSSFrom(endpoint string) (string, error) {
	req, err := http.NewRequest(http.MethodGet, endpoint, nil)
	if err != nil {
		return "", err
	}
	req.Header.Set("User-Agent", browserUA)
	resp, err := httpClient.Do(req)
	if err != nil {
		return "", fmt.Errorf("no se pudo contactar con Google Fonts: %w", err)
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return "", fmt.Errorf("Google Fonts respondió %d al pedir %s", resp.StatusCode, endpoint)
	}
	body, err := io.ReadAll(io.LimitReader(resp.Body, 1<<20))
	if err != nil {
		return "", err
	}
	return string(body), nil
}

// woff2URL saca del CSS de Google la URL del woff2. Prefiere el subconjunto
// latin (el que cubre español y textos normales) y, si noviniera, se queda con
// el último woff2 que aparezca.
func woff2URL(css string) string {
	latin := ""
	last := ""
	// Cada bloque del CSS va precedido de un comentario con el subconjunto
	// (/* latin */), así que se Trocea por ahí para saber cuál es cuál.
	for _, chunk := range strings.Split(css, "/*") {
		subset := ""
		if end := strings.Index(chunk, "*/"); end >= 0 {
			subset = strings.TrimSpace(chunk[:end])
		}
		for _, part := range strings.Split(chunk, "url(") {
			stop := strings.IndexAny(part, ")'\" ")
			if stop < 0 {
				continue
			}
			candidate := strings.TrimSpace(part[:stop])
			if !strings.HasSuffix(candidate, ".woff2") {
				continue
			}
			last = candidate
			if subset == "latin" {
				latin = candidate
			}
		}
	}
	if latin != "" {
		return latin
	}
	return last
}

// download baja el archivo con un tope de tamaño.
func download(remote string) ([]byte, error) {
	req, err := http.NewRequest(http.MethodGet, remote, nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("User-Agent", browserUA)
	resp, err := httpClient.Do(req)
	if err != nil {
		return nil, fmt.Errorf("no se pudo descargar la tipografía: %w", err)
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("la descarga respondió %d", resp.StatusCode)
	}
	data, err := io.ReadAll(io.LimitReader(resp.Body, maxFontBytes))
	if err != nil {
		return nil, err
	}
	if len(data) == 0 {
		return nil, fmt.Errorf("la tipografía llegó vacía")
	}
	return data, nil
}

// safeFileName deja un nombre de archivo válido a partir de la familia.
func safeFileName(family string) string {
	var b strings.Builder
	for _, r := range family {
		switch {
		case r >= 'a' && r <= 'z', r >= 'A' && r <= 'Z', r >= '0' && r <= '9':
			b.WriteRune(r)
		case r == ' ', r == '-', r == '_':
			b.WriteRune('-')
		}
	}
	clean := strings.Trim(b.String(), "-")
	if clean == "" {
		clean = "font"
	}
	if len(clean) > 60 {
		clean = clean[:60]
	}
	return clean
}
