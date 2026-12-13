package config

import (
	"os"
	"path/filepath"
	"strings"

	launcherassets "StepLauncher/internal/Media/Assets"
)

func (m *Manager) SetFirstLaunchDone() error {
	m.mu.Lock()
	m.cfg.FirstLaunch = false
	m.mu.Unlock()
	m.logf("Primer inicio completado (onboarding cerrado)")
	return m.Save()
}

func (m *Manager) RegisterExtraFile(key, name string) error {
	m.mu.Lock()
	if name == "" || !strings.HasPrefix(name, "launcher_") || !strings.HasSuffix(name, ".json") {
		m.mu.Unlock()
		return nil
	}
	switch key {
	case ExtraKeyAssets:
		m.cfg.ExtraData.Assets = name
	case ExtraKeyAccounts:
		m.cfg.ExtraData.Accounts = name
	case ExtraKeyHistory:
		m.cfg.ExtraData.History = name
	case ExtraKeyProfiles:
		m.cfg.ExtraData.Profiles = name
	case ExtraKeyCrashHistory:
		m.cfg.ExtraData.CrashHistory = name
	default:
		m.mu.Unlock()
		return nil
	}
	m.mu.Unlock()
	m.logf("ExtraData registrado: %s=%s", key, name)
	return m.Save()
}

func (m *Manager) ResetFontIfMatches(primary, secundary string) error {
	m.mu.Lock()
	changed := false
	if primary != "" && m.cfg.Personalization.FontPrimary == primary {
		m.cfg.Personalization.FontPrimary = "Lexend"
		changed = true
	}
	if secundary != "" && m.cfg.Personalization.FontSecondary == secundary {
		m.cfg.Personalization.FontSecondary = "Inter"
		changed = true
	}
	m.mu.Unlock()
	if !changed {
		return nil
	}
	m.logf("Tipografia de config restaurada a la de defecto (fuente eliminada)")
	return m.Save()
}

func (m *Manager) UpdatePersonalization(p Personalization) error {
	m.mu.Lock()
	// La escala la manda otro setter: lo que llegue en el parche se ignora.
	p.UIScale = m.cfg.Personalization.UIScale
	m.cfg.Personalization = p
	m.sanitize()
	m.mu.Unlock()
	m.logf("Personalizacion actualizada: background=%s (%d dinamicos) font=%s/%s",
		p.Background.Type, len(p.Background.DynamicImages), p.FontPrimary, p.FontSecondary)
	if err := m.Save(); err != nil {
		return err
	}
	m.cleanupBackgrounds()
	return nil
}

// copyFontShadow clona una sombra (nil = sin sombra).
func copyFontShadow(shadow *launcherassets.FontShadow) *launcherassets.FontShadow {
	if shadow == nil {
		return nil
	}
	out := *shadow
	return &out
}

// GetAppearance devuelve la apariencia guardada (copia profunda).
func (m *Manager) GetAppearance() AppearanceConfig {
	m.mu.RLock()
	defer m.mu.RUnlock()
	out := m.cfg.Appearance
	out.Wave = boolPtr(out.WaveValue())
	out.Shadows = boolPtr(out.ShadowsValue())
	out.Blur = boolPtr(out.BlurValue())
	out.Animations = boolPtr(out.AnimationsValue())
	speed := out.AnimSpeedValue()
	out.AnimSpeed = &speed
	out.TitleShadow = copyFontShadow(out.TitleShadow)
	out.TextShadow = copyFontShadow(out.TextShadow)
	plain := make(map[string]string, len(out.Plain))
	for k, v := range out.Plain {
		plain[k] = v
	}
	out.Plain = plain
	hidden := make([]string, len(out.MenuHidden))
	copy(hidden, out.MenuHidden)
	out.MenuHidden = hidden
	out.MenuSidebar = append([]string{}, out.MenuSidebar...)
	out.MenuDock = append([]string{}, out.MenuDock...)
	shortcuts := make(map[string]string, len(out.Shortcuts))
	for k, v := range out.Shortcuts {
		shortcuts[k] = v
	}
	out.Shortcuts = shortcuts
	return out
}

// UpdateAppearance guarda la apariencia del frontend y la persiste en disco.
func (m *Manager) UpdateAppearance(a AppearanceConfig) error {
	m.mu.Lock()
	sanitizeAppearance(&a)
	m.cfg.Appearance = a
	m.mu.Unlock()
	m.logf("Apariencia actualizada: rounded=%s animSpeed=%.2f accent=%s", a.Rounded, a.AnimSpeedValue(), a.Accent)
	return m.Save()
}

func (m *Manager) cleanupBackgrounds() {
	base := filepath.Dir(m.configPath)
	dirs := []string{
		filepath.Join(base, "cache", "backgrounds"),
		filepath.Join(base, "backgrounds"),
	}
	bg := m.cfg.Personalization.Background
	referenced := map[string]bool{}
	for _, rel := range []string{bg.ImagePath, bg.VideoPath} {
		if rel != "" {
			referenced[filepath.Base(rel)] = true
		}
	}
	// La pantalla de carga también guarda ahí su animación y su fondo: sin
	// esta referencia, un cambio del fondo del menú los borraría.
	for _, rel := range []string{m.cfg.Appearance.IntroVideoPath, m.cfg.Appearance.IntroBgImagePath} {
		if rel != "" {
			referenced[filepath.Base(rel)] = true
		}
	}
	for _, rel := range bg.DynamicImages {
		if rel != "" {
			referenced[filepath.Base(rel)] = true
		}
	}
	for _, dir := range dirs {
		entries, err := os.ReadDir(dir)
		if err != nil {
			continue
		}
		for _, e := range entries {
			if e.IsDir() || referenced[e.Name()] {
				continue
			}
			os.Remove(filepath.Join(dir, e.Name()))
		}
	}
}

func (m *Manager) Reset() error {
	m.mu.Lock()
	m.cfg = Default()
	m.mu.Unlock()
	m.logf("Configuracion restablecida a los valores por defecto")
	if err := m.Save(); err != nil {
		return err
	}
	m.cleanupBackgrounds()
	return nil
}
