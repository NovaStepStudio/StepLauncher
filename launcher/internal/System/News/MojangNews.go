// Feed de noticias de Mojang (https://launchercontent.mojang.com/v2/news.json).
// El widget de noticia especial muestra la primera entrada de este feed.
// El JSON descargado se guarda en cache/mojang/mojang_news.json con su fecha
// de caducidad, y las 10 primeras imágenes en cache/mojang/images,
// referenciadas en cada entrada (LocalPlayImage/LocalNewsImage).
package news

import (
	"encoding/json"
	"fmt"
	"os"
	"time"
)

// MojangImage es una imagen del feed (URL relativa "/v2/images/...").
type MojangImage struct {
	Title      string `json:"title"`
	URL        string `json:"url"`
	Dimensions *struct {
		Width  int `json:"width"`
		Height int `json:"height"`
	} `json:"dimensions,omitempty"`
}

// MojangNewsEntry es una noticia del feed oficial.
type MojangNewsEntry struct {
	Title            string       `json:"title"`
	Tag              string       `json:"tag"`
	Category         string       `json:"category"`
	Date             string       `json:"date"`
	Text             string       `json:"text"`
	PlayPageImage    *MojangImage `json:"playPageImage,omitempty"`
	NewsPageImage    *MojangImage `json:"newsPageImage,omitempty"`
	ReadMoreLink     string       `json:"readMoreLink"`
	CardBorder       bool         `json:"cardBorder"`
	ArticleBody      string       `json:"articleBody"`
	NewsType         []string     `json:"newsType"`
	ID               string       `json:"id"`
	NeedsTranslation bool         `json:"needsTranslation"`
	// Rutas locales relativas al WorkDir (p. ej. "cache/mojang/images/ab.jpg").
	LocalPlayImage string `json:"localPlayImage,omitempty"`
	LocalNewsImage string `json:"localNewsImage,omitempty"`
}

// MojangNewsFeed es el feed completo tal como lo sirve Mojang.
type MojangNewsFeed struct {
	Version int               `json:"version"`
	Entries []MojangNewsEntry `json:"entries"`
}

// newsEnvelope envuelve el feed con su caducidad (lo que se guarda en disco).
type newsEnvelope struct {
	FetchedAt time.Time      `json:"fetchedAt"`
	ExpiresAt time.Time      `json:"expiresAt"`
	SourceURL string         `json:"sourceUrl"`
	Feed      MojangNewsFeed `json:"feed"`
}

// MojangNewsPayload es lo que reciben los bindings (con caducidad visible).
type MojangNewsPayload struct {
	Entries   []MojangNewsEntry `json:"entries"`
	Total     int               `json:"total"`
	FromCache bool              `json:"fromCache"`
	FetchedAt string            `json:"fetchedAt"`
	ExpiresAt string            `json:"expiresAt"`
	SourceURL string            `json:"sourceUrl"`
}

// FeaturedMojangPayload es la primera noticia (la del widget) con su caducidad.
type FeaturedMojangPayload struct {
	Entry     *MojangNewsEntry `json:"entry"`
	FromCache bool             `json:"fromCache"`
	FetchedAt string           `json:"fetchedAt"`
	ExpiresAt string           `json:"expiresAt"`
}

// loadNewsEnvelope lee el JSON cacheado si existe (aunque esté caducado).
func (m *Manager) loadNewsEnvelope() (*newsEnvelope, bool) {
	raw, err := os.ReadFile(m.newsCacheFile())
	if err != nil {
		return nil, false
	}
	var env newsEnvelope
	if err := json.Unmarshal(raw, &env); err != nil {
		return nil, false
	}
	return &env, true
}

// fetchNewsFeed descarga el feed, cachea las 10 primeras imágenes, las
// referencia en las entradas y guarda el sobre con su caducidad.
func (m *Manager) fetchNewsFeed() (*newsEnvelope, error) {
	raw, err := m.fetchBytes(MojangNewsURL, maxFeedBytes)
	if err != nil {
		return nil, err
	}
	var feed MojangNewsFeed
	if err := json.Unmarshal(raw, &feed); err != nil {
		return nil, fmt.Errorf("feed de noticias inválido: %w", err)
	}
	m.cacheNewsImages(&feed)
	now := time.Now()
	env := &newsEnvelope{
		FetchedAt: now,
		ExpiresAt: now.Add(CacheTTL),
		SourceURL: MojangNewsURL,
		Feed:      feed,
	}
	if err := writeJSONAtomico(m.newsCacheFile(), env); err != nil {
		m.logf("WARN: no se pudo guardar mojang_news.json: %v", err)
	}
	return env, nil
}

// cacheNewsImages descarga las 10 primeras imágenes del feed (play y news por
// entrada, en orden) y las referencia en LocalPlayImage/LocalNewsImage.
func (m *Manager) cacheNewsImages(feed *MojangNewsFeed) {
	if feed == nil {
		return
	}
	// Recoger las 10 primeras URLs únicas en orden de aparición.
	var ordered []string
	seen := map[string]bool{}
	for i := range feed.Entries {
		for _, img := range []*MojangImage{feed.Entries[i].PlayPageImage, feed.Entries[i].NewsPageImage} {
			if img == nil {
				continue
			}
			abs := resolveImageURL(img.URL)
			if abs == "" || seen[abs] {
				continue
			}
			seen[abs] = true
			ordered = append(ordered, abs)
			if len(ordered) >= MaxCachedImages {
				break
			}
		}
		if len(ordered) >= MaxCachedImages {
			break
		}
	}
	// Descargarlas (las que ya están en disco se reutilizan).
	localByURL := map[string]string{}
	for _, abs := range ordered {
		rel, err := m.downloadImage(abs)
		if err != nil {
			m.logf("WARN: imagen %s no cacheada: %v", abs, err)
			continue
		}
		localByURL[abs] = rel
	}
	// Referenciarlas en las entradas (solo las 10 primeras tienen local).
	for i := range feed.Entries {
		if feed.Entries[i].PlayPageImage != nil {
			if rel, ok := localByURL[resolveImageURL(feed.Entries[i].PlayPageImage.URL)]; ok {
				feed.Entries[i].LocalPlayImage = rel
			}
		}
		if feed.Entries[i].NewsPageImage != nil {
			if rel, ok := localByURL[resolveImageURL(feed.Entries[i].NewsPageImage.URL)]; ok {
				feed.Entries[i].LocalNewsImage = rel
			}
		}
	}
}

// GetMojangNews devuelve el feed con caducidad: usa caché válida salvo que se
// pida refresco forzado; si la red falla, sirve la caché caducada si existe.
func (m *Manager) GetMojangNews(force bool) (MojangNewsPayload, error) {
	m.fetchMu.Lock()
	defer m.fetchMu.Unlock()

	now := time.Now()
	if !force {
		if env, ok := m.loadNewsEnvelope(); ok && now.Before(env.ExpiresAt) {
			return MojangNewsPayload{
				Entries:   env.Feed.Entries,
				Total:     len(env.Feed.Entries),
				FromCache: true,
				FetchedAt: env.FetchedAt.Format(time.RFC3339),
				ExpiresAt: env.ExpiresAt.Format(time.RFC3339),
				SourceURL: env.SourceURL,
			}, nil
		}
	}
	env, err := m.fetchNewsFeed()
	if err != nil {
		if stale, ok := m.loadNewsEnvelope(); ok {
			m.logf("WARN: noticias desde caché caducada (%v)", err)
			return MojangNewsPayload{
				Entries:   stale.Feed.Entries,
				Total:     len(stale.Feed.Entries),
				FromCache: true,
				FetchedAt: stale.FetchedAt.Format(time.RFC3339),
				ExpiresAt: stale.ExpiresAt.Format(time.RFC3339),
				SourceURL: stale.SourceURL,
			}, nil
		}
		return MojangNewsPayload{}, err
	}
	return MojangNewsPayload{
		Entries:   env.Feed.Entries,
		Total:     len(env.Feed.Entries),
		FromCache: false,
		FetchedAt: env.FetchedAt.Format(time.RFC3339),
		ExpiresAt: env.ExpiresAt.Format(time.RFC3339),
		SourceURL: env.SourceURL,
	}, nil
}

// GetFeaturedMojangNews devuelve la primera noticia del feed (la del widget).
func (m *Manager) GetFeaturedMojangNews(force bool) (FeaturedMojangPayload, error) {
	payload, err := m.GetMojangNews(force)
	if err != nil {
		return FeaturedMojangPayload{}, err
	}
	if len(payload.Entries) == 0 {
		return FeaturedMojangPayload{}, fmt.Errorf("el feed de noticias está vacío")
	}
	entry := payload.Entries[0]
	return FeaturedMojangPayload{
		Entry:     &entry,
		FromCache: payload.FromCache,
		FetchedAt: payload.FetchedAt,
		ExpiresAt: payload.ExpiresAt,
	}, nil
}

// RefreshMojangNews refresca en segundo plano y emite el evento mojang_news.
func (m *Manager) RefreshMojangNews(force bool) {
	go func() {
		payload, err := m.GetMojangNews(force)
		if err != nil {
			m.emit("mojang_news", map[string]interface{}{
				"ok": false, "error": "no se pudo obtener noticias de Mojang: " + err.Error(),
			})
			return
		}
		m.emit("mojang_news", map[string]interface{}{
			"ok": true, "fromCache": payload.FromCache,
			"total": payload.Total, "expiresAt": payload.ExpiresAt,
			"entries": payload.Entries,
		})
	}()
}
