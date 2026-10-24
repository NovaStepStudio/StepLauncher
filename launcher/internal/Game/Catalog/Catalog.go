// Paquete catalog: catálogo oficial cacheado en <workDir>/cache/json.
//
// Todo maven/manifiesto pasa por Go: se descarga, se cachea y luego se
// sirve desde el archivo descargado. Cada fuente declara su caducidad:
// caducada se redescarga, vigente ni toca la red.
//
// La única lista manual es DefaultSources (nombre, URL, tipo y TTL por
// fila, con las mismas URLs del resto del backend). Todo lo demás
// (descarga atómica, validación, caducidad, whitelist de lectura,
// precarga en paralelo) es genérico: añadir una fuente es añadir una fila.
package catalog

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"sync"
	"time"
)

// Tipos de validación del archivo descargado.
const (
	KindJSON = "json"
	KindXML  = "xml"
)

// Source es una fuente del catálogo: qué bajar, dónde guardarlo y cada
// cuánto caduca.
type Source struct {
	// Name es el nombre del archivo dentro de cache/json.
	Name string
	// URL oficial de la fuente.
	URL string
	// Kind es KindJSON o KindXML (validación al descargar).
	Kind string
	// TTL es la caducidad: pasado este tiempo se redescarga.
	TTL time.Duration
}

// DefaultSources son las fuentes oficiales (mismas URLs que los providers
// de modloaders y los manifests de Mojang que ya usa el backend).
var DefaultSources = []Source{
	{Name: "version_manifest_v2.json", URL: "https://piston-meta.mojang.com/mc/game/version_manifest_v2.json", Kind: KindJSON, TTL: 24 * time.Hour},
	{Name: "java-runtime-all.json", URL: "https://launchermeta.mojang.com/v1/products/java-runtime/2ec0cc96c44e5a76b9c8b7c39df7210883d12871/all.json", Kind: KindJSON, TTL: 48 * time.Hour},
	{Name: "forge-maven-metadata.json", URL: "https://files.minecraftforge.net/net/minecraftforge/forge/maven-metadata.json", Kind: KindJSON, TTL: 24 * time.Hour},
	{Name: "neoforge-maven-metadata.xml", URL: "https://maven.neoforged.net/releases/net/neoforged/neoforge/maven-metadata.xml", Kind: KindXML, TTL: 24 * time.Hour},
}

// Tope por archivo (el maven de Forge es gigantesco).
const maxSourceBytes = 64 << 20

// Paralelismo de la precarga (los mavens gigantes no se pisan entre sí).
const prefetchWorkers = 3

// Dir devuelve la carpeta del catálogo (<workDir>/cache/json).
func Dir(workDir string) string {
	return filepath.Join(workDir, "cache", "json")
}

// fileMeta sella cuándo se descargó un archivo (sidecar <nombre>.meta.json:
// los datos quedan en texto plano para servirse tal cual).
type fileMeta struct {
	FetchedAt time.Time `json:"fetchedAt"`
	TTL       string    `json:"ttl"`
}

// Store guarda el catálogo en un directorio.
type Store struct {
	mu     sync.Mutex
	dir    string
	client *http.Client
	logFn  func(format string, args ...interface{})
}

// NewStore crea el almacén (el cliente suele ser el del motor, con proxy).
func NewStore(dir string, client *http.Client, logFn func(format string, args ...interface{})) *Store {
	return &Store{dir: dir, client: client, logFn: logFn}
}

func (s *Store) logf(format string, args ...interface{}) {
	if s.logFn != nil {
		s.logFn("[Catalogo] "+format, args...)
	}
}

// find localiza una fuente por nombre (whitelist de lectura y precarga).
func find(sources []Source, name string) (Source, bool) {
	for _, src := range sources {
		if src.Name == name {
			return src, true
		}
	}
	return Source{}, false
}

// expired dice si un archivo caducó (ausente o sin sello = caducado).
func (s *Store) expired(src Source) bool {
	raw, err := os.ReadFile(filepath.Join(s.dir, src.Name+".meta.json"))
	if err != nil {
		return true
	}
	var meta fileMeta
	if err := json.Unmarshal(raw, &meta); err != nil {
		return true
	}
	ttl, err := time.ParseDuration(meta.TTL)
	if err != nil || ttl <= 0 {
		ttl = src.TTL
	}
	if _, err := os.Stat(filepath.Join(s.dir, src.Name)); err != nil {
		return true
	}
	return time.Since(meta.FetchedAt) > ttl
}

// EnsureFresh deja vigente un archivo (descarga solo si caducó).
func (s *Store) EnsureFresh(sources []Source, name string) error {
	src, ok := find(sources, name)
	if !ok {
		return fmt.Errorf("fuente de catálogo desconocida: %s", name)
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	if !s.expired(src) {
		return nil
	}
	return s.fetchLocked(src)
}

// PrefetchAll deja vigentes todas las fuentes en paralelo limitado.
// Best-effort: devuelve el estado por archivo y un fallo no bloquea al resto.
func (s *Store) PrefetchAll(sources []Source) map[string]string {
	status := make(map[string]string, len(sources))
	var mu sync.Mutex
	sem := make(chan struct{}, prefetchWorkers)
	var wg sync.WaitGroup
	for _, src := range sources {
		wg.Add(1)
		go func(src Source) {
			defer wg.Done()
			sem <- struct{}{}
			defer func() { <-sem }()
			s.mu.Lock()
			needs := s.expired(src)
			s.mu.Unlock()
			if !needs {
				mu.Lock()
				status[src.Name] = "ok"
				mu.Unlock()
				return
			}
			s.mu.Lock()
			err := s.fetchLocked(src)
			s.mu.Unlock()
			mu.Lock()
			if err != nil {
				s.logf("%s no actualizado: %v", src.Name, err)
				status[src.Name] = err.Error()
			} else {
				status[src.Name] = "ok"
			}
			mu.Unlock()
		}(src)
	}
	wg.Wait()
	return status
}

// Read devuelve el contenido cacheado de una fuente (whitelist por tabla).
// Falla si aún no está descargado para que se use la red directa.
func (s *Store) Read(sources []Source, name string) (string, error) {
	if _, ok := find(sources, name); !ok {
		return "", fmt.Errorf("archivo de catálogo desconocido: %s", name)
	}
	data, err := os.ReadFile(filepath.Join(s.dir, name))
	if err != nil {
		return "", fmt.Errorf("aún no cacheado (%s): %w", name, err)
	}
	return string(data), nil
}

// fetchLocked descarga una fuente y la guarda de forma atómica (temporal +
// renombrado). Solo pisa la copia anterior si lo nuevo llega completo,
// válido y con su sello. Asume el mutex del Store tomado.
func (s *Store) fetchLocked(src Source) error {
	client := s.client
	if client == nil {
		client = http.DefaultClient
	}
	resp, err := client.Get(src.URL)
	if err != nil {
		return fmt.Errorf("descarga: %w", err)
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return fmt.Errorf("HTTP %d", resp.StatusCode)
	}
	raw, err := io.ReadAll(io.LimitReader(resp.Body, maxSourceBytes+1))
	if err != nil {
		return fmt.Errorf("lectura: %w", err)
	}
	if len(raw) > maxSourceBytes {
		return fmt.Errorf("demasiado grande (>%dMB)", maxSourceBytes>>20)
	}
	if len(bytes.TrimSpace(raw)) == 0 {
		return fmt.Errorf("respuesta vacía")
	}
	switch src.Kind {
	case KindJSON:
		if !json.Valid(raw) {
			return fmt.Errorf("JSON inválido")
		}
	case KindXML:
		if !bytes.Contains(raw, []byte("<metadata")) {
			return fmt.Errorf("XML inválido")
		}
	default:
		return fmt.Errorf("tipo desconocido: %s", src.Kind)
	}
	if err := os.MkdirAll(s.dir, 0755); err != nil {
		return fmt.Errorf("carpeta: %w", err)
	}
	tmp, err := os.CreateTemp(s.dir, src.Name+".*.tmp")
	if err != nil {
		return fmt.Errorf("temporal: %w", err)
	}
	tmpName := tmp.Name()
	if _, err := tmp.Write(append(raw, '\n')); err != nil {
		tmp.Close()
		os.Remove(tmpName)
		return fmt.Errorf("escritura: %w", err)
	}
	if err := tmp.Close(); err != nil {
		os.Remove(tmpName)
		return fmt.Errorf("cierre: %w", err)
	}
	if err := os.Rename(tmpName, filepath.Join(s.dir, src.Name)); err != nil {
		os.Remove(tmpName)
		return fmt.Errorf("renombrado: %w", err)
	}
	meta, _ := json.Marshal(fileMeta{FetchedAt: time.Now(), TTL: src.TTL.String()})
	if err := os.WriteFile(filepath.Join(s.dir, src.Name+".meta.json"), append(meta, '\n'), 0644); err != nil {
		return fmt.Errorf("sello: %w", err)
	}
	return nil
}
