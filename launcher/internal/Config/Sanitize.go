package config

import (
	"fmt"
	"strconv"
	"strings"

	v1 "StepLauncher/internal/Config/v1"
	launcherassets "StepLauncher/internal/Media/Assets"
	platform "StepLauncher/internal/System/Platform"
)

// normalizeProxy desactiva el proxy cuando está incompleto (host vacío o
// puerto inválido): un proxy "fantasma" activado sin datos rompe TODAS las
// peticiones del launcher (manifiesto de Mojang, metadatos de modloaders)
// con errores de protocolo confusos. Los datos a medio escribir SE
// CONSERVAN (solo se apaga el interruptor): borrarlos dejaba al usuario sin
// poder activar el proxy nunca, porque el formulario exige la dirección para
// encenderlo. Devuelve los valores saneados.
func normalizeProxy(enabled bool, host string, port int, user, pass string) (bool, string, int, string, string) {
	host = strings.TrimSpace(host)
	if enabled && (host == "" || port < 1 || port > 65535) {
		return false, host, port, strings.TrimSpace(user), pass
	}
	return enabled, host, port, strings.TrimSpace(user), pass
}

func validIntegritySector(s string) bool {
	switch s {
	case "todo", "global", "instances":
		return true
	}
	return false
}

// sanitizeMenu filtra un layout guardado contra los ids válidos (saca ids
// viejos o inventados; vacío o todo inválido = zona de fábrica).
// valid es la unión de todos los botones (cualquiera vale en cualquier
// zona) y fallback el orden de fábrica de ESA zona.
func sanitizeMenu(saved, valid, fallback []string) []string {
	if len(saved) == 0 {
		return append([]string{}, fallback...)
	}
	ok := make(map[string]bool, len(valid))
	for _, id := range valid {
		ok[id] = true
	}
	seen := make(map[string]bool, len(saved))
	clean := make([]string, 0, len(saved))
	for _, id := range saved {
		if ok[id] && !seen[id] {
			seen[id] = true
			clean = append(clean, id)
		}
	}
	if len(clean) == 0 {
		return append([]string{}, fallback...)
	}
	return clean
}

// dedupeMenu quita del dock los botones que ya están en el sidebar (cada
// botón vive en una sola zona como máximo; el sidebar manda).
func dedupeMenu(sidebar, dock []string) []string {
	if len(sidebar) == 0 || len(dock) == 0 {
		return dock
	}
	inSidebar := make(map[string]bool, len(sidebar))
	for _, id := range sidebar {
		inSidebar[id] = true
	}
	keep := make([]string, 0, len(dock))
	for _, id := range dock {
		if !inSidebar[id] {
			keep = append(keep, id)
		}
	}
	return keep
}

// sanitizeMenuHidden limpia la lista de ocultos: fuera ids inventados y
// duplicados. Lo oculto manda: las zonas se vacían después de ocultos.
// Nil equivale a vacío.
func sanitizeMenuHidden(hidden []string) []string {
	seen := make(map[string]bool, len(hidden))
	clean := make([]string, 0, len(hidden))
	for _, id := range hidden {
		if !menuAllKnownSet[id] || seen[id] {
			continue
		}
		seen[id] = true
		clean = append(clean, id)
	}
	if clean == nil {
		return []string{}
	}
	return clean
}

// sanitizeShortcuts deja atajos válidos: solo ids conocidos, sin vacíos
// (el vacío vuelve a fábrica) y sin espacios. Lo desconocido se descarta.
func sanitizeShortcuts(saved map[string]string) map[string]string {
	out := make(map[string]string, len(v1.DefaultShortcuts))
	for id, fallback := range v1.DefaultShortcuts {
		combo := strings.TrimSpace(saved[id])
		if combo == "" {
			combo = fallback
		}
		out[id] = combo
	}
	return out
}

// stripMenuHidden saca de una zona los botones ocultos (archivos editados
// a mano; la interfaz nunca los mezcla).
func stripMenuHidden(zone, hidden []string) []string {
	if len(hidden) == 0 {
		return zone
	}
	off := make(map[string]bool, len(hidden))
	for _, id := range hidden {
		off[id] = true
	}
	keep := make([]string, 0, len(zone))
	for _, id := range zone {
		if !off[id] {
			keep = append(keep, id)
		}
	}
	return keep
}

// positionIn dice si una posición está en el catálogo dado.
func positionIn(position string, allowed []string) bool {
	for _, candidate := range allowed {
		if position == candidate {
			return true
		}
	}
	return false
}

// sanitizeEnum deja un valor del catálogo o pone el defecto (config antigua
// o archivo editado a mano con un valor desconocido).
func sanitizeEnum(value *string, allowed []string, fallback string) {
	if !positionIn(*value, allowed) {
		*value = fallback
	}
}

// firstFreePosition devuelve la primera posición permitida que no esté
// ocupada. El catálogo siempre tiene hueco (la rejilla tiene más casillas
// que elementos), así que el último argumento es solo una red de seguridad.
func firstFreePosition(allowed []string, taken map[string]bool, fallback string) string {
	for _, candidate := range allowed {
		if !taken[candidate] {
			return candidate
		}
	}
	return fallback
}

// sanitizeAppearance deja una apariencia válida: enums, rangos y colores.
// Los booleanos ausentes (config antigua) toman la fábrica, nunca false.
func sanitizeAppearance(a *AppearanceConfig) {
	if a.Wave == nil {
		a.Wave = boolPtr(true)
	}
	if a.Shadows == nil {
		a.Shadows = boolPtr(true)
	}
	if a.Blur == nil {
		a.Blur = boolPtr(false)
	}
	if a.Animations == nil {
		a.Animations = boolPtr(true)
	}
	switch a.BlurTarget {
	case BlurTargetBackground, BlurTargetModal, BlurTargetBoth:
	default:
		a.BlurTarget = BlurTargetModal
	}
	switch a.Rounded {
	case "soft", "round", "square", "custom":
	default:
		a.Rounded = "soft"
	}
	if a.BorderWidth < 0 || a.BorderWidth > 4 {
		a.BorderWidth = 1
	}
	switch a.BorderStyle {
	case "solid", "dashed", "dotted", "double", "none":
	default:
		a.BorderStyle = "solid"
	}
	if a.BorderRadius < 0 || a.BorderRadius > 28 {
		a.BorderRadius = 10
	}
	if strings.TrimSpace(a.UiFont) == "" {
		a.UiFont = "inter"
	}
	if strings.TrimSpace(a.DisplayFont) == "" {
		a.DisplayFont = "lexend"
	}
	if a.TitleSize < 8 || a.TitleSize > 56 {
		a.TitleSize = 17
	}
	if a.TextSize < 8 || a.TextSize > 32 {
		a.TextSize = 13
	}
	if a.PanelOpacity < 50 || a.PanelOpacity > 100 {
		a.PanelOpacity = 100
	}
	if a.BgVeil < 0 || a.BgVeil > 80 {
		a.BgVeil = 0
	}
	if a.IconScale < 80 || a.IconScale > 130 {
		a.IconScale = 100
	}
	if a.TitleShadow != nil {
		launcherassets.SanitizeShadow(a.TitleShadow)
	}
	if a.TextShadow != nil {
		launcherassets.SanitizeShadow(a.TextShadow)
	}
	if a.AnimSpeed == nil {
		a.AnimSpeed = floatPtr(1)
	} else if *a.AnimSpeed < 0 || *a.AnimSpeed > 2 {
		// Fuera de rango se restaura; el 0 explícito (instantáneo) se respeta.
		*a.AnimSpeed = 1
	}
	sanitizeColor(&a.Accent, "#e8eaf0")
	sanitizeColor(&a.Sidebar, "#131315")
	sanitizeColor(&a.Modal, "#131315")
	sanitizeColor(&a.Dock, "#131315")
	// Posiciones reubicables: catálogo propio y exclusividad entre todas.
	// Si un archivo editado a mano repite sitio, el elemento posterior se
	// mueve a la primera casilla libre de su catálogo (nunca se pisa a otro).
	takenPositions := make(map[string]bool, 5)
	enforcePosition := func(value *string, allowed []string, fallback string) {
		if !positionIn(*value, allowed) || takenPositions[*value] {
			*value = firstFreePosition(allowed, takenPositions, fallback)
		}
		takenPositions[*value] = true
	}
	enforcePosition(&a.SidebarPosition, uiSidebarPositions, "center-left")
	enforcePosition(&a.DockPosition, uiDockPositions, "bottom-center")
	enforcePosition(&a.UserWidgetPosition, uiWidgetPositions, "bottom-left")
	enforcePosition(&a.DownloadWidgetPosition, uiWidgetPositions, "bottom-right")
	enforcePosition(&a.NotificationPosition, uiNotificationPositions, "top-center")

	// Pantalla de carga: enums acotados y colores saneados como el resto.
	sanitizeEnum(&a.IntroId, introIds, "ruleta")
	sanitizeColor(&a.IntroAccent, "#e8eaf0")
	sanitizeColor(&a.IntroBackground, "#0a0a0b")
	sanitizeColor(&a.IntroSurface, "#1c1c20")
	if a.IntroMediaOpacity < 0 || a.IntroMediaOpacity > 100 {
		a.IntroMediaOpacity = 100
	}
	sanitizeEnum(&a.IntroFont, introFonts, "launcher")
	sanitizeEnum(&a.IntroWeight, introWeights, "bold")
	sanitizeEnum(&a.IntroSpacing, introSpacings, "normal")
	sanitizeEnum(&a.IntroScale, introScales, "medium")
	sanitizeEnum(&a.LoaderStyle, loaderStyles, "bar")
	// Rutas de la animación y el fondo del bootstrap: se recortan espacios y
	// se acota el largo (una ruta editada a mano no debe romper la config).
	a.IntroVideoPath = sanitizeMediaPath(a.IntroVideoPath)
	a.IntroBgImagePath = sanitizeMediaPath(a.IntroBgImagePath)

	if a.NotificationDuration < 2 || a.NotificationDuration > 10 {
		a.NotificationDuration = 5
	}
	a.MenuSidebar = sanitizeMenu(a.MenuSidebar, menuAllKnown, menuSidebarKnown)
	a.MenuDock = sanitizeMenu(a.MenuDock, menuAllKnown, menuDockKnown)
	a.MenuDock = dedupeMenu(a.MenuSidebar, a.MenuDock)
	a.MenuHidden = sanitizeMenuHidden(a.MenuHidden)
	a.MenuSidebar = stripMenuHidden(a.MenuSidebar, a.MenuHidden)
	a.MenuDock = stripMenuHidden(a.MenuDock, a.MenuHidden)
	a.Shortcuts = sanitizeShortcuts(a.Shortcuts)
	sanitizeColor(&a.Dock, "#131315")
	if a.Plain == nil {
		a.Plain = make(map[string]string, len(appearancePlainKeys))
	}
	for _, k := range appearancePlainKeys {
		v := a.Plain[k]
		sanitizeColor(&v, appearancePlainDefaults[k])
		a.Plain[k] = v
	}
}

func (m *Manager) sanitize() {
	c := &m.cfg
	if c.Launcher.MaxRAMGB < 1 {
		c.Launcher.MaxRAMGB = 2
	}
	if c.Launcher.ConcurrentDownloads < 1 {
		c.Launcher.ConcurrentDownloads = 4
	}
	if c.Launcher.ConcurrentDownloads > 8 {
		c.Launcher.ConcurrentDownloads = 8
	}
	// Android usa StepRuntime y un Java del sistema/configurado, nunca el
	// runtime oficial de Mojang: se fuerza a false aunque venga de una config
	// antigua (así ni la UI ni el backend lo activan).
	if platform.IsAndroid() {
		c.Launcher.DownloadJavaRuntime = boolPtr(false)
	} else if c.Launcher.DownloadJavaRuntime == nil {
		c.Launcher.DownloadJavaRuntime = boolPtr(true)
	}
	if c.Launcher.NewsEnabled == nil {
		c.Launcher.NewsEnabled = boolPtr(true)
	}
	if c.Launcher.VerifyIntegrity == nil {
		c.Launcher.VerifyIntegrity = boolPtr(false)
	}
	if c.Launcher.VerifyBeforeLaunch == nil {
		c.Launcher.VerifyBeforeLaunch = boolPtr(true)
	}
	if c.Launcher.TrayOnClose == nil {
		c.Launcher.TrayOnClose = boolPtr(true)
	}
	if c.Launcher.SkipVerify == nil {
		c.Launcher.SkipVerify = boolPtr(true)
	}
	if c.Launcher.NotifyInstall == nil {
		c.Launcher.NotifyInstall = boolPtr(true)
	}
	if c.Launcher.NotifyLaunch == nil {
		c.Launcher.NotifyLaunch = boolPtr(true)
	}
	if c.Launcher.MinMbps < 0 {
		c.Launcher.MinMbps = 0
	}
	if c.Launcher.MaxRetries < 0 || c.Launcher.MaxRetries > 20 {
		c.Launcher.MaxRetries = 15
	}
	if c.Launcher.StallTimeoutMs < 1000 || c.Launcher.StallTimeoutMs > 600000 {
		c.Launcher.StallTimeoutMs = 60000
	}
	if c.Launcher.MaxStallRetries < 0 || c.Launcher.MaxStallRetries > 10 {
		c.Launcher.MaxStallRetries = 10
	}
	if !validIntegritySector(c.Launcher.IntegritySector) {
		c.Launcher.IntegritySector = "todo"
	}
	if c.Launcher.RichPresence == nil {
		c.Launcher.RichPresence = boolPtr(true)
	}
	sanitizeAppearance(&c.Appearance)
	maxUIScale := 200
	if platform.IsAndroid() {
		maxUIScale = 125
	}
	if c.Personalization.UIScale < 50 || c.Personalization.UIScale > maxUIScale {
		c.Personalization.UIScale = defaultUIScale()
	}
	bg := &c.Personalization.Background
	switch bg.Type {
	case "image", "video", "dynamic":
	default:
		bg.Type = "none"
	}
	if bg.DynamicImages == nil {
		bg.DynamicImages = []string{}
	}
	if len(bg.DynamicImages) > 10 {
		bg.DynamicImages = bg.DynamicImages[:10]
	}
	if bg.DynamicOrder != "sequential" && bg.DynamicOrder != "random" {
		bg.DynamicOrder = "sequential"
	}
	if bg.DynamicInterval < 3 {
		bg.DynamicInterval = 10
	}
	if bg.DynamicInterval > 300 {
		bg.DynamicInterval = 300
	}
	music := &c.Personalization.BackgroundMusic
	if music.Volume < 0 || music.Volume > 1 {
		music.Volume = 1
	}
	if c.Personalization.FontPrimary == "" {
		c.Personalization.FontPrimary = "Lexend"
	}
	if c.Personalization.FontSecondary == "" {
		c.Personalization.FontSecondary = "Inter"
	}
	// Un proxy activado sin host/puerto válidos se auto-desactiva: si no,
	// cada fetch de red falla con errores de protocolo (ver Bug-3 2.5.0).
	enabled, host, port, user, pass := normalizeProxy(
		c.MinecraftConfig.ProxyEnabled, c.MinecraftConfig.ProxyHost,
		c.MinecraftConfig.ProxyPort, c.MinecraftConfig.ProxyUser, c.MinecraftConfig.ProxyPass,
	)
	if !enabled && c.MinecraftConfig.ProxyEnabled {
		m.logf("Proxy fantasma desactivado (host=%q puerto=%d incompletos)", c.MinecraftConfig.ProxyHost, c.MinecraftConfig.ProxyPort)
	}
	c.MinecraftConfig.ProxyEnabled = enabled
	c.MinecraftConfig.ProxyHost = host
	c.MinecraftConfig.ProxyPort = port
	c.MinecraftConfig.ProxyUser = user
	c.MinecraftConfig.ProxyPass = pass
	if c.MinecraftConfig.JavaMode == "" {
		c.MinecraftConfig.JavaMode = "official"
	}
	// Android no usa el Java oficial (StepRuntime + Java del sistema/gestionado).
	if platform.IsAndroid() && c.MinecraftConfig.JavaMode == "official" {
		c.MinecraftConfig.JavaMode = "auto"
	}
	// GPU desactivada por defecto: el vacío heredado equivale a desactivado.
	switch c.MinecraftConfig.GPUType {
	case "auto", "integrated", "dedicated", "disabled":
	default:
		c.MinecraftConfig.GPUType = "disabled"
	}
	switch c.MinecraftConfig.GPUPreset {
	case "balanced", "performance", "saver", "disabled":
	default:
		c.MinecraftConfig.GPUPreset = "balanced"
	}
	// GPU concreta y backend de render: vacío = automático.
	c.MinecraftConfig.GPUDevice = strings.TrimSpace(c.MinecraftConfig.GPUDevice)
	if c.MinecraftConfig.GPUDevice == "" {
		c.MinecraftConfig.GPUDevice = "auto"
	}
	if len(c.MinecraftConfig.GPUDevice) > 256 {
		c.MinecraftConfig.GPUDevice = c.MinecraftConfig.GPUDevice[:256]
	}
	switch c.MinecraftConfig.GPUBackend {
	case "auto", "native", "zink", "software":
	default:
		c.MinecraftConfig.GPUBackend = "auto"
	}
	// Renderer y pila LWJGL del motor Android: vacío heredado = automático.
	switch c.MinecraftConfig.AndroidRenderer {
	case "auto", "gles2", "gles3", "zink", "mobileglues":
	default:
		c.MinecraftConfig.AndroidRenderer = "auto"
	}
	switch c.MinecraftConfig.LwjglStack {
	case "auto", "lwjgl33", "lwjgl34":
	default:
		c.MinecraftConfig.LwjglStack = "auto"
	}
	if c.MinecraftConfig.GPUThreading == nil {
		c.MinecraftConfig.GPUThreading = boolPtr(true)
	}
	// JavaAgent personalizado (sección Avanzado): se recortan espacios y se
	// limita el largo de los parámetros. El interruptor se respeta tal cual
	// lo deja el usuario: activado sin ruta, el arranque falla con un error
	// claro («javaagent personalizado: la ruta está vacía») que la UI enseña
	// en vez de apagar el ajuste por detrás y fingir que no se guardó.
	c.MinecraftConfig.CustomAgentPath = strings.TrimSpace(c.MinecraftConfig.CustomAgentPath)
	c.MinecraftConfig.JavaSystemPath = strings.TrimSpace(c.MinecraftConfig.JavaSystemPath)
	c.MinecraftConfig.JavaManagedPath = strings.TrimSpace(c.MinecraftConfig.JavaManagedPath)
	c.MinecraftConfig.CustomAgentArgs = strings.TrimSpace(c.MinecraftConfig.CustomAgentArgs)
	if len(c.MinecraftConfig.CustomAgentArgs) > 2048 {
		c.MinecraftConfig.CustomAgentArgs = strings.TrimSpace(c.MinecraftConfig.CustomAgentArgs[:2048])
	}
	if c.MinecraftConfig.WindowWidth <= 0 {
		c.MinecraftConfig.WindowWidth = 854
	}
	if c.MinecraftConfig.WindowHeight <= 0 {
		c.MinecraftConfig.WindowHeight = 480
	}
	// Margen de la ventana del juego en Android: 0 (pantalla completa) a
	// 64 dp. Un valor fuera de rango en el JSON no debe dejar el juego
	// diminuto ni con márgenes negativos.
	if c.MinecraftConfig.GameMargin < 0 {
		c.MinecraftConfig.GameMargin = 0
	}
	if c.MinecraftConfig.GameMargin > 64 {
		c.MinecraftConfig.GameMargin = 64
	}
	// Lado del margen horizontal: ambos, izquierda o derecha.
	switch c.MinecraftConfig.GameMarginSide {
	case "both", "left", "right":
	default:
		c.MinecraftConfig.GameMarginSide = "both"
	}
	extra := &c.ExtraData
	normalizeExtraFile(&extra.Assets, FileAssets)
	normalizeExtraFile(&extra.Accounts, FileAccounts)
	normalizeExtraFile(&extra.History, FileHistory)
	normalizeExtraFile(&extra.Profiles, FileProfiles)
	normalizeExtraFile(&extra.CrashHistory, FileCrashHistory)
}

func normalizeExtraFile(v *string, def string) {
	name := strings.TrimSpace(*v)
	if name == "" || !strings.HasPrefix(name, "launcher_") || !strings.HasSuffix(name, ".json") {
		*v = def
	}
}

// sanitizeMediaPath recorta espacios y acota el largo de una ruta de archivo
// importado (animación o fondo del bootstrap). Vacío = sin archivo.
func sanitizeMediaPath(v string) string {
	clean := strings.TrimSpace(v)
	if len(clean) > 1024 {
		clean = clean[:1024]
	}
	return clean
}

func sanitizeColor(v *string, fallback string) {
	clean := sanitizeColorString(*v)
	if clean == "" {
		*v = fallback
		return
	}
	*v = clean
}

func sanitizeColorString(v string) string {
	v = strings.TrimSpace(v)
	if v == "" {
		return ""
	}
	if v[0] == '#' {
		if len(v) == 5 || len(v) == 7 || len(v) == 9 {
			for _, r := range v[1:] {
				if !(r >= '0' && r <= '9' || r >= 'a' && r <= 'f' || r >= 'A' && r <= 'F') {
					return ""
				}
			}
			return v
		}
		return ""
	}
	lower := strings.ToLower(v)
	open := strings.IndexByte(lower, '(')
	if open < 3 || !strings.HasSuffix(lower, ")") {
		return ""
	}
	name := lower[:open]
	body := lower[open+1 : len(lower)-1]
	parts := strings.Split(body, ",")
	if len(parts) != 4 && len(parts) != 3 {
		return ""
	}
	rgb := make([]int, 3)
	for i := 0; i < 3; i++ {
		n, err := strconv.Atoi(strings.TrimSpace(parts[i]))
		if err != nil || n < 0 || n > 255 {
			return ""
		}
		rgb[i] = n
	}
	switch name {
	case "rgb":
		if len(parts) != 3 {
			return ""
		}
		return fmt.Sprintf("rgb(%d,%d,%d)", rgb[0], rgb[1], rgb[2])
	case "rgba":
		if len(parts) != 4 {
			return ""
		}
		a, err := strconv.ParseFloat(strings.TrimSpace(parts[3]), 64)
		if err != nil || a < 0 || a > 1 {
			return ""
		}
		return fmt.Sprintf("rgba(%d,%d,%d,%.2f)", rgb[0], rgb[1], rgb[2], a)
	}
	return ""
}
