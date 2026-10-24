package services

import (
	"StepLauncher/internal/App"
	engine "StepLauncher/internal/App/Engine"
	"StepLauncher/internal/Config"
	launcherassets "StepLauncher/internal/Media/Assets"
	"StepLauncher/internal/System/Fonts"
	"errors"
)

// AppearanceService gestiona personalizacion visual y assets.
type AppearanceService struct {
	handler *app.App
	engine  *engine.Engine
}

func NewAppearanceService(handler *app.App, eng *engine.Engine) *AppearanceService {
	return &AppearanceService{handler: handler, engine: eng}
}

type ScreenshotInfo = app.ScreenshotInfo

func (s *AppearanceService) AddMusic(name, src string) (string, error) {
	if s.handler == nil {
		return "", errors.New("handler no disponible")
	}
	return s.handler.AddMusic(name, src)
}

func (s *AppearanceService) DeleteFontFile(name string) error {
	if s.handler == nil {
		return errors.New("handler no disponible")
	}
	return s.handler.DeleteFontFile(name)
}

func (s *AppearanceService) DownloadGalleryImageAsBackground(url, author, modName, title string) (string, error) {
	if s.handler == nil {
		return "", errors.New("handler no disponible")
	}
	return s.handler.DownloadGalleryImageAsBackground(url, author, modName, title)
}

func (s *AppearanceService) GetLauncherAssets() launcherassets.Assets {
	if s.handler == nil {
		return launcherassets.Default()
	}
	return s.handler.GetLauncherAssets()
}

// GetAppearance expone la apariencia guardada en launcher_config.json.
func (s *AppearanceService) GetAppearance() config.AppearanceConfig {
	if s.handler == nil {
		return config.DefaultAppearance()
	}
	return s.handler.GetConfig().Appearance
}

// UpdateAppearance persiste la apariencia del frontend en launcher_config.json.
func (s *AppearanceService) UpdateAppearance(a config.AppearanceConfig) {
	if s.handler != nil {
		s.handler.UpdateAppearance(a)
	}
}

// GetPersonalization expone la personalización clásica guardada.
func (s *AppearanceService) GetPersonalization() config.Personalization {
	if s.handler == nil {
		return config.Default().Personalization
	}
	return s.handler.GetConfig().Personalization
}

func (s *AppearanceService) GetUIScale() int {
	return s.handler.GetUIScale()
}

func (s *AppearanceService) ImportBackground(src, kind string) (string, error) {
	return s.handler.ImportBackground(src, kind)
}

func (s *AppearanceService) ImportFont(src string) (string, error) {
	if s.handler == nil {
		return "", errors.New("handler no disponible")
	}
	return s.handler.ImportFont(src)
}

func (s *AppearanceService) ListFontFiles() []string {
	if s.handler == nil {
		return []string{}
	}
	return s.handler.ListFontFiles()
}

func (s *AppearanceService) ListMusic() []launcherassets.MusicSlot {
	if s.handler == nil {
		return []launcherassets.MusicSlot{}
	}
	return s.handler.ListMusic()
}

func (s *AppearanceService) ListScreenshots() ([]ScreenshotInfo, error) {
	if s.handler == nil {
		return nil, errors.New("handler no disponible")
	}
	return s.handler.ListScreenshots()
}

func (s *AppearanceService) SetScreenshotAsBackground(relPath string) (string, error) {
	if s.handler == nil {
		return "", errors.New("handler no disponible")
	}
	return s.handler.SetScreenshotAsBackground(relPath)
}

func (s *AppearanceService) PickBackgroundFile(kind string) (string, error) {
	return s.handler.PickBackgroundFile(kind)
}

func (s *AppearanceService) PickFontFile() (string, error) {
	if s.handler == nil {
		return "", errors.New("handler no disponible")
	}
	return s.handler.PickFontFile()
}

// SearchGoogleFonts busca familias en Google Fonts por texto (requiere
// internet; lo usa el diálogo de Tipografías en Ajustes > Apariencia).
func (s *AppearanceService) SearchGoogleFonts(query string) ([]fonts.Family, error) {
	if s.handler == nil {
		return nil, errors.New("handler no disponible")
	}
	return s.handler.SearchGoogleFonts(query)
}

// ImportGoogleFont baja una familia de Google Fonts a launcher/fonts y
// devuelve el nombre del archivo (el frontend la registra como tipografía).
func (s *AppearanceService) ImportGoogleFont(family string) (string, error) {
	if s.handler == nil {
		return "", errors.New("handler no disponible")
	}
	return s.handler.ImportGoogleFont(family)
}

func (s *AppearanceService) PickMusicFile() (string, error) {
	if s.handler == nil {
		return "", errors.New("handler no disponible")
	}
	return s.handler.PickMusicFile()
}

func (s *AppearanceService) ReadMusicFile(src string) ([]byte, error) {
	if s.handler == nil {
		return nil, errors.New("handler no disponible")
	}
	return s.handler.ReadMusicFile(src)
}

func (s *AppearanceService) RemoveMusic(name string) error {
	if s.handler == nil {
		return errors.New("handler no disponible")
	}
	return s.handler.RemoveMusic(name)
}

func (s *AppearanceService) SaveLauncherAssets(asset launcherassets.Assets) {
	if s.handler != nil {
		s.handler.SaveLauncherAssets(asset)
	}
}

func (s *AppearanceService) SetHideLauncher(v bool) {
	s.handler.SetHideLauncher(v)
}

// GetHideLauncher indica si el launcher se oculta al jugar.
func (s *AppearanceService) GetHideLauncher() bool {
	if s.handler == nil {
		return true
	}
	return s.handler.GetHideLauncher()
}

func (s *AppearanceService) SetUIScale(percent int) {
	s.handler.SetUIScale(percent)
}

func (s *AppearanceService) UpdatePersonalization(p config.Personalization) {
	s.handler.UpdatePersonalization(p)
}

// UpdateFontSlot actualiza tipo, tamaño y sombra propios de una fuente.
func (s *AppearanceService) UpdateFontSlot(slot launcherassets.FontSlot) error {
	if s.handler == nil {
		return errors.New("handler no disponible")
	}
	return s.handler.UpdateFontSlot(slot)
}
