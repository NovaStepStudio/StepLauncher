// Feed de parches de Java (https://launchercontent.mojang.com/v2/javaPatchNotes.json).
// Se guarda en cache/mojang/java_patch_notes.json con su fecha de caducidad,
// y las 10 primeras imágenes en cache/mojang/images, referenciadas en cada
// entrada (LocalImage).
package news

import (
	"encoding/json"
	"fmt"
	"os"
	"time"
)

// JavaPatchImage es la imagen de una nota de parche.
type JavaPatchImage struct {
	Title string `json:"title"`
	URL   string `json:"url"`
}

// JavaPatchEntry es una nota de parche de Java Edition.
type JavaPatchEntry struct {
	Title            string          `json:"title"`
	Version          string          `json:"version"`
	Type             string          `json:"type"`
	Image            *JavaPatchImage `json:"image,omitempty"`
	ContentPath      string          `json:"contentPath"`
	ID               string          `json:"id"`
	Date             string          `json:"date"`
	ShortText        string          `json:"shortText"`
	NeedsTranslation bool            `json:"needsTranslation"`
	// Ruta local relativa al WorkDir (p. ej. "cache/mojang/images/ab.jpg").
	LocalImage string `json:"localImage,omitempty"`
}

// JavaPatchFeed es el feed completo tal como lo sirve Mojang.
type JavaPatchFeed struct {
	Version int              `json:"version"`
	Entries []JavaPatchEntry `json:"entries"`
}

// patchEnvelope envuelve el feed con su caducidad (lo que se guarda en disco).
type patchEnvelope struct {
	FetchedAt time.Time     `json:"fetchedAt"`
	ExpiresAt time.Time     `json:"expiresAt"`
	SourceURL string        `json:"sourceUrl"`
	Feed      JavaPatchFeed `json:"feed"`
}

// JavaPatchPayload es lo que reciben los bindings (con caducidad visible).
type JavaPatchPayload struct {
	Entries   []JavaPatchEntry `json:"entries"`
	Total     int              `json:"total"`
	FromCache bool             `json:"fromCache"`
	FetchedAt string           `json:"fetchedAt"`
	ExpiresAt string           `json:"expiresAt"`
	SourceURL string           `json:"sourceUrl"`
}

// loadPatchEnvelope lee el JSON cacheado si existe (aunque esté caducado).
func (m *Manager) loadPatchEnvelope() (*patchEnvelope, bool) {
	raw, err := os.ReadFile(m.patchCacheFile())
	if err != nil {
		return nil, false
	}
	var env patchEnvelope
	if err := json.Unmarshal(raw, &env); err != nil {
		return nil, false
	}
	return &env, true
}

// fetchPatchFeed descarga el feed, cachea las 10 primeras imágenes, las
// referencia en las entradas y guarda el sobre con su caducidad.
func (m *Manager) fetchPatchFeed() (*patchEnvelope, error) {
	raw, err := m.fetchBytes(JavaPatchURL, maxFeedBytes)
	if err != nil {
		return nil, err
	}
	var feed JavaPatchFeed
	if err := json.Unmarshal(raw, &feed); err != nil {
		return nil, fmt.Errorf("feed de parches inválido: %w", err)
	}
	m.cachePatchImages(&feed)
	now := time.Now()
	env := &patchEnvelope{
		FetchedAt: now,
		ExpiresAt: now.Add(CacheTTL),
		SourceURL: JavaPatchURL,
		Feed:      feed,
	}
	if err := writeJSONAtomico(m.patchCacheFile(), env); err != nil {
		m.logf("WARN: no se pudo guardar java_patch_notes.json: %v", err)
	}
	return env, nil
}

// cachePatchImages descarga las 10 primeras imágenes del feed (en orden) y
// las referencia en LocalImage.
func (m *Manager) cachePatchImages(feed *JavaPatchFeed) {
	if feed == nil {
		return
	}
	var ordered []string
	seen := map[string]bool{}
	for i := range feed.Entries {
		if feed.Entries[i].Image == nil {
			continue
		}
		abs := resolveImageURL(feed.Entries[i].Image.URL)
		if abs == "" || seen[abs] {
			continue
		}
		seen[abs] = true
		ordered = append(ordered, abs)
		if len(ordered) >= MaxCachedImages {
			break
		}
	}
	localByURL := map[string]string{}
	for _, abs := range ordered {
		rel, err := m.downloadImage(abs)
		if err != nil {
			m.logf("WARN: imagen %s no cacheada: %v", abs, err)
			continue
		}
		localByURL[abs] = rel
	}
	for i := range feed.Entries {
		if feed.Entries[i].Image == nil {
			continue
		}
		if rel, ok := localByURL[resolveImageURL(feed.Entries[i].Image.URL)]; ok {
			feed.Entries[i].LocalImage = rel
		}
	}
}

// GetJavaPatchNotes devuelve el feed con caducidad: usa caché válida salvo
// refresco forzado; si la red falla, sirve la caché caducada si existe.
func (m *Manager) GetJavaPatchNotes(force bool) (JavaPatchPayload, error) {
	m.fetchMu.Lock()
	defer m.fetchMu.Unlock()

	now := time.Now()
	if !force {
		if env, ok := m.loadPatchEnvelope(); ok && now.Before(env.ExpiresAt) {
			return JavaPatchPayload{
				Entries:   env.Feed.Entries,
				Total:     len(env.Feed.Entries),
				FromCache: true,
				FetchedAt: env.FetchedAt.Format(time.RFC3339),
				ExpiresAt: env.ExpiresAt.Format(time.RFC3339),
				SourceURL: env.SourceURL,
			}, nil
		}
	}
	env, err := m.fetchPatchFeed()
	if err != nil {
		if stale, ok := m.loadPatchEnvelope(); ok {
			m.logf("WARN: parches desde caché caducada (%v)", err)
			return JavaPatchPayload{
				Entries:   stale.Feed.Entries,
				Total:     len(stale.Feed.Entries),
				FromCache: true,
				FetchedAt: stale.FetchedAt.Format(time.RFC3339),
				ExpiresAt: stale.ExpiresAt.Format(time.RFC3339),
				SourceURL: stale.SourceURL,
			}, nil
		}
		return JavaPatchPayload{}, err
	}
	return JavaPatchPayload{
		Entries:   env.Feed.Entries,
		Total:     len(env.Feed.Entries),
		FromCache: false,
		FetchedAt: env.FetchedAt.Format(time.RFC3339),
		ExpiresAt: env.ExpiresAt.Format(time.RFC3339),
		SourceURL: env.SourceURL,
	}, nil
}

// RefreshJavaPatchNotes refresca en segundo plano y emite java_patch_notes.
func (m *Manager) RefreshJavaPatchNotes(force bool) {
	go func() {
		payload, err := m.GetJavaPatchNotes(force)
		if err != nil {
			m.emit("java_patch_notes", map[string]interface{}{
				"ok": false, "error": "no se pudo obtener parches de Java: " + err.Error(),
			})
			return
		}
		m.emit("java_patch_notes", map[string]interface{}{
			"ok": true, "fromCache": payload.FromCache,
			"total": payload.Total, "expiresAt": payload.ExpiresAt,
			"entries": payload.Entries,
		})
	}()
}

// RefreshAll refresca ambos feeds en segundo plano (respeta force).
func (m *Manager) RefreshAll(force bool) {
	go func() {
		newsPayload, newsErr := m.GetMojangNews(force)
		patchPayload, patchErr := m.GetJavaPatchNotes(force)
		summary := map[string]interface{}{
			"ok":        newsErr == nil && patchErr == nil,
			"fromCache": newsPayload.FromCache && patchPayload.FromCache,
			"newsOk":    newsErr == nil,
			"patchOk":   patchErr == nil,
		}
		if newsErr != nil {
			summary["newsError"] = newsErr.Error()
		}
		if patchErr != nil {
			summary["patchError"] = patchErr.Error()
		}
		m.emit("mojang_refresh", summary)
	}()
}
