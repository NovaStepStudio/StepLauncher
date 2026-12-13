package mods

import (
	"crypto/sha1"
	"crypto/sha512"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"strings"
	"time"
)

// mrVersionFile is the minimal response of /v2/version_file/{hash}.
type mrVersionFile struct {
	ID            string   `json:"id"`
	Name          string   `json:"name"`
	VersionNumber string   `json:"version_number"`
	ProjectID     string   `json:"project_id"`
	GameVersions  []string `json:"game_versions"`
	Loaders       []string `json:"loaders"`
	Files         []struct {
		URL    string `json:"url"`
		SHA1   string `json:"hashes.sha1"`
		SHA512 string `json:"hashes.sha512"`
	} `json:"files"`
}

// mrProject is the minimal response of /v2/project/{id} (and license/donation
// objects below).
type mrProject struct {
	ID               string   `json:"id"`
	Slug             string   `json:"slug"`
	ProjectType      string   `json:"project_type"`
	Title            string   `json:"title"`
	Description      string   `json:"description"`
	Body             string   `json:"body"`
	Categories       []string `json:"categories"`
	AdditionalCats   []string `json:"additional_categories"`
	ClientSide       string   `json:"client_side"`
	ServerSide       string   `json:"server_side"`
	Downloads        int64    `json:"downloads"`
	Followers        int64    `json:"followers"`
	IconURL          string   `json:"icon_url"`
	License          struct {
		ID   string `json:"id"`
		Name string `json:"name"`
		URL  string `json:"url"`
	} `json:"license"`
	Gallery []struct {
		URL       string `json:"url"`
		RawURL    string `json:"raw_url"`
		Title     string `json:"title"`
		Description string `json:"description"`
		Featured  bool   `json:"featured"`
		Created   string `json:"created"`
		Ordering  int    `json:"ordering"`
	} `json:"gallery"`
	Published   string   `json:"published"`
	Updated     string   `json:"updated"`
	SourceURL   string   `json:"source_url"`
	IssuesURL   string   `json:"issues_url"`
	WikiURL     string   `json:"wiki_url"`
	DiscordURL  string   `json:"discord_url"`
	DonationURLs []struct {
		Platform string `json:"platform"`
		URL      string `json:"url"`
	} `json:"donation_urls"`
	GameVersions []string `json:"game_versions"`
	Loaders      []string `json:"loaders"`
}

// HashFileSHA1 returns the SHA-1 hex of a file on disk.
func HashFileSHA1(path string) (string, error) {
	f, err := os.Open(path)
	if err != nil {
		return "", err
	}
	defer f.Close()
	h := sha1.New()
	if _, err := io.Copy(h, f); err != nil {
		return "", err
	}
	return hex.EncodeToString(h.Sum(nil)), nil
}

// HashFileSHA512 returns the SHA-512 hex of a file on disk.
func HashFileSHA512(path string) (string, error) {
	f, err := os.Open(path)
	if err != nil {
		return "", err
	}
	defer f.Close()
	h := sha512.New()
	if _, err := io.Copy(h, f); err != nil {
		return "", err
	}
	return hex.EncodeToString(h.Sum(nil)), nil
}

// FetchModInfoByFileHash looks up the Modrinth project/version of a downloaded
// file by its hash (sha1 or sha512) and builds a ModInfo for offline storage.
func FetchModInfoByFileHash(ctx interface{ Done() <-chan struct{} }, client *http.Client, sha1Hex, sha512Hex string) (ModInfo, error) {
	if client == nil {
		client = &http.Client{Timeout: 90 * time.Second}
	}
	hash, algo := sha1Hex, "sha1"
	if hash == "" && sha512Hex != "" {
		hash, algo = sha512Hex, "sha512"
	}
	if hash == "" {
		return ModInfo{}, fmt.Errorf("sin hash disponible")
	}

	req, err := http.NewRequest("GET", "https://api.modrinth.com/v2/version_file/"+hash+"?algorithm="+algo, nil)
	if err != nil {
		return ModInfo{}, err
	}
	req.Header.Set("Accept", "application/json")
	resp, err := client.Do(req)
	if err != nil {
		return ModInfo{}, err
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return ModInfo{}, fmt.Errorf("modrinth version_file: HTTP %d", resp.StatusCode)
	}
	var vf mrVersionFile
	if err := json.NewDecoder(resp.Body).Decode(&vf); err != nil {
		return ModInfo{}, err
	}
	if vf.ProjectID == "" {
		return ModInfo{}, fmt.Errorf("sin project_id")
	}

	pReq, err := http.NewRequest("GET", "https://api.modrinth.com/v2/project/"+vf.ProjectID, nil)
	if err != nil {
		return ModInfo{}, err
	}
	pReq.Header.Set("Accept", "application/json")
	pResp, err := client.Do(pReq)
	if err != nil {
		return ModInfo{}, err
	}
	defer pResp.Body.Close()
	if pResp.StatusCode != http.StatusOK {
		return ModInfo{}, fmt.Errorf("modrinth project: HTTP %d", pResp.StatusCode)
	}
	var pr mrProject
	if err := json.NewDecoder(pResp.Body).Decode(&pr); err != nil {
		return ModInfo{}, err
	}

	// Gallery sorted by ordering (Modrinth keeps the field but rarely changes it).
	gallery := make([]ModInfoGalleryImage, 0, len(pr.Gallery))
	for _, g := range pr.Gallery {
		u := strings.TrimSpace(g.RawURL)
		if u == "" {
			u = strings.TrimSpace(g.URL)
		}
		if u == "" {
			continue
		}
		gallery = append(gallery, ModInfoGalleryImage{
			Title:       g.Title,
			Description: g.Description,
			Featured:    g.Featured,
			Created:     g.Created,
			URL:         u,
		})
	}

	licenseName := strings.TrimSpace(pr.License.Name)
	if licenseName == "" {
		licenseName = strings.TrimSpace(pr.License.ID)
	}
	categories := pr.Categories
	if categories == nil {
		categories = []string{}
	}
	additional := pr.AdditionalCats
	if additional == nil {
		additional = []string{}
	}
	allCats := append([]string{}, categories...)
	allCats = append(allCats, additional...)
	// De-duplicate.
	seen := map[string]bool{}
	deduped := []string{}
	for _, c := range allCats {
		if c == "" || seen[c] {
			continue
		}
		seen[c] = true
		deduped = append(deduped, c)
	}

	projectType := strings.ToLower(strings.TrimSpace(pr.ProjectType))
	if projectType == "" {
		projectType = "mod"
	}

	loaders := vf.Loaders
	if len(loaders) == 0 {
		loaders = pr.Loaders
	}
	gameVersions := vf.GameVersions
	if len(gameVersions) == 0 {
		gameVersions = pr.GameVersions
	}

	info := ModInfo{
		ProjectID:       pr.ID,
		Slug:            pr.Slug,
		Title:           pr.Title,
		Summary:         pr.Description,
		Markdown:        pr.Body,
		Category:        projectType,
		Type:            projectType,
		Loaders:         loaders,
		GameVersions:    gameVersions,
		Categories:      deduped,
		Downloads:       pr.Downloads,
		Followers:       pr.Followers,
		LicenseName:     licenseName,
		LicenseURL:      strings.TrimSpace(pr.License.URL),
		Published:       pr.Published,
		Updated:         pr.Updated,
		ClientSide:      pr.ClientSide,
		ServerSide:      pr.ServerSide,
		SourceURL:       pr.SourceURL,
		IssuesURL:       pr.IssuesURL,
		WikiURL:         pr.WikiURL,
		DiscordURL:      pr.DiscordURL,
		ModrinthLoader:  "",
		ModrinthVersion: vf.VersionNumber,
		IconURL:         pr.IconURL,
		Gallery:         gallery,
	}
	if len(loaders) > 0 {
		info.ModrinthLoader = loaders[0]
	}
	return info, nil
}