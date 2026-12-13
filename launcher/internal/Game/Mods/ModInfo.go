package mods

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"time"
)

// ModInfoGalleryImage describe una imagen de la galería persistida junto a un mod.
type ModInfoGalleryImage struct {
	Title       string `json:"title,omitempty"`
	Description string `json:"description,omitempty"`
	Featured    bool   `json:"featured,omitempty"`
	Created     string `json:"created,omitempty"`
	URL         string `json:"url"`
	Local       string `json:"local,omitempty"`
}

// ModInfo contiene los datos principales y secundarios de un mod de Modrinth.
// Se persiste en launcher/mods/<projectId>/index.json (sin historial ni versiones).
type ModInfo struct {
	ProjectID       string               `json:"projectId"`
	Slug            string               `json:"slug,omitempty"`
	Title           string               `json:"title"`
	Summary         string               `json:"summary,omitempty"`
	Markdown        string               `json:"markdown,omitempty"`
	Category        string               `json:"category,omitempty"`
	Type            string               `json:"type,omitempty"`
	Loaders         []string             `json:"loaders,omitempty"`
	GameVersions    []string             `json:"gameVersions,omitempty"`
	Categories      []string             `json:"categories,omitempty"`
	Downloads       int64                `json:"downloads,omitempty"`
	Followers       int64                `json:"followers,omitempty"`
	LicenseName     string               `json:"licenseName,omitempty"`
	LicenseURL      string               `json:"licenseUrl,omitempty"`
	Published       string               `json:"published,omitempty"`
	Updated         string               `json:"updated,omitempty"`
	ClientSide      string               `json:"clientSide,omitempty"`
	ServerSide      string               `json:"serverSide,omitempty"`
	SourceURL       string               `json:"sourceUrl,omitempty"`
	IssuesURL       string               `json:"issuesUrl,omitempty"`
	WikiURL         string               `json:"wikiUrl,omitempty"`
	DiscordURL      string               `json:"discordUrl,omitempty"`
	ModrinthLoader  string               `json:"modrinthLoader,omitempty"`
	ModrinthVersion string               `json:"modrinthVersion,omitempty"`
	IconURL         string               `json:"iconUrl,omitempty"`
	IconLocal       string               `json:"iconLocal,omitempty"`
	Gallery         []ModInfoGalleryImage `json:"gallery,omitempty"`
}

// SaveModInfo persiste toda la información principal/secundaria de un mod en
// <baseDir>/mods/<projectId>/ (index.json + markdown.md + icon + galería).
// No guarda historial de cambios ni versiones.
func SaveModInfo(baseDir string, client *http.Client, info ModInfo) error {
	if client == nil {
		client = &http.Client{Timeout: 90 * time.Second}
	}
	projectID := strings.TrimSpace(info.ProjectID)
	if projectID == "" {
		projectID = strings.TrimSpace(info.Slug)
	}
	if projectID == "" {
		return fmt.Errorf("falta projectId")
	}
	base, err := SanitizeFileName(projectID)
	if err != nil {
		// SanitizeFileName rechaza separadores; para ids seguros de Modrinth
		// usamos el id tal cual si no tiene escapes.
		base = projectID
	}

	// Las imágenes referenciadas dentro del Markdown también se cachean para
	// que la ficha del mod sea legible sin conexión.
	seenURLs := map[string]bool{}
	for _, img := range info.Gallery {
		seenURLs[img.URL] = true
	}
	for _, imgURL := range extractMarkdownImageURLs(info.Markdown) {
		if seenURLs[imgURL] {
			continue
		}
		seenURLs[imgURL] = true
		info.Gallery = append(info.Gallery, ModInfoGalleryImage{
			Title:       "Imagen de la descripción",
			Description: "",
			URL:         imgURL,
		})
	}
	subdir := "mods"
	switch strings.ToLower(strings.TrimSpace(info.Type)) {
	case "shader", "shaders":
		subdir = "shaders"
	case "resourcepack", "resourcepacks", "texturepack", "texturepacks":
		subdir = "texturepacks"
	case "modpack", "modpacks":
		subdir = "modpacks"
	}
	if subdir == "mods" {
		switch strings.ToLower(strings.TrimSpace(info.Category)) {
		case "shaders":
			subdir = "shaders"
		case "resourcepacks", "texturepacks":
			subdir = "texturepacks"
		case "modpacks":
			subdir = "modpacks"
		}
	}
	root := filepath.Join(baseDir, subdir, base)
	if err := os.MkdirAll(filepath.Join(root, "gallery"), 0755); err != nil {
		return fmt.Errorf("crear directorio: %w", err)
	}

	// Icono del proyecto (best-effort: no rompe la operación).
	if info.IconURL != "" {
		dest := filepath.Join(root, "icon")
		final, err := DownloadIcon(client, info.IconURL, dest)
		if err == nil && final != "" {
			info.IconLocal = filepath.ToSlash(filepath.Join(subdir, base, filepath.Base(final)))
		}
	}

	// Galería (miniaturas y tamaños completos se cachean como archivos planos).
	markdownImageURLs := map[string]string{}
	for i, image := range info.Gallery {
		url := image.URL
		if url == "" {
			continue
		}
		ext := strings.ToLower(filepath.Ext(url))
		if ext == "" {
			ext = ".webp"
		}
		dest := filepath.Join(root, "gallery", fmt.Sprintf("%03d%s", i+1, ext))
		if err := DownloadToFile(context.Background(), client, url, dest, "", "", 0); err != nil {
			continue
		}
		info.Gallery[i].Local = filepath.ToSlash(filepath.Join(subdir, base, "gallery", filepath.Base(dest)))
		markdownImageURLs[url] = filepath.ToSlash(filepath.Join("gallery", filepath.Base(dest)))
	}

	// Markdown (descripción larga). Las URLs de imagen se reescriben a rutas
	// locales (gallery/...) para ser legible offline.
	patchedMarkdown := info.Markdown
	for remote, local := range markdownImageURLs {
		patchedMarkdown = strings.ReplaceAll(patchedMarkdown, remote, local)
	}
	if err := os.WriteFile(filepath.Join(root, "markdown.md"), []byte(patchedMarkdown), 0644); err != nil {
		return fmt.Errorf("escribir markdown: %w", err)
	}

	// Índice principal (sin historial ni versiones).
	data, err := json.MarshalIndent(info, "", "  ")
	if err != nil {
		return fmt.Errorf("serializar index.json: %w", err)
	}
	if err := os.WriteFile(filepath.Join(root, "index.json"), data, 0644); err != nil {
		return fmt.Errorf("escribir index.json: %w", err)
	}
	return nil
}

// extractMarkdownImageURLs recoge las URLs de las imágenes (Markdown o HTML)
// referenciadas dentro de una descripción.
func extractMarkdownImageURLs(markdown string) []string {
	var out []string
	seen := map[string]bool{}
	patterns := []string{
		`!\[[^\]]*\]\(([^)]+)\)`,
		`<img[^>]+src=["']([^"']+)["']`,
	}
	for _, pattern := range patterns {
		re := regexp.MustCompile(pattern)
		for _, match := range re.FindAllStringSubmatch(markdown, -1) {
			if len(match) < 2 {
				continue
			}
			url := strings.TrimSpace(match[1])
			if url == "" || strings.HasPrefix(url, "#") || seen[url] {
				continue
			}
			seen[url] = true
			out = append(out, url)
		}
	}
	return out
}