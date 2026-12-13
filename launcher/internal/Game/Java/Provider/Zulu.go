package provider

import (
	"context"
	"fmt"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"sort"
	"strconv"
	"strings"
	"sync"

	"StepLauncher/internal/Game/Java"
)

// zuluAPI base de la API de metadatos de Azul Zulu.
const zuluAPI = "https://api.azul.com/metadata/v1"

// zuluDetailWorkers limita las peticiones de detalle simultáneas.
const zuluDetailWorkers = 8

// zuluHosts son los hosts de donde se acepta una descarga de Azul.
var zuluHosts = []string{
	"api.azul.com",
	"cdn.azul.com",
}

// ZuluProvider descarga las compilaciones de Azul Zulu (OpenJDK) desde la API
// de metadatos de Azul.
type ZuluProvider struct {
	java.BaseProvider
}

// NewZuluProvider crea el proveedor de Azul Zulu.
func NewZuluProvider(client *http.Client) *ZuluProvider {
	provider := &ZuluProvider{}
	provider.SetHTTPClient(client)
	return provider
}

// ID devuelve el identificador del proveedor.
func (p *ZuluProvider) ID() string {
	return "zulu"
}

// Info describe el proveedor para la interfaz.
func (p *ZuluProvider) Info() java.ProviderInfo {
	return java.ProviderInfo{
		ID:            "zulu",
		Label:         "Azul Zulu",
		Description:   "Builds certificadas de OpenJDK de Azul con API de metadatos abierta.",
		Homepage:      "https://www.azul.com/downloads/",
		Logo:          "zulu",
		SupportsMajor: true,
		Majors:        append([]int(nil), java.DefaultMajors...),
	}
}

type zuluPackage struct {
	UUID        string `json:"package_uuid"`
	Name        string `json:"name"`
	DownloadURL string `json:"download_url"`
	JavaVersion []int  `json:"java_version"`
	BuildNumber int    `json:"openjdk_build_number"`
}

type zuluPackageDetail struct {
	UUID        string  `json:"package_uuid"`
	Name        string  `json:"name"`
	DownloadURL string  `json:"download_url"`
	JavaVersion []int   `json:"java_version"`
	BuildNumber int     `json:"openjdk_build_number"`
	SHA256      string  `json:"sha256_hash"`
	BuildDate   string  `json:"build_date"`
	Size        int64   `json:"size"`
	ArchiveType string  `json:"archive_type"`
	OS          string  `json:"os"`
	Arch        string  `json:"arch"`
	Bitness     flexInt `json:"hw_bitness"`
	PackageType string  `json:"java_package_type"`
	CRAC        bool    `json:"crac_supported"`
	JavaFX      bool    `json:"javafx_bundled"`
}

// flexInt acepta un número o un texto en el JSON. La API de Azul no es
// consistente con el tipo de algunos campos (hw_bitness llega como número)
// y un desajuste ahí tumbaba la lectura completa del detalle.
type flexInt int

// UnmarshalJSON lee el valor tanto si viene como número como si viene como
// texto (un valor que no se puede leer se ignora en vez de romper el JSON).
func (f *flexInt) UnmarshalJSON(data []byte) error {
	raw := strings.Trim(strings.TrimSpace(string(data)), `"`)
	if raw == "" || raw == "null" {
		return nil
	}
	value, err := strconv.Atoi(raw)
	if err != nil {
		return nil
	}
	*f = flexInt(value)
	return nil
}

// zuluArch traduce la arquitectura de la plataforma a la de Azul.
func zuluArch(arch string) string {
	if arch == "arm64" {
		return "arm"
	}
	return "x86"
}

// ListReleases consulta las compilaciones de Azul Zulu de una versión mayor.
// Se piden todas las builds GA (sin "latest") para que el paginador de la UI
// tenga historial real; el detalle de cada una se resuelve en paralelo.
func (p *ZuluProvider) ListReleases(ctx context.Context, major int) ([]java.Release, error) {
	target, err := java.CurrentPlatform()
	if err != nil {
		return nil, err
	}
	if major <= 0 {
		major = 21
	}
	query := url.Values{}
	query.Set("java_version", fmt.Sprintf("%d", major))
	query.Set("os", target.OS)
	query.Set("arch", zuluArch(target.Arch))
	query.Set("archive_type", target.ArchiveType)
	query.Set("java_package_type", "jdk")
	query.Set("release_status", "ga")
	query.Set("availability_types", "CA")
	query.Set("page_size", "100")
	endpoint := fmt.Sprintf("%s/zulu/packages/?%s", zuluAPI, query.Encode())

	var packages []zuluPackage
	if err := p.FetchJSON(ctx, endpoint, &packages); err != nil {
		return nil, fmt.Errorf("consultar Azul Zulu: %w", err)
	}

	// Solo builds GA de JDK sin CRaC ni JavaFX y, en Linux, con glibc.
	candidates := make([]zuluPackage, 0, len(packages))
	seen := map[string]bool{}
	for _, pkg := range packages {
		name := strings.ToLower(pkg.Name)
		if !strings.Contains(name, "-ca-jdk") || strings.Contains(name, "crac") || strings.Contains(name, "-fx-") {
			continue
		}
		if target.OS == "linux" && strings.Contains(name, "musl") {
			continue
		}
		if pkg.UUID == "" || seen[pkg.UUID] {
			continue
		}
		seen[pkg.UUID] = true
		candidates = append(candidates, pkg)
	}

	// El listado no trae checksum ni tamaño: se piden los detalles con un
	// número acotado de peticiones simultáneas para no tardar una eternidad.
	details := make([]*zuluPackageDetail, len(candidates))
	var mu sync.Mutex
	var firstErr error
	sem := make(chan struct{}, zuluDetailWorkers)
	var wait sync.WaitGroup
	for index, pkg := range candidates {
		wait.Add(1)
		go func(index int, pkg zuluPackage) {
			defer wait.Done()
			select {
			case sem <- struct{}{}:
			case <-ctx.Done():
				return
			}
			defer func() { <-sem }()

			detailURL := fmt.Sprintf("%s/zulu/packages/%s", zuluAPI, url.PathEscape(pkg.UUID))
			var detail zuluPackageDetail
			if err := p.FetchJSON(ctx, detailURL, &detail); err != nil {
				mu.Lock()
				if firstErr == nil {
					firstErr = err
				}
				mu.Unlock()
				return
			}
			mu.Lock()
			details[index] = &detail
			mu.Unlock()
		}(index, pkg)
	}
	wait.Wait()
	if err := ctx.Err(); err != nil {
		return nil, err
	}

	releases := make([]java.Release, 0, len(candidates))
	for index, pkg := range candidates {
		detail := details[index]
		if detail == nil {
			continue
		}
		checksum := strings.TrimSpace(detail.SHA256)
		if checksum == "" {
			// Sin checksum no se puede verificar la descarga: se descarta.
			continue
		}
		// La API de Azul devuelve también las builds de 32 bits cuando se
		// pide "x86": el launcher solo baja compilaciones de 64 bits.
		if detail.Bitness != 0 && int(detail.Bitness) != 64 {
			continue
		}
		version := zuluVersion(detail.JavaVersion, detail.BuildNumber)
		if version == "" {
			version = zuluVersion(pkg.JavaVersion, pkg.BuildNumber)
		}
		if version == "" {
			version = pkg.Name
		}
		releases = append(releases, java.Release{
			ID:            zuluReleaseID(version, pkg.UUID, target),
			Provider:      "zulu",
			ProviderLabel: "Azul Zulu",
			Version:       version,
			Major:         major,
			OS:            target.OS,
			Arch:          target.Arch,
			ImageType:     "JDK",
			ReleasedAt:    detail.BuildDate,
			SizeBytes:     detail.Size,
			DownloadURL:   detail.DownloadURL,
			SHA256:        checksum,
			FileName:      detail.Name,
			ArchiveType:   java.ArchiveFromName(detail.Name, target.ArchiveType),
			Notes:         "Build certificada de Azul Zulu publicada en el CDN de Azul.",
		})
	}

	// Si había builds pero no se pudo leer ningún detalle, es un fallo de red
	// y la UI debe poder enseñarlo (en vez de un vacío engañoso).
	if len(releases) == 0 && firstErr != nil {
		return nil, fmt.Errorf("consultar detalle de Zulu: %w", firstErr)
	}

	sort.SliceStable(releases, func(i, j int) bool {
		if releases[i].ReleasedAt == releases[j].ReleasedAt {
			return releases[i].Version > releases[j].Version
		}
		return releases[i].ReleasedAt > releases[j].ReleasedAt
	})
	return releases, nil
}

// Validate comprueba que la compilación se pueda descargar de forma segura.
func (p *ZuluProvider) Validate(release java.Release) error {
	return validateArchiveRelease(release, zuluHosts)
}

// Install baja el archivo de Azul, lo extrae y devuelve la carpeta raíz del
// Java instalado.
func (p *ZuluProvider) Install(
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

// zuluReleaseID compone un identificador único por paquete. Dos builds del
// mismo número de versión (distinta distribución) no deben compartir carpeta.
func zuluReleaseID(version, uuid string, target java.PlatformTarget) string {
	suffix := java.SafeIDPart(uuid)
	if len(suffix) > 8 {
		suffix = suffix[:8]
	}
	return "zulu-" + java.SafeIDPart(version) + "-" + java.SafeIDPart(target.OS) + "-" + java.SafeIDPart(target.Arch) + "-" + suffix
}

// zuluVersion compone la versión visible a partir del array de Azul.
func zuluVersion(parts []int, build int) string {
	if len(parts) == 0 {
		return ""
	}
	text := make([]string, 0, len(parts))
	for _, part := range parts {
		text = append(text, fmt.Sprintf("%d", part))
	}
	version := strings.Join(text, ".")
	if build > 0 {
		version = fmt.Sprintf("%s+%d", version, build)
	}
	return version
}
