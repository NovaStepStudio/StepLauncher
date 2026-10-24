package launch

import (
	"os"
	"path/filepath"
	"runtime"
	"strings"

	downloads "StepLauncher/internal/Game/Downloads"
	utils "StepLauncher/internal/System/Utils"
)

type ClasspathEntry struct {
	Path   string
	Exists bool
}

func BuildClasspath(libraries []downloads.Library, librariesDir, versionsDir, version string) (string, []ClasspathEntry) {
	return BuildClasspathWithClient(libraries, librariesDir, versionsDir, version, "")
}

// BuildClasspathWithClient construye el classpath usando un jar de cliente
// concreto en lugar del original de Mojang (<versionsDir>/<version>/<version>.jar).
// Se usa para el intercambio por la versión desofuscada del cliente: el
// original se conserva en disco, pero el juego arranca con el remapeado.
// Si clientJar viene vacío se usa la ruta por defecto.
func BuildClasspathWithClient(libraries []downloads.Library, librariesDir, versionsDir, version, clientJar string) (string, []ClasspathEntry) {
	entries := make([]ClasspathEntry, 0, len(libraries)+1)

	seen := make(map[string]struct{}, len(libraries)+1)
	addEntry := func(path string) {
		key := filepath.Clean(path)
		if runtime.GOOS == "windows" {
			key = strings.ToLower(key)
		}
		if _, dup := seen[key]; dup {
			return
		}
		seen[key] = struct{}{}
		entries = append(entries, ClasspathEntry{Path: path, Exists: fileExists(path)})
	}

	if clientJar == "" {
		clientJar = filepath.Join(versionsDir, version, version+".jar")
	}
	addEntry(clientJar)

	for _, lib := range libraries {
		if !downloads.MatchRules(lib.Rules) {
			continue
		}

		if downloads.IsNativeClassifierEntry(lib) {
			continue
		}

		if downloads.IsNativeLibrary(lib) {
			if lib.Natives == nil {
				continue
			}
			if lib.Downloads == nil || lib.Downloads.Artifact == nil || lib.Downloads.Artifact.Path == "" {
				continue
			}
		}

		var libPath string
		if lib.Downloads != nil && lib.Downloads.Artifact != nil && lib.Downloads.Artifact.Path != "" {
			libPath = lib.Downloads.Artifact.Path
		} else if lib.Name != "" {
			libPath = utils.MavenPath(lib.Name)
		}

		if libPath == "" {
			continue
		}

		addEntry(filepath.Join(librariesDir, libPath))
	}

	sep := ";"
	if runtime.GOOS != "windows" {
		sep = ":"
	}
	var parts []string
	for _, e := range entries {
		parts = append(parts, e.Path)
	}
	return strings.Join(parts, sep), entries
}

func NativesDir(nativesBaseDir, version string) string {
	return filepath.Join(nativesBaseDir, version, "natives")
}

func NativesSubDirs(nativesDir string) []string {
	var existing []string
	entries, err := os.ReadDir(nativesDir)
	if err != nil {
		return []string{nativesDir}
	}
	for _, e := range entries {
		if e.IsDir() {
			existing = append(existing, filepath.Join(nativesDir, e.Name()))
		}
	}
	if len(existing) == 0 {
		existing = append(existing, nativesDir)
	}
	return existing
}

func RecheckClasspathEntries(entries []ClasspathEntry) []ClasspathEntry {
	updated := make([]ClasspathEntry, len(entries))
	for i, e := range entries {
		updated[i] = ClasspathEntry{Path: e.Path, Exists: fileExists(e.Path)}
	}
	return updated
}

func ResolveLibraryDownload(lib downloads.Library, librariesDir string) (dest, url, sha1 string, size int64) {
	if lib.Downloads != nil && lib.Downloads.Artifact != nil {
		a := lib.Downloads.Artifact
		artifactURL := a.URL
		if artifactURL == "" && a.Path != "" {
			artifactURL = downloads.LibraryRepositoryBase(lib) + "/" + a.Path
		}
		if artifactURL != "" {
			p := a.Path
			if p == "" {
				// Algunos version.json de terceros (p. ej. BatMod) omiten el
				// campo path: se deriva de la coordenada maven.
				p = utils.MavenPath(lib.Name)
			}
			return filepath.Join(librariesDir, p), artifactURL, a.SHA1, a.Size
		}
	}
	if lib.Name != "" && !downloads.IsNativeLibrary(lib) {
		p := utils.MavenPath(lib.Name)
		base := downloads.LibraryRepositoryBase(lib)
		if base == "" {
			return "", "", "", 0
		}
		return filepath.Join(librariesDir, p), strings.TrimRight(base, "/") + "/" + p, "", 0
	}
	return "", "", "", 0
}

func fileExists(path string) bool {
	_, err := os.Stat(path)
	return err == nil
}
