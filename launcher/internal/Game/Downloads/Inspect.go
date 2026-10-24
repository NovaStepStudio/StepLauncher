package downloads

import (
	"fmt"
	"os"
)

// InspectResult es el plan de descarga de una versión sin descargarla:
// cuántos archivos y bytes trae el plan oficial, cuántos ya están en
// disco y cuántos faltan, por sección. La UI lo usa para mostrar los
// metadatos reales antes de descargar (sin cifras inventadas).
type InspectResult struct {
	// Versión inspeccionada (p. ej. "1.21.10").
	Version string `json:"version"`
	// Archivos y bytes totales del plan oficial.
	FilesTotal int   `json:"filesTotal"`
	BytesTotal int64 `json:"bytesTotal"`
	// Archivos y bytes que ya están en disco con el tamaño esperado.
	FilesExisting int   `json:"filesExisting"`
	BytesExisting int64 `json:"bytesExisting"`
	// Archivos y bytes que realmente faltan por descargar.
	FilesPending int   `json:"filesPending"`
	BytesPending int64 `json:"bytesPending"`
	// Desglose por sección (cliente, librerías, recursos, java…).
	Sections []SectionProgress `json:"sections"`
}

// Inspect calcula el plan de descarga de una versión sin descargar nada:
// resuelve el manifiesto y la ficha oficial (con la misma caché que la
// descarga real), arma las tareas con BuildTasks y comprueba en disco
// cuáles ya existen con el tamaño esperado (misma regla que preScan).
// No toca el estado del Manager: es solo lectura, sin locks retenidos
// en I/O y sin crear descargas.
func (m *Manager) Inspect(version string, filter DownloadFilter) (*InspectResult, error) {
	if version == "" {
		return nil, fmt.Errorf("inspect: versión vacía")
	}
	if !filter.Client && !filter.Libraries && !filter.Natives && !filter.Assets && !filter.Java {
		filter.Client = true
		filter.Libraries = true
		filter.Natives = true
		filter.Assets = true
		filter.Java = true
	}
	// Interruptor "Descargar Java oficial de Mojang": igual que en Start.
	if !m.downloadJavaEnabled() && filter.Java {
		filter.Java = false
	}

	cfg := m.configSnapshot()

	var manifest Manifest
	if err := FetchJSON(cfg, "https://piston-meta.mojang.com/mc/game/version_manifest_v2.json", "manifest", &manifest); err != nil {
		return nil, fmt.Errorf("inspect manifest: %w", err)
	}

	var verURL string
	for _, v := range manifest.Versions {
		if v.ID == version {
			verURL = v.URL
			break
		}
	}
	if verURL == "" {
		return nil, fmt.Errorf("inspect: versión %s no encontrada", version)
	}

	var ver VersionJSON
	if err := FetchJSON(cfg, verURL, "version/"+version, &ver); err != nil {
		return nil, fmt.Errorf("inspect version json: %w", err)
	}
	NormalizeVersion(&ver)

	tasks, err := BuildTasks(cfg, &ver, version, filter)
	if err != nil {
		return nil, fmt.Errorf("inspect build tasks: %w", err)
	}

	result := &InspectResult{Version: version, Sections: []SectionProgress{}}
	bySection := make(map[string]*SectionProgress)
	order := []string{}
	sectionOf := func(name string) *SectionProgress {
		if s, ok := bySection[name]; ok {
			return s
		}
		s := &SectionProgress{Name: name}
		bySection[name] = s
		order = append(order, name)
		return s
	}

	// Limpieza de parciales de formato antiguo (.tmp): igual que preScan,
	// sin tocar el estado de ninguna descarga.
	for _, t := range tasks {
		if _, err := os.Stat(t.Dest + ".tmp"); err == nil {
			os.Remove(t.Dest + ".tmp")
		}

		existing := false
		if st, err := os.Stat(t.Dest); err == nil {
			existing = t.Size <= 0 || st.Size() == t.Size
		}

		result.FilesTotal++
		result.BytesTotal += t.Size
		sectionOf(t.Section).TotalFiles++
		if t.Size > 0 {
			sectionOf(t.Section).MBTotal += float64(t.Size) / 1024 / 1024
		}

		if existing {
			result.FilesExisting++
			result.BytesExisting += t.Size
			sectionOf(t.Section).DoneFiles++
			if t.Size > 0 {
				sectionOf(t.Section).MBDownloaded += float64(t.Size) / 1024 / 1024
			}
		}
	}

	result.FilesPending = result.FilesTotal - result.FilesExisting
	result.BytesPending = result.BytesTotal - result.BytesExisting
	for _, name := range order {
		result.Sections = append(result.Sections, *bySection[name])
	}
	return result, nil
}
