package instance

import (
	"fmt"
	"path/filepath"
	"time"

	"StepLauncher/internal/Game/Downloads"
)

func (m *InstanceManager) AddVersion(name string, req AddVersionReq) (*downloads.Download, error) {
	return m.addVersion(name, req, false)
}

// AddVersionSystem descarga una versión saltando el bloqueo de provisioning.
// Solo la usa el flujo interno del motor para la instancia en creación.
func (m *InstanceManager) AddVersionSystem(name string, req AddVersionReq) (*downloads.Download, error) {
	return m.addVersion(name, req, true)
}

func (m *InstanceManager) addVersion(name string, req AddVersionReq, system bool) (*downloads.Download, error) {
	if !system {
		if err := m.assertUsable(name); err != nil {
			return nil, err
		}
	}
	if req.Version == "" {
		return nil, fmt.Errorf("version is required")
	}
	if _, err := m.readMetadata(name); err != nil {
		return nil, fmt.Errorf("instance %s not found", name)
	}
	if m.sharedDlMgr == nil {
		return nil, fmt.Errorf("download manager not available")
	}

	filter := buildDownloadFilter(req.Version, req)

	instPath, err := m.instancePath(name)
	if err != nil {
		return nil, fmt.Errorf("instance path: %w", err)
	}
	filter.InstanceVersionDir = filepath.Join(instPath, "versions", req.Version)

	// Si el frontend no especifica reintentos, se deja en 0 para que el
	// Manager use su MaxRetries configurado (respeta el ajuste
	// "Reintentos máximos" del usuario).
	maxRetries := 0
	if req.MaxRetries != nil {
		maxRetries = *req.MaxRetries
	}
	// Si el frontend no especifica concurrencia, se deja en 0 para que el
	// Manager use su MaxConcurrency configurado (respeta el ajuste
	// "Archivos a la vez" del usuario). Antes era 24 fijo y no respetaba la
	// configuración del game.
	maxConcurrency := 0
	if req.MaxConcurrency != nil {
		maxConcurrency = *req.MaxConcurrency
	}
	// Sin valor explícito vale el "Omitir verificación" global del game.
	skipVerify := m.sharedDlMgr.GetDefaultSkipVerify()
	if req.SkipVerify != nil {
		skipVerify = *req.SkipVerify
	}

	dl := m.sharedDlMgr.Start(req.Version, filter, maxRetries, maxConcurrency, skipVerify, 0, 0)

	m.mu.Lock()
	m.nextDLID++
	id := fmt.Sprintf("inst-dl-%d", m.nextDLID)
	m.downloads[id] = &instanceDownload{
		ID:           id,
		InstanceName: name,
		Version:      req.Version,
		DownloadID:   dl.ID,
		StartTime:    time.Now(),
	}
	m.mu.Unlock()

	go func() {
		dl.Wait()
		info := m.sharedDlMgr.GetInfo(dl.ID)

		m.mu.Lock()
		delete(m.downloads, id)
		m.mu.Unlock()

		if info != nil && info.State == downloads.StateCompleted {
			if err := m.addVersionToMetadata(name, req.Version); err != nil {
				m.log("ERROR: add version to metadata: %v", err)
			} else {
				m.log("Instance %s: version %s ready", name, req.Version)
				m.fireVersionReady(name, req.Version)
			}
		} else {
			errStr := "unknown"
			if info != nil {
				errStr = info.Error
			}
			m.log("Download failed for %s: %s", req.Version, errStr)
		}
	}()

	return dl, nil
}
