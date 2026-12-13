package provider

import (
	"context"
	"fmt"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"strings"

	"StepLauncher/internal/Game/Java"
)

// adoptiumAPI base de la API pública de Adoptium (Temurin).
const adoptiumAPI = "https://api.adoptium.net/v3"

// adoptiumPageSize es el máximo de compilaciones que devuelve la API por
// página (20). Para traer el historial completo se recorren varias páginas.
const adoptiumPageSize = 20

// adoptiumMaxPages limita las páginas que se piden por versión mayor.
const adoptiumMaxPages = 5

// adoptiumHosts son los hosts de donde se acepta una descarga de Temurin.
var adoptiumHosts = []string{
	"github.com",
	"objects.githubusercontent.com",
	"release-assets.githubusercontent.com",
}

// AdoptiumProvider descarga las compilaciones de Eclipse Temurin desde la API
// pública de Adoptium.
type AdoptiumProvider struct {
	java.BaseProvider
}

// NewAdoptiumProvider crea el proveedor de Eclipse Temurin.
func NewAdoptiumProvider(client *http.Client) *AdoptiumProvider {
	provider := &AdoptiumProvider{}
	provider.SetHTTPClient(client)
	return provider
}

// ID devuelve el identificador del proveedor.
func (p *AdoptiumProvider) ID() string {
	return "adoptium"
}

// Info describe el proveedor para la interfaz.
func (p *AdoptiumProvider) Info() java.ProviderInfo {
	return java.ProviderInfo{
		ID:            "adoptium",
		Label:         "Eclipse Temurin",
		Description:   "Builds OpenJDK de Eclipse Adoptium, verificadas y con API pública.",
		Homepage:      "https://adoptium.net",
		Logo:          "adoptium",
		SupportsMajor: true,
		Majors:        append([]int(nil), java.DefaultMajors...),
	}
}

type adoptiumAsset struct {
	ReleaseName string `json:"release_name"`
	Timestamp   string `json:"timestamp"`
	VersionData struct {
		Major          int    `json:"major"`
		OpenJDKVersion string `json:"openjdk_version"`
		Semver         string `json:"semver"`
	} `json:"version_data"`
	Binaries []struct {
		Architecture string `json:"architecture"`
		ImageType    string `json:"image_type"`
		OS           string `json:"os"`
		Package      struct {
			Checksum string `json:"checksum"`
			Link     string `json:"link"`
			Name     string `json:"name"`
			Size     int64  `json:"size"`
		} `json:"package"`
	} `json:"binaries"`
}

// adoptiumArch traduce la arquitectura de la plataforma a la de Adoptium.
func adoptiumArch(arch string) string {
	if arch == "arm64" {
		return "aarch64"
	}
	return "x64"
}

// adoptiumOS traduce el sistema operativo al de Adoptium.
func adoptiumOS(osName string) string {
	if osName == "macos" {
		return "mac"
	}
	return osName
}

// ListReleases consulta las compilaciones Temurin de una versión mayor.
func (p *AdoptiumProvider) ListReleases(ctx context.Context, major int) ([]java.Release, error) {
	target, err := java.CurrentPlatform()
	if err != nil {
		return nil, err
	}
	if major <= 0 {
		major = 21
	}
	query := url.Values{}
	query.Set("architecture", adoptiumArch(target.Arch))
	query.Set("image_type", "jdk")
	query.Set("os", adoptiumOS(target.OS))
	query.Set("vendor", "eclipse")
	query.Set("page_size", fmt.Sprintf("%d", adoptiumPageSize))
	query.Set("sort_order", "DESC")

	assets := make([]adoptiumAsset, 0, adoptiumPageSize)
	for page := 0; page < adoptiumMaxPages; page++ {
		query.Set("page", fmt.Sprintf("%d", page))
		endpoint := fmt.Sprintf("%s/assets/feature_releases/%d/ga?%s", adoptiumAPI, major, query.Encode())

		var batch []adoptiumAsset
		if err := p.FetchJSON(ctx, endpoint, &batch); err != nil {
			// La primera página que falla es un error real; las siguientes
			// solo significan que no hay más historial (la API responde 404).
			if page == 0 {
				return nil, fmt.Errorf("consultar Adoptium: %w", err)
			}
			break
		}
		if len(batch) == 0 {
			break
		}
		assets = append(assets, batch...)
		if len(batch) < adoptiumPageSize {
			break
		}
	}

	releases := make([]java.Release, 0, len(assets))
	for _, asset := range assets {
		for _, binary := range asset.Binaries {
			if binary.ImageType != "jdk" {
				continue
			}
			if binary.Package.Link == "" || binary.Package.Checksum == "" {
				continue
			}
			version := strings.TrimPrefix(asset.ReleaseName, "jdk-")
			if version == "" {
				version = asset.VersionData.OpenJDKVersion
			}
			releases = append(releases, java.Release{
				ID:            "adoptium-" + java.SafeIDPart(version) + "-" + java.SafeIDPart(target.OS) + "-" + java.SafeIDPart(target.Arch),
				Provider:      "adoptium",
				ProviderLabel: "Eclipse Temurin",
				Version:       version,
				Major:         asset.VersionData.Major,
				OS:            target.OS,
				Arch:          target.Arch,
				ImageType:     "JDK",
				ReleasedAt:    asset.Timestamp,
				SizeBytes:     binary.Package.Size,
				DownloadURL:   binary.Package.Link,
				SHA256:        binary.Package.Checksum,
				FileName:      binary.Package.Name,
				ArchiveType:   java.ArchiveFromName(binary.Package.Name, target.ArchiveType),
				Notes:         "Build oficial de Eclipse Temurin publicada en GitHub.",
			})
			break
		}
	}
	return releases, nil
}

// Validate comprueba que la compilación se pueda descargar de forma segura.
func (p *AdoptiumProvider) Validate(release java.Release) error {
	return validateArchiveRelease(release, adoptiumHosts)
}

// Install baja el archivo de Temurin, lo extrae y devuelve la carpeta raíz
// del Java instalado.
func (p *AdoptiumProvider) Install(
	ctx context.Context,
	release java.Release,
	installDir string,
	progress java.ProgressFunc,
) (java.InstallResult, error) {
	fileName := strings.TrimSpace(release.FileName)
	if fileName == "" {
		fileName = "java." + release.ArchiveType
	}
	downloadDir := filepath.Join(installDir, "download")
	archivePath := filepath.Join(downloadDir, filepath.Base(fileName))
	if err := p.Download(ctx, java.DownloadSpec{
		URL:         release.DownloadURL,
		Dest:        archivePath,
		SHA256:      release.SHA256,
		SHA1:        release.SHA1,
		ExpectedLen: release.SizeBytes,
	}, progress); err != nil {
		return java.InstallResult{}, err
	}
	p.Phase(java.PhaseExtracting, "Extrayendo Java…")
	if err := java.ExtractArchive(archivePath, release.ArchiveType, installDir); err != nil {
		return java.InstallResult{}, err
	}
	_ = os.RemoveAll(downloadDir)
	p.Phase(java.PhaseInstalling, "Preparando el Java descargado…")
	home, err := java.FindJavaHome(installDir)
	if err != nil {
		return java.InstallResult{}, err
	}
	java.EnsureExecutables(home)
	return java.InstallResult{HomeDir: home, Source: release.DownloadURL}, nil
}
