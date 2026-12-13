package provider

import (
	"context"
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"strings"

	"StepLauncher/internal/Game/Java"
)

// pojavAndroidHosts son los hosts de los que se acepta el binpack JRE.
var pojavAndroidHosts = []string{"github.com", "objects.githubusercontent.com"}

// pojavAndroidRelease describe la única compilación publicada con binarios
// arm64 para Android por PojavLauncherTeam.
type pojavAndroidRelease struct {
	version   string
	major     int
	fileName  string
	download  string
	sha256    string
	sizeBytes int64
}

// pojavAndroidJRE17 es el JRE usado por PojavLauncher en Android: OpenJDK
// 17.0.5 con los parches de la fork mobile. checksum y tamaño vienen de la
// API pública del release jre17-ec28559.
var pojavAndroidJRE17 = pojavAndroidRelease{
	version:   "17.0.5",
	major:     17,
	fileName:  "jre17-arm64-20210825-release.tar.xz",
	download:  "https://github.com/PojavLauncherTeam/android-openjdk-build-multiarch/releases/download/jre17-ec28559/jre17-arm64-20210825-release.tar.xz",
	sha256:    "c64583ac2e0ec8857e43456fa9adcf482c6a8e454a7133173bf15692d2478b8d",
	sizeBytes: 38065004,
}

// PojavAndroidProvider instala el JRE ARM64 de Pojav desde la configuración
// del launcher (Ajustes > Juego > Java > Descargar o gestionar Javas…).
type PojavAndroidProvider struct {
	java.BaseProvider
}

func NewPojavAndroidProvider(client *http.Client) *PojavAndroidProvider {
	p := &PojavAndroidProvider{}
	p.SetHTTPClient(client)
	return p
}

func (p *PojavAndroidProvider) ID() string { return "pojav-android" }

func (p *PojavAndroidProvider) Info() java.ProviderInfo {
	return java.ProviderInfo{
		ID:            p.ID(),
		Label:         "Pojav JRE (Android)",
		Description:   "OpenJDK 17 ARM64 para Android publicado por PojavLauncherTeam, compatible con StepRuntime.",
		Homepage:      "https://github.com/PojavLauncherTeam/android-openjdk-build-multiarch",
		Logo:          "openjdk",
		SupportsMajor: true,
		Majors:        []int{17},
	}
}

func (p *PojavAndroidProvider) ListReleases(_ context.Context, major int) ([]java.Release, error) {
	target, err := java.CurrentPlatform()
	if err != nil {
		return nil, err
	}
	if target.OS != "android" || target.Arch != "arm64" {
		return nil, fmt.Errorf("este proveedor solo ofrece Java para Android ARM64")
	}
	if major > 0 && major != pojavAndroidJRE17.major {
		return []java.Release{}, nil
	}
	return []java.Release{{
		ID:            "pojav-android-jre17",
		Provider:      p.ID(),
		ProviderLabel: p.Info().Label,
		Version:       pojavAndroidJRE17.version,
		Major:         pojavAndroidJRE17.major,
		OS:            target.OS,
		Arch:          target.Arch,
		ImageType:     "JRE",
		ReleasedAt:    "2021-10-02",
		SizeBytes:     pojavAndroidJRE17.sizeBytes,
		DownloadURL:   pojavAndroidJRE17.download,
		SHA256:        pojavAndroidJRE17.sha256,
		FileName:      pojavAndroidJRE17.fileName,
		ArchiveType:   "tar.xz",
		Notes: "OpenJDK 17.0.5 ARM64 con los parches Android de PojavLauncherTeam. " +
			"Es el JRE que StepRuntime necesita para Minecraft 1.12.2 en Android.",
	}}, nil
}

func (p *PojavAndroidProvider) Validate(release java.Release) error {
	if release.Provider != p.ID() || release.OS != "android" || release.Arch != "arm64" {
		return fmt.Errorf("compilación no compatible con StepRuntime (Android ARM64)")
	}
	if release.Major != pojavAndroidJRE17.major || release.Version != pojavAndroidJRE17.version {
		return fmt.Errorf("versión de Pojav JRE no disponible: %s", release.Version)
	}
	if err := validateURL(release.DownloadURL, pojavAndroidHosts); err != nil {
		return err
	}
	if !strings.EqualFold(strings.TrimSpace(release.SHA256), pojavAndroidJRE17.sha256) {
		return fmt.Errorf("checksum del JRE no coincide")
	}
	if strings.ToLower(strings.TrimSpace(release.ArchiveType)) != "tar.xz" {
		return fmt.Errorf("formato de archivo no soportado: %s", release.ArchiveType)
	}
	return nil
}

func (p *PojavAndroidProvider) Install(
	ctx context.Context,
	release java.Release,
	installDir string,
	progress java.ProgressFunc,
) (java.InstallResult, error) {
	if err := p.Validate(release); err != nil {
		return java.InstallResult{}, err
	}
	downloadDir := filepath.Join(installDir, "download")
	p.Phase(java.PhaseDownloading, "Descargando Pojav JRE 17…")
	if err := p.Download(ctx, java.DownloadSpec{
		URL:         pojavAndroidJRE17.download,
		Dest:        filepath.Join(downloadDir, pojavAndroidJRE17.fileName),
		SHA256:      pojavAndroidJRE17.sha256,
		ExpectedLen: pojavAndroidJRE17.sizeBytes,
	}, func(downloaded, _ int64) {
		if progress != nil {
			progress(downloaded, pojavAndroidJRE17.sizeBytes)
		}
	}); err != nil {
		return java.InstallResult{}, err
	}

	p.Phase(java.PhaseExtracting, "Extrayendo el JRE…")
	if err := java.ExtractArchive(filepath.Join(downloadDir, pojavAndroidJRE17.fileName), "tar.xz", installDir); err != nil {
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
