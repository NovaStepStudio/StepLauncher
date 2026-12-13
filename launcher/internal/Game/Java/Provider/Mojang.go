package provider

import (
	"context"
	"fmt"
	"net/http"
	"os"
	"sort"
	"strings"

	"StepLauncher/internal/Game/Java"
)

// mojangJavaProductsURL es el índice de runtimes oficiales de Mojang.
const mojangJavaProductsURL = "https://launchermeta.mojang.com/v1/products/java-runtime/2ec0cc96c44e5a76b9c8b7c39df7210883d12871/all.json"

// mojangHosts son los hosts de donde se aceptan los archivos del runtime
// oficial de Mojang.
var mojangHosts = []string{
	"launchermeta.mojang.com",
	"piston-meta.mojang.com",
	"piston-data.mojang.com",
	"launcher.mojang.com",
}

// MojangProvider instala el runtime oficial de Minecraft (no es un JDK: es
// el JRE que Mojang preparó para cada versión del juego).
type MojangProvider struct {
	java.BaseProvider
}

// NewMojangProvider crea el proveedor del runtime oficial de Mojang.
func NewMojangProvider(client *http.Client) *MojangProvider {
	provider := &MojangProvider{}
	provider.SetHTTPClient(client)
	return provider
}

// ID devuelve el identificador del proveedor.
func (p *MojangProvider) ID() string {
	return "mojang"
}

// Info describe el proveedor para la interfaz.
func (p *MojangProvider) Info() java.ProviderInfo {
	return java.ProviderInfo{
		ID:            "mojang",
		Label:         "Mojang",
		Description:   "Elige una compilación concreta del runtime oficial de Mojang para Minecraft.",
		Homepage:      "https://www.minecraft.net",
		Logo:          "mojang",
		SupportsMajor: false,
		Majors:        nil,
	}
}

type mojangProduct struct {
	Manifest struct {
		URL  string `json:"url"`
		SHA1 string `json:"sha1"`
		Size int64  `json:"size"`
	} `json:"manifest"`
	Version struct {
		Name     string `json:"name"`
		Released string `json:"released"`
	} `json:"version"`
}

type mojangManifest struct {
	Files map[string]struct {
		Type       string `json:"type"`
		Executable bool   `json:"executable"`
		Downloads  *struct {
			Raw *struct {
				URL  string `json:"url"`
				SHA1 string `json:"sha1"`
				Size int64  `json:"size"`
			} `json:"raw"`
		} `json:"downloads"`
	} `json:"files"`
}

// mojangOSKey traduce la plataforma a la clave del all.json de Mojang.
func mojangOSKey(target java.PlatformTarget) string {
	if target.OS == "macos" {
		if target.Arch == "arm64" {
			return "mac-os-arm64"
		}
		return "mac-os"
	}
	if target.OS == "windows" && target.Arch == "arm64" {
		return "windows-arm64"
	}
	if target.OS == "windows" {
		return "windows-x64"
	}
	return "linux"
}

// ListReleases publica todas las compilaciones del runtime oficial para la
// plataforma actual. Si major > 0 se filtra por versión mayor.
func (p *MojangProvider) ListReleases(ctx context.Context, major int) ([]java.Release, error) {
	target, err := java.CurrentPlatform()
	if err != nil {
		return nil, err
	}
	var all map[string]map[string][]mojangProduct
	if err := p.FetchJSON(ctx, mojangJavaProductsURL, &all); err != nil {
		return nil, fmt.Errorf("consultar Java de Mojang: %w", err)
	}
	osKey := mojangOSKey(target)
	products := all[osKey]
	if len(products) == 0 {
		return nil, nil
	}
	components := make([]string, 0, len(products))
	for component := range products {
		components = append(components, component)
	}
	sort.Strings(components)

	releases := make([]java.Release, 0, len(components))
	for _, component := range components {
		for _, product := range products[component] {
			if product.Manifest.URL == "" {
				continue
			}
			parsedMajor := java.JavaVersionMajor(product.Version.Name)
			if major > 0 && parsedMajor != major {
				continue
			}
			releases = append(releases, java.Release{
				ID:            "mojang-" + java.SafeIDPart(component) + "-" + java.SafeIDPart(product.Version.Name) + "-" + java.SafeIDPart(target.OS) + "-" + java.SafeIDPart(target.Arch),
				Provider:      "mojang",
				ProviderLabel: "Mojang",
				Version:       product.Version.Name,
				Major:         parsedMajor,
				OS:            target.OS,
				Arch:          target.Arch,
				ImageType:     "JRE",
				ReleasedAt:    product.Version.Released,
				DownloadURL:   product.Manifest.URL,
				FileName:      component,
				ArchiveType:   "runtime",
				Component:     component,
				ManifestURL:   product.Manifest.URL,
				ManifestSHA1:  product.Manifest.SHA1,
				Notes:         "Runtime oficial de Mojang: se descargan sus archivos uno a uno verificando su SHA-1.",
			})
		}
	}
	sort.SliceStable(releases, func(i, j int) bool {
		return releases[i].ReleasedAt > releases[j].ReleasedAt
	})
	return releases, nil
}

// Validate comprueba que el runtime tenga componente y manifiesto válido.
func (p *MojangProvider) Validate(release java.Release) error {
	if strings.TrimSpace(release.Component) == "" {
		return fmt.Errorf("el runtime de Mojang no declara componente")
	}
	return validateURL(release.ManifestURL, mojangHosts)
}

// Install descarga el manifiesto de un runtime oficial y todos sus archivos
// dentro de installDir.
func (p *MojangProvider) Install(
	ctx context.Context,
	release java.Release,
	installDir string,
	progress java.ProgressFunc,
) (java.InstallResult, error) {
	if err := validateURL(release.ManifestURL, mojangHosts); err != nil {
		return java.InstallResult{}, err
	}
	var manifest mojangManifest
	if err := p.FetchJSON(ctx, release.ManifestURL, &manifest); err != nil {
		return java.InstallResult{}, fmt.Errorf("leer manifiesto de Mojang: %w", err)
	}
	if len(manifest.Files) == 0 {
		return java.InstallResult{}, fmt.Errorf("el runtime de Mojang no trae archivos")
	}

	paths := make([]string, 0, len(manifest.Files))
	for rel := range manifest.Files {
		paths = append(paths, rel)
	}
	sort.Strings(paths)

	var total int64
	for _, rel := range paths {
		file := manifest.Files[rel]
		if file.Downloads != nil && file.Downloads.Raw != nil {
			total += file.Downloads.Raw.Size
		}
	}

	var completed int64
	for _, rel := range paths {
		file := manifest.Files[rel]
		dest, err := java.SafeJoin(installDir, rel)
		if err != nil {
			return java.InstallResult{}, err
		}
		if file.Type == "directory" {
			if err := os.MkdirAll(dest, 0755); err != nil {
				return java.InstallResult{}, err
			}
			continue
		}
		if file.Downloads == nil || file.Downloads.Raw == nil {
			continue
		}
		raw := file.Downloads.Raw
		if err := validateURL(raw.URL, mojangHosts); err != nil {
			return java.InstallResult{}, err
		}
		base := completed
		err = p.Download(ctx, java.DownloadSpec{
			URL:         raw.URL,
			Dest:        dest,
			SHA1:        raw.SHA1,
			ExpectedLen: raw.Size,
		}, func(downloaded, _ int64) {
			if progress != nil {
				progress(base+downloaded, total)
			}
		})
		if err != nil {
			return java.InstallResult{}, err
		}
		completed += raw.Size
		if progress != nil {
			progress(completed, total)
		}
	}
	p.Phase(java.PhaseInstalling, "Preparando el Java descargado…")
	home, err := java.FindJavaHome(installDir)
	if err != nil {
		return java.InstallResult{}, err
	}
	java.EnsureExecutables(home)
	return java.InstallResult{HomeDir: home, Source: release.ManifestURL}, nil
}
