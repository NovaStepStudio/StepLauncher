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

// openjdkAndroidHosts son los hosts de los que se aceptan los binpacks JRE.
// Es el repositorio archivado de Zalith, leído en StepRuntime/runtime/JAVA.md.
var openjdkAndroidHosts = []string{"raw.githubusercontent.com"}

const openjdkAndroidBaseURL = "https://raw.githubusercontent.com/ZalithLauncher/ZalithLauncher/main/ZalithLauncher/src/main/assets/components/"

// openJDKAndroidPack describe uno de los dos tar.xz que forman un binpack.
// Los checksums se calcularon sobre los archivos del repositorio de origen y
// se comprueban al descargar: el proyecto Zalith no verificaba sus binpacks.
type openJDKAndroidPack struct {
	version       string
	major         int
	released      string
	universalSHA  string
	universalSize int64
	binarySHA     string
	binarySize    int64
}

// openJDKAndroidPacks es la matriz de versiones de StepRuntime/runtime/JAVA.md.
// Cada entrada publica dos archivos: universal.tar.xz (conf, legal, clases) y
// bin-arm64.tar.xz (bin/java y las .so aarch64), que se extraen juntos.
var openJDKAndroidPacks = []openJDKAndroidPack{
	{
		version:       "1.8.0_442",
		major:         8,
		released:      "2025-04-15",
		universalSHA:  "150072cfa1d9e037c31e4bf9770aa5470ae46d0bfefd366b7ce5b2f940ede3f3",
		universalSize: 9540292,
		binarySHA:     "deed9083a1047af1afaf2d7f1a2de4ae39fadf62c52881f075793e80274956cf",
		binarySize:    4347796,
	},
	{
		version:       "17.0.10",
		major:         17,
		released:      "2024-01-16",
		universalSHA:  "d14ffda3b15b93a7000de26be864dd81b15f7eae8dbebe5ee71074973492a73b",
		universalSize: 17070632,
		binarySHA:     "67f4510b0fa9c64ed851f4af924a5a8898538ada453f66d64542b72a0f04f92d",
		binarySize:    4640448,
	},
	{
		version:       "21.0.1",
		major:         21,
		released:      "2023-10-17",
		universalSHA:  "57bd118b3696d572257c5f4be1762379eb6a81361a17da1c4b0b9f7131dd6d7c",
		universalSize: 18974588,
		binarySHA:     "9889de6d0526e0c9708ea18c6e7e41a7c3d5ae366a02524ae3a392274d3462b5",
		binarySize:    6847128,
	},
	{
		version:       "25.0.3",
		major:         25,
		released:      "2026-04-21",
		universalSHA:  "6eadfff7ac7da1677ed1c5f7f6e92b08d0ae7e7ef97c190fd6593d97dddd8058",
		universalSize: 32837316,
		binarySHA:     "ba5628b01434d97c48279ee8738150d87ab9ed9198b8c75a6946fadd7d68fafd",
		binarySize:    5400880,
	},
}

// OpenJDKAndroidProvider instala el OpenJDK multiarch aarch64 que StepRuntime
// necesita en Android (linaje Pojav/Zalith). Es el único proveedor válido en
// una APK: los JRE de Mojang, Temurin y Zulu son x86/macOS/Windows.
type OpenJDKAndroidProvider struct {
	java.BaseProvider
}

// NewOpenJDKAndroidProvider crea el proveedor con el cliente HTTP del motor.
func NewOpenJDKAndroidProvider(client *http.Client) *OpenJDKAndroidProvider {
	p := &OpenJDKAndroidProvider{}
	p.SetHTTPClient(client)
	return p
}

// ID devuelve el identificador estable del proveedor.
func (p *OpenJDKAndroidProvider) ID() string {
	return "openjdk-android"
}

// Info describe el proveedor para la interfaz.
func (p *OpenJDKAndroidProvider) Info() java.ProviderInfo {
	return java.ProviderInfo{
		ID:            p.ID(),
		Label:         "OpenJDK para Android",
		Description:   "OpenJDK multiarch aarch64 (binpack Internal) para StepRuntime en Android.",
		Homepage:      "https://github.com/ZalithLauncher/ZalithLauncher",
		Logo:          "openjdk",
		SupportsMajor: true,
		Majors:        []int{8, 17, 21, 25},
	}
}

// openjdkAndroidURL compone la URL de uno de los dos archivos del binpack.
func openjdkAndroidURL(major int, file string) string {
	return fmt.Sprintf("%sjre-%d/%s", openjdkAndroidBaseURL, major, file)
}

// ListReleases publica las cuatro compilaciones aarch64 disponibles.
func (p *OpenJDKAndroidProvider) ListReleases(_ context.Context, major int) ([]java.Release, error) {
	target, err := java.CurrentPlatform()
	if err != nil {
		return nil, err
	}
	if target.OS != "android" || target.Arch != "arm64" {
		return nil, fmt.Errorf("este proveedor solo ofrece Java para Android ARM64")
	}
	result := make([]java.Release, 0, len(openJDKAndroidPacks))
	for _, pack := range openJDKAndroidPacks {
		if major > 0 && major != pack.major {
			continue
		}
		folder := fmt.Sprintf("jre-%d", pack.major)
		result = append(result, java.Release{
			ID:            "openjdk-android-" + java.SafeIDPart(folder),
			Provider:      p.ID(),
			ProviderLabel: p.Info().Label,
			Version:       pack.version,
			Major:         pack.major,
			OS:            target.OS,
			Arch:          target.Arch,
			ImageType:     "JRE",
			ReleasedAt:    pack.released,
			SizeBytes:     pack.universalSize + pack.binarySize,
			DownloadURL:   openjdkAndroidURL(pack.major, "universal.tar.xz"),
			SHA256:        pack.universalSHA,
			FileName:      "universal.tar.xz",
			ArchiveType:   "tar.xz",
			Notes: "Binpack OpenJDK multiarch aarch64: universal.tar.xz + bin-arm64.tar.xz, " +
				"verificados por SHA-256. Java 25 (Internal-25) es el que pide Minecraft 26.1+.",
		})
	}
	return result, nil
}

// Validate comprueba que la compilación sea del binpack Android correcto.
func (p *OpenJDKAndroidProvider) Validate(release java.Release) error {
	if release.Provider != p.ID() || release.OS != "android" || release.Arch != "arm64" {
		return fmt.Errorf("compilación no compatible con StepRuntime (Android ARM64)")
	}
	pack, ok := findOpenJDKAndroidPack(release.Major)
	if !ok || pack.version != release.Version {
		return fmt.Errorf("versión de OpenJDK Android no disponible: %s", release.Version)
	}
	if err := validateURL(release.DownloadURL, openjdkAndroidHosts); err != nil {
		return err
	}
	if err := validateURL(openjdkAndroidURL(release.Major, "bin-arm64.tar.xz"), openjdkAndroidHosts); err != nil {
		return err
	}
	if !strings.EqualFold(strings.TrimSpace(release.SHA256), pack.universalSHA) {
		return fmt.Errorf("checksum del binpack no coincide")
	}
	if strings.ToLower(strings.TrimSpace(release.ArchiveType)) != "tar.xz" {
		return fmt.Errorf("formato de archivo no soportado: %s", release.ArchiveType)
	}
	return nil
}

// Install descarga los dos tar.xz (con verificación SHA-256 incluida) y los
// extrae sobre el mismo directorio: universal primero y bin-arm64 después.
func (p *OpenJDKAndroidProvider) Install(
	ctx context.Context,
	release java.Release,
	installDir string,
	progress java.ProgressFunc,
) (java.InstallResult, error) {
	pack, ok := findOpenJDKAndroidPack(release.Major)
	if !ok {
		return java.InstallResult{}, fmt.Errorf("versión de OpenJDK Android no disponible")
	}
	type archive struct {
		name string
		url  string
		sha  string
		size int64
	}
	archives := []archive{
		{"universal.tar.xz", openjdkAndroidURL(pack.major, "universal.tar.xz"), pack.universalSHA, pack.universalSize},
		{"bin-arm64.tar.xz", openjdkAndroidURL(pack.major, "bin-arm64.tar.xz"), pack.binarySHA, pack.binarySize},
	}
	total := pack.universalSize + pack.binarySize
	downloadDir := filepath.Join(installDir, "download")
	var completed int64
	for _, item := range archives {
		base := completed
		p.Phase(java.PhaseDownloading, "Descargando "+item.name+"…")
		if err := p.Download(ctx, java.DownloadSpec{
			URL:         item.url,
			Dest:        filepath.Join(downloadDir, item.name),
			SHA256:      item.sha,
			ExpectedLen: item.size,
		}, func(downloaded, _ int64) {
			if progress != nil {
				progress(base+downloaded, total)
			}
		}); err != nil {
			return java.InstallResult{}, err
		}
		completed += item.size
		p.Phase(java.PhaseExtracting, "Extrayendo "+item.name+"…")
		if err := java.ExtractArchive(filepath.Join(downloadDir, item.name), "tar.xz", installDir); err != nil {
			return java.InstallResult{}, err
		}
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

func findOpenJDKAndroidPack(major int) (openJDKAndroidPack, bool) {
	for _, pack := range openJDKAndroidPacks {
		if pack.major == major {
			return pack, true
		}
	}
	return openJDKAndroidPack{}, false
}
