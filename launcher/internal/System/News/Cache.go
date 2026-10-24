// Paquete news: noticias oficiales de Mojang con caché local y caducidad.
// Guarda los JSON en <WorkDir>/cache/mojang y las 10 primeras imágenes de
// cada feed en <WorkDir>/cache/mojang/images, referenciadas desde los JSON.
// La infraestructura común (rutas, TTL, HTTP, imágenes, eventos) vive aquí;
// los feeds concretos viven en MojangNews.go y MinecraftJavaPatch.go.
package news

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"

	"StepLauncher/internal/Config/Version"
	"StepLauncher/internal/Game/Downloads"
)

const (
	// Base oficial del contenido del launcher de Mojang.
	MojangBaseURL = "https://launchercontent.mojang.com"
	// Feed de noticias destacadas (el widget muestra la primera entrada).
	MojangNewsURL = MojangBaseURL + "/v2/news.json"
	// Feed de notas de parche de Java.
	JavaPatchURL = MojangBaseURL + "/v2/javaPatchNotes.json"

	// CacheTTL es la caducidad de cada JSON descargado: pasado este tiempo
	// se vuelve a descargar solo (o antes si se pide refresco forzado).
	CacheTTL = 6 * time.Hour

	// MaxCachedImages limita las imágenes locales por feed (las 10 primeras
	// que aparecen en el JSON, en orden).
	MaxCachedImages = 10

	requestTimeout = 20 * time.Second
	maxFeedBytes   = 8 * 1024 * 1024
	maxImageBytes  = 8 * 1024 * 1024
)

// Cliente directo del launcher (sin proxy del sistema ni HTTP/2).
var httpClient = &http.Client{Transport: downloads.DefaultTransport.Clone(), Timeout: 25 * time.Second}

// EventHandler recibe eventos del backend hacia el frontend.
type EventHandler func(eventType string, data []byte)

// Manager conserva la caché de Mojang en disco y emite eventos.
type Manager struct {
	// mu protege solo el callback de eventos (nunca se mantiene en I/O).
	mu sync.Mutex
	// fetchMu serializa las descargas para no bajar el mismo feed dos veces.
	fetchMu   sync.Mutex
	rootDir   string
	cacheDir  string
	imagesDir string
	eventCb   EventHandler
	logFn     func(format string, args ...interface{})
}

// CacheStatus describe el estado de la caché para la UI (bindings).
type CacheStatus struct {
	NewsCached     bool   `json:"newsCached"`
	NewsExpiresAt  string `json:"newsExpiresAt"`
	NewsExpired    bool   `json:"newsExpired"`
	PatchCached    bool   `json:"patchCached"`
	PatchExpiresAt string `json:"patchExpiresAt"`
	PatchExpired   bool   `json:"patchExpired"`
	ImagesCached   int    `json:"imagesCached"`
}

// RefreshSummary resume un refresco de ambos feeds (bindings).
type RefreshSummary struct {
	NewsOK     bool   `json:"newsOk"`
	NewsError  string `json:"newsError"`
	PatchOK    bool   `json:"patchOk"`
	PatchError string `json:"patchError"`
	FromCache  bool   `json:"fromCache"`
}

// NewManager crea el gestor con raíz en el WorkDir del launcher.
func NewManager(rootDir string, logFn func(format string, args ...interface{})) *Manager {
	cacheDir := filepath.Join(rootDir, "cache", "mojang")
	return &Manager{
		rootDir:   rootDir,
		cacheDir:  cacheDir,
		imagesDir: filepath.Join(cacheDir, "images"),
		logFn:     logFn,
	}
}

// SetEventCallback registra el emisor de eventos (sin bloquear I/O).
func (m *Manager) SetEventCallback(cb EventHandler) {
	m.mu.Lock()
	m.eventCb = cb
	m.mu.Unlock()
}

func (m *Manager) logf(format string, args ...interface{}) {
	if m.logFn != nil {
		m.logFn("[Mojang] "+format, args...)
	}
}

func (m *Manager) emit(eventType string, payload interface{}) {
	data, err := json.Marshal(payload)
	if err != nil {
		return
	}
	m.mu.Lock()
	cb := m.eventCb
	m.mu.Unlock()
	if cb != nil {
		cb(eventType, data)
	}
}

// ensureDirs crea cache/mojang e images si faltan.
func (m *Manager) ensureDirs() error {
	if err := os.MkdirAll(m.imagesDir, 0755); err != nil {
		return err
	}
	return nil
}

// newsCacheFile es el JSON de noticias con su caducidad incluida.
func (m *Manager) newsCacheFile() string {
	return filepath.Join(m.cacheDir, "mojang_news.json")
}

// patchCacheFile es el JSON de parches de Java con su caducidad incluida.
func (m *Manager) patchCacheFile() string {
	return filepath.Join(m.cacheDir, "java_patch_notes.json")
}

// fetchBytes descarga con timeout y tope de tamaño.
func (m *Manager) fetchBytes(url string, maxBody int64) ([]byte, error) {
	ctx, cancel := context.WithTimeout(context.Background(), requestTimeout)
	defer cancel()
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, url, nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("User-Agent", "StepLauncher/"+version.AppVersion)
	resp, err := httpClient.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("respuesta %s", resp.Status)
	}
	return io.ReadAll(io.LimitReader(resp.Body, maxBody))
}

// resolveImageURL convierte "/v2/images/..." en URL absoluta de Mojang.
func resolveImageURL(raw string) string {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" {
		return ""
	}
	if strings.HasPrefix(trimmed, "http://") || strings.HasPrefix(trimmed, "https://") {
		return trimmed
	}
	if strings.HasPrefix(trimmed, "/") {
		return MojangBaseURL + trimmed
	}
	return trimmed
}

// imageFileName genera un nombre estable por URL (sha256 + extensión real).
func imageFileName(remoteURL string) string {
	sum := sha256.Sum256([]byte(remoteURL))
	name := hex.EncodeToString(sum[:])[:32]
	ext := strings.ToLower(filepath.Ext(strings.Split(remoteURL, "?")[0]))
	switch ext {
	case ".jpg", ".jpeg", ".png", ".webp", ".gif", ".bmp":
	default:
		ext = ".jpg"
	}
	return name + ext
}

// downloadImage baja una imagen si no está en disco y devuelve su ruta
// relativa al WorkDir (p. ej. "cache/mojang/images/ab12.jpg").
func (m *Manager) downloadImage(remoteURL string) (string, error) {
	if strings.TrimSpace(remoteURL) == "" {
		return "", fmt.Errorf("url vacía")
	}
	if err := m.ensureDirs(); err != nil {
		return "", err
	}
	dest := filepath.Join(m.imagesDir, imageFileName(remoteURL))
	if info, err := os.Stat(dest); err == nil && info.Mode().IsRegular() && info.Size() > 0 {
		rel, _ := filepath.Rel(m.rootDir, dest)
		return filepath.ToSlash(rel), nil
	}
	raw, err := m.fetchBytes(remoteURL, maxImageBytes)
	if err != nil {
		return "", err
	}
	if len(raw) == 0 {
		return "", fmt.Errorf("imagen vacía")
	}
	tmp, err := os.CreateTemp(m.imagesDir, ".img-*")
	if err != nil {
		return "", err
	}
	tmpPath := tmp.Name()
	if _, err := tmp.Write(raw); err != nil {
		tmp.Close()
		os.Remove(tmpPath)
		return "", err
	}
	if err := tmp.Close(); err != nil {
		os.Remove(tmpPath)
		return "", err
	}
	if err := os.Rename(tmpPath, dest); err != nil {
		os.Remove(tmpPath)
		return "", err
	}
	rel, _ := filepath.Rel(m.rootDir, dest)
	return filepath.ToSlash(rel), nil
}

// writeJSONAtomico guarda un JSON de forma atómica (temporal + rename).
func writeJSONAtomico(path string, value interface{}) error {
	if dir := filepath.Dir(path); dir != "" {
		if err := os.MkdirAll(dir, 0755); err != nil {
			return err
		}
	}
	raw, err := json.MarshalIndent(value, "", "  ")
	if err != nil {
		return err
	}
	tmp, err := os.CreateTemp(filepath.Dir(path), ".tmp-*")
	if err != nil {
		return err
	}
	tmpPath := tmp.Name()
	if _, err := tmp.Write(raw); err != nil {
		tmp.Close()
		os.Remove(tmpPath)
		return err
	}
	if err := tmp.Close(); err != nil {
		os.Remove(tmpPath)
		return err
	}
	if err := os.Rename(tmpPath, path); err != nil {
		os.Remove(tmpPath)
		return err
	}
	return nil
}

// CacheStatus informa si cada JSON existe, cuándo caduca y cuántas imágenes hay.
func (m *Manager) CacheStatus() CacheStatus {
	now := time.Now()
	out := CacheStatus{}
	if env, ok := m.loadNewsEnvelope(); ok {
		out.NewsCached = true
		out.NewsExpiresAt = env.ExpiresAt.Format(time.RFC3339)
		out.NewsExpired = now.After(env.ExpiresAt)
	}
	if env, ok := m.loadPatchEnvelope(); ok {
		out.PatchCached = true
		out.PatchExpiresAt = env.ExpiresAt.Format(time.RFC3339)
		out.PatchExpired = now.After(env.ExpiresAt)
	}
	if entries, err := os.ReadDir(m.imagesDir); err == nil {
		for _, e := range entries {
			if !e.IsDir() {
				out.ImagesCached++
			}
		}
	}
	return out
}

// ClearMojangCache borra los JSON (las imágenes se conservan para no
// re-descargarlas si el feed vuelve a pedirlas).
func (m *Manager) ClearMojangCache() error {
	var firstErr error
	for _, path := range []string{m.newsCacheFile(), m.patchCacheFile()} {
		if err := os.Remove(path); err != nil && !os.IsNotExist(err) {
			if firstErr == nil {
				firstErr = err
			}
		}
	}
	return firstErr
}
