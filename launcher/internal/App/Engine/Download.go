package engine

import (
	"StepLauncher/internal/Game/Downloads"
)

type DownloadFilter = downloads.DownloadFilter
type DownloadProgress = downloads.DownloadProgress
type DownloadState = downloads.DownloadState
type Download = downloads.Download

const (
	StatePending     = downloads.StatePending
	StateDownloading = downloads.StateDownloading
	StatePaused      = downloads.StatePaused
	StateCancelled   = downloads.StateCancelled
	StateCompleted   = downloads.StateCompleted
	StateError       = downloads.StateError
	StateVerifying   = downloads.StateVerifying
	StateReDownload  = downloads.StateReDownload
)

type DownloadInfo struct {
	ID      string        `json:"id"`
	Version string        `json:"version"`
	State   DownloadState `json:"state"`
	Error   string        `json:"error,omitempty"`
}

func (e *Engine) StartDownload(version string, filter DownloadFilter, maxRetries, maxConcurrency int, skipVerify bool, stallTimeoutMs, maxStallRetries int) *DownloadInfo {
	dl := e.downloader.Start(version, filter, maxRetries, maxConcurrency, skipVerify, stallTimeoutMs, maxStallRetries)
	return &DownloadInfo{ID: dl.ID, Version: dl.Version, State: dl.State, Error: dl.Error}
}

func (e *Engine) StartFullDownload(version string) *DownloadInfo {
	cfg := e.GetConfig()
	filter := downloads.DownloadFilter{
		Version:   version,
		Client:    true,
		Libraries: true,
		Natives:   true,
		Assets:    true,
		Java:      cfg.DownloadJavaEnabled(),
	}
	skipVerify := cfg.SkipVerify || !cfg.VerifyIntegrity
	return e.StartDownload(version, filter, cfg.MaxRetries, 0, skipVerify, cfg.StallTimeoutMs, cfg.MaxStallRetries)
}

func (e *Engine) GetDownloadStatus(id string) (*DownloadProgress, error) {
	return e.downloader.Status(id)
}

// VersionOfDownload devuelve la versión de una descarga por su id (vacío si no
// la conoce). Lo usan los avisos del sistema al terminar una instalación.
func (e *Engine) VersionOfDownload(id string) string {
	if e == nil || e.downloader == nil {
		return ""
	}
	if dl := e.downloader.Get(id); dl != nil {
		return dl.Version
	}
	return ""
}

// InspectVersion calcula el plan de descarga de una versión sin
// descargarla (archivos y bytes totales, en disco y pendientes).
func (e *Engine) InspectVersion(version string) (*downloads.InspectResult, error) {
	cfg := e.GetConfig()
	filter := downloads.DownloadFilter{
		Version:   version,
		Client:    true,
		Libraries: true,
		Natives:   true,
		Assets:    true,
		Java:      cfg.DownloadJavaEnabled(),
	}
	return e.downloader.Inspect(version, filter)
}

func (e *Engine) PauseDownload(id string) error {
	return e.downloader.Pause(id)
}

func (e *Engine) ResumeDownload(id string) error {
	return e.downloader.Resume(id)
}

func (e *Engine) CancelDownload(id string) error {
	return e.downloader.Cancel(id)
}

func (e *Engine) ListDownloads() []*DownloadInfo {
	list := e.downloader.List()
	infos := make([]*DownloadInfo, 0, len(list))
	for _, dl := range list {
		infos = append(infos, &DownloadInfo{
			ID: dl.ID, Version: dl.Version,
			State: dl.State, Error: dl.Error,
		})
	}
	return infos
}

func (e *Engine) GetDownload(id string) *DownloadInfo {
	info := e.downloader.GetInfo(id)
	if info == nil {
		return nil
	}
	return &DownloadInfo{
		ID: info.ID, Version: info.Version,
		State: info.State, Error: info.Error,
	}
}
