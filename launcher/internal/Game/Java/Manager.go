package java

import (
	"context"
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"runtime"
	"sort"
	"sync"
	"time"
)

// Manager descarga y mantiene los Javas del launcher. Los archivos viven en
// <WorkDir>/runtime/<proveedor>/<id>/ y cada instalación lleva su metadata en
// launcher-java.json. Así conviven en runtime/ con el Java oficial de Mojang
// (runtime/<componente>/) y con StepRuntime (runtime/stepruntime/), sin una
// carpeta java/ separada. Los proveedores (Mojang, Adoptium, Azul Zulu…) están
// en el Registry: el gestor solo los consulta e instala.
type Manager struct {
	root     string
	registry *Registry

	mu      sync.RWMutex
	eventFn func(eventType string, data []byte)
	jobs    map[string]context.CancelFunc
}

// NewManager crea el gestor de Javas descargados.
func NewManager(root string, registry *Registry) *Manager {
	if registry == nil {
		registry = NewRegistry()
	}
	return &Manager{
		root:     root,
		registry: registry,
		jobs:     map[string]context.CancelFunc{},
	}
}

// Root devuelve la carpeta donde se guardan los Javas descargados.
func (m *Manager) Root() string {
	return m.root
}

// Registry devuelve el registro de proveedores que usa el gestor.
func (m *Manager) Registry() *Registry {
	return m.registry
}

// isProviderDir evita recorrer carpetas que no son de proveedores (runtime
// oficial, stepruntime…) ahora que todas conviven bajo runtime/.
func (m *Manager) isProviderDir(name string) bool {
	_, err := m.registry.Get(name)
	return err == nil
}

// ListProviders devuelve los proveedores disponibles.
func (m *Manager) ListProviders() []ProviderInfo {
	return m.registry.Infos()
}

// ListReleases consulta las compilaciones de un proveedor.
func (m *Manager) ListReleases(ctx context.Context, provider string, major int) ([]Release, error) {
	target, err := m.registry.Get(provider)
	if err != nil {
		return nil, err
	}
	releases, err := target.ListReleases(ctx, major)
	if err != nil {
		return nil, err
	}
	return capReleases(releases), nil
}

// maxReleases es el tope de compilaciones que se envían a la UI. El paginador
// del gestor muestra como máximo 25 por página, así que 500 es de sobra.
const maxReleases = 500

// capReleases recorta la lista al tope para no cargar cientos de fichas.
func capReleases(releases []Release) []Release {
	if len(releases) > maxReleases {
		return releases[:maxReleases]
	}
	return releases
}

// Platform devuelve la plataforma actual para la UI.
func (m *Manager) Platform() (PlatformInfo, error) {
	return Platform()
}

// Install arranca la descarga de una compilación y devuelve su id de trabajo.
func (m *Manager) Install(release Release) (string, error) {
	provider, err := m.registry.Get(release.Provider)
	if err != nil {
		return "", err
	}
	if err := provider.Validate(release); err != nil {
		return "", err
	}
	target, err := CurrentPlatform()
	if err != nil {
		return "", err
	}
	if release.OS != target.OS || release.Arch != target.Arch {
		return "", fmt.Errorf("la compilación no es para esta plataforma (%s %s)", release.OS, release.Arch)
	}
	id := buildInstallID(release)
	installDir := filepath.Join(m.root, release.Provider, id)
	if !pathWithin(m.root, installDir) {
		return "", fmt.Errorf("ruta de instalación inválida")
	}
	if _, err := os.Stat(filepath.Join(installDir, metaFileName)); err == nil {
		return "", fmt.Errorf("esa compilación ya está instalada")
	}
	// Restos de un intento anterior: se limpian antes de reintentar.
	if err := os.RemoveAll(installDir); err != nil {
		return "", err
	}
	if err := os.MkdirAll(installDir, 0755); err != nil {
		return "", err
	}

	ctx, cancel := context.WithCancel(context.Background())
	m.mu.Lock()
	if _, exists := m.jobs[id]; exists {
		m.mu.Unlock()
		cancel()
		return "", fmt.Errorf("ya hay una descarga de Java en curso")
	}
	m.jobs[id] = cancel
	m.mu.Unlock()

	go m.runInstall(ctx, id, release, installDir, provider)
	return id, nil
}

// Cancel detiene una descarga de Java en curso.
func (m *Manager) Cancel(id string) error {
	m.mu.RLock()
	cancel, ok := m.jobs[id]
	m.mu.RUnlock()
	if !ok {
		return fmt.Errorf("no hay una descarga de Java en curso con ese id")
	}
	cancel()
	return nil
}

// runInstall ejecuta la descarga y emite el progreso y el estado final.
func (m *Manager) runInstall(
	ctx context.Context,
	id string,
	release Release,
	installDir string,
	provider Provider,
) {
	defer func() {
		m.mu.Lock()
		delete(m.jobs, id)
		m.mu.Unlock()
	}()

	m.broadcast(EventState, id, State{ID: id, State: PhaseDownloading, Message: "Descargando Java…"})
	// La transferencia ocupa el 0–85 % del total: el resto se reserva para
	// verificar, extraer y registrar, que antes ocurrían en silencio con la
	// barra clavada en 100 %.
	progress := func(downloaded, total int64) {
		percent := 0.0
		if total > 0 {
			percent = float64(downloaded) * 85 / float64(total)
		}
		m.broadcast(EventProgress, id, Progress{
			ID:         id,
			Phase:      PhaseDownloading,
			Downloaded: downloaded,
			Total:      total,
			Percent:    percent,
			Message:    "Descargando archivos…",
		})
	}

	phasePercents := map[string]float64{
		PhaseVerifying:  88,
		PhaseExtracting: 92,
		PhaseInstalling: 97,
	}
	phase := func(name, message string) {
		// "downloading" ya lleva su propio porcentaje acumulado: solo cambia
		// el texto (p. ej. al pasar al segundo archivo del binpack).
		if name != PhaseDownloading {
			m.broadcast(EventProgress, id, Progress{
				ID:            id,
				Phase:         name,
				Percent:       phasePercents[name],
				Message:       message,
				Indeterminate: true,
			})
		}
		m.broadcast(EventState, id, State{ID: id, State: name, Message: message})
	}
	if reporter, ok := provider.(PhaseReporter); ok {
		reporter.SetPhaseFunc(phase)
	}

	fail := func(err error) {
		_ = os.RemoveAll(installDir)
		state := "error"
		if ctx.Err() != nil {
			state = "cancelled"
		}
		m.broadcast(EventState, id, State{ID: id, State: state, Message: err.Error()})
	}

	result, err := provider.Install(ctx, release, installDir, progress)
	if err != nil {
		fail(err)
		return
	}
	// Si el usuario canceló durante la extracción, no se registra como instalado.
	if ctx.Err() != nil {
		fail(ctx.Err())
		return
	}
	phase(PhaseInstalling, "Registrando la instalación…")
	home := result.HomeDir
	if home == "" {
		fail(fmt.Errorf("la descarga no contiene un Java válido"))
		return
	}
	// Los binarios necesitan permiso de ejecución (Windows no lo usa).
	EnsureExecutables(home)
	relativeHome, err := filepath.Rel(installDir, home)
	if err != nil {
		fail(err)
		return
	}
	javaName := "java"
	if isWindowsPlatform() {
		javaName = "java.exe"
	}
	relativeJava := filepath.Join(relativeHome, "bin", javaName)
	size := dirSize(installDir)
	source := result.Source
	if source == "" {
		source = release.DownloadURL
	}
	meta := installationMeta{
		ID:            id,
		Provider:      release.Provider,
		ProviderLabel: release.ProviderLabel,
		Version:       release.Version,
		Major:         release.Major,
		OS:            release.OS,
		Arch:          release.Arch,
		ImageType:     release.ImageType,
		ReleasedAt:    release.ReleasedAt,
		InstalledAt:   nowStamp(),
		SizeBytes:     size,
		HomeDir:       relativeHome,
		JavaPath:      relativeJava,
		Source:        source,
	}
	raw, err := json.MarshalIndent(meta, "", "  ")
	if err != nil {
		fail(err)
		return
	}
	if err := os.WriteFile(filepath.Join(installDir, metaFileName), raw, 0644); err != nil {
		fail(err)
		return
	}

	installation, err := m.readInstallation(installDir)
	if err != nil {
		fail(err)
		return
	}
	m.broadcast(EventProgress, id, Progress{ID: id, Phase: PhaseDone, Downloaded: size, Total: size, Percent: 100, Message: "Listo"})
	m.broadcast(EventState, id, State{ID: id, State: "installed", Message: "Java instalado", Installation: &installation})
}

// Installed lista los Javas descargados que siguen presentes en disco.
func (m *Manager) Installed() []Installation {
	entries, err := os.ReadDir(m.root)
	if err != nil {
		return []Installation{}
	}
	result := make([]Installation, 0)
	for _, providerEntry := range entries {
		if !providerEntry.IsDir() || !m.isProviderDir(providerEntry.Name()) {
			continue
		}
		providerDir := filepath.Join(m.root, providerEntry.Name())
		installs, err := os.ReadDir(providerDir)
		if err != nil {
			continue
		}
		for _, installEntry := range installs {
			if !installEntry.IsDir() {
				continue
			}
			installation, err := m.readInstallation(filepath.Join(providerDir, installEntry.Name()))
			if err != nil {
				continue
			}
			result = append(result, installation)
		}
	}
	sort.SliceStable(result, func(i, j int) bool {
		return result[i].InstalledAt > result[j].InstalledAt
	})
	return result
}

// WaitInstall espera a que termine un trabajo arrancado con Install y devuelve
// la instalación resultante. Sirve para el aprovisionamiento automático del
// JRE en Android: el lanzamiento necesita el binario antes de seguir y no hay
// un canal síncrono entre la descarga y el motor.
func (m *Manager) WaitInstall(ctx context.Context, id string) (Installation, error) {
	ticker := time.NewTicker(200 * time.Millisecond)
	defer ticker.Stop()
	for {
		m.mu.RLock()
		_, running := m.jobs[id]
		m.mu.RUnlock()
		if !running {
			for _, installation := range m.Installed() {
				if installation.ID == id {
					return installation, nil
				}
			}
			return Installation{}, fmt.Errorf("la instalación de Java no terminó correctamente")
		}
		select {
		case <-ctx.Done():
			_ = m.Cancel(id)
			return Installation{}, ctx.Err()
		case <-ticker.C:
		}
	}
}

// Remove borra una instalación descargada (solo dentro de la carpeta del
// gestor). Devuelve error si no existe.
func (m *Manager) Remove(id string) error {
	entries, err := os.ReadDir(m.root)
	if err != nil {
		return fmt.Errorf("no se encontró esa instalación de Java")
	}
	for _, providerEntry := range entries {
		if !providerEntry.IsDir() || !m.isProviderDir(providerEntry.Name()) {
			continue
		}
		installDir := filepath.Join(m.root, providerEntry.Name(), SafeIDPart(id))
		raw, readErr := os.ReadFile(filepath.Join(installDir, metaFileName))
		if readErr != nil {
			continue
		}
		var meta installationMeta
		if json.Unmarshal(raw, &meta) != nil || meta.ID != id {
			continue
		}
		if !pathWithin(m.root, installDir) {
			return fmt.Errorf("ruta de instalación inválida")
		}
		if err := os.RemoveAll(installDir); err != nil {
			return err
		}
		// Si el proveedor se queda sin instalaciones se elimina su carpeta.
		if left, _ := os.ReadDir(filepath.Join(m.root, providerEntry.Name())); len(left) == 0 {
			_ = os.Remove(filepath.Join(m.root, providerEntry.Name()))
		}
		return nil
	}
	return fmt.Errorf("no se encontró esa instalación de Java")
}

// readInstallation lee la metadata de una carpeta y valida el binario.
func (m *Manager) readInstallation(installDir string) (Installation, error) {
	raw, err := os.ReadFile(filepath.Join(installDir, metaFileName))
	if err != nil {
		return Installation{}, err
	}
	var meta installationMeta
	if err := json.Unmarshal(raw, &meta); err != nil {
		return Installation{}, err
	}
	homeDir := filepath.Join(installDir, meta.HomeDir)
	javaPath := filepath.Join(installDir, meta.JavaPath)
	if !pathWithin(m.root, javaPath) {
		return Installation{}, fmt.Errorf("ruta de Java fuera de la carpeta del launcher")
	}
	if info, err := os.Stat(javaPath); err != nil || info.IsDir() {
		return Installation{}, fmt.Errorf("el binario de Java ya no existe")
	}
	return Installation{
		ID:            meta.ID,
		Provider:      meta.Provider,
		ProviderLabel: meta.ProviderLabel,
		Version:       meta.Version,
		Major:         meta.Major,
		OS:            meta.OS,
		Arch:          meta.Arch,
		ImageType:     meta.ImageType,
		ReleasedAt:    meta.ReleasedAt,
		InstalledAt:   meta.InstalledAt,
		SizeBytes:     meta.SizeBytes,
		HomeDir:       homeDir,
		JavaPath:      javaPath,
		Source:        meta.Source,
	}, nil
}

const metaFileName = "launcher-java.json"

// buildInstallID compone un id estable y seguro para la carpeta. Se prefiere
// el id único de la compilación porque dos builds del mismo número de
// versión (por ejemplo, distintas distribuciones de Zulu) no deben compartir
// carpeta.
func buildInstallID(release Release) string {
	if release.ID != "" {
		return SafeIDPart(release.ID)
	}
	return SafeIDPart(release.Provider) + "-" + SafeIDPart(release.Version) + "-" + SafeIDPart(release.OS) + "-" + SafeIDPart(release.Arch)
}

// isWindowsPlatform indica si la plataforma actual es Windows.
func isWindowsPlatform() bool {
	return runtime.GOOS == "windows"
}

// dirSize suma el tamaño de una carpeta (best-effort).
func dirSize(root string) int64 {
	var total int64
	_ = filepath.WalkDir(root, func(_ string, entry os.DirEntry, err error) error {
		if err != nil || entry.IsDir() {
			return nil
		}
		if info, statErr := entry.Info(); statErr == nil {
			total += info.Size()
		}
		return nil
	})
	return total
}

// nowStamp devuelve la fecha de instalación en RFC3339.
func nowStamp() string {
	return time.Now().UTC().Format(time.RFC3339)
}
