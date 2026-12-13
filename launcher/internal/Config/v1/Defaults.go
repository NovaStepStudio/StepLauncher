// Defectos del esquema v1 (foto congelada, sin dependencias del equipo).
// Son los valores de fábrica que el Manager escribe al primer arranque.
// Si v2 cambia un defecto, este archivo NO se toca: se crea Config/v2.
package v1

func boolPtr(b bool) *bool        { return &b }
func floatPtr(v float64) *float64 { return &v }

// Valores de la zona de desenfoque.
const (
	BlurTargetBackground = "background"
	BlurTargetModal      = "modal"
	BlurTargetBoth       = "both"
)

// Catálogos de la rejilla de posiciones (3x3 sin el centro). El sidebar
// ocupa los centros laterales, la hotbar los centros arriba/abajo, los
// widgets las esquinas y los avisos las seis restantes (sin centros laterales).
var (
	UiSidebarPositions      = []string{"center-left", "center-right"}
	UiDockPositions         = []string{"top-center", "bottom-center"}
	UiWidgetPositions       = []string{"top-left", "top-right", "bottom-left", "bottom-right"}
	UiNotificationPositions = []string{"top-left", "top-center", "top-right", "bottom-left", "bottom-center", "bottom-right"}
)

// Catálogos de la pantalla de carga (los mismos del editor de Ajustes).
var (
	IntroIds      = []string{"ruleta", "bastidor", "marea", "umbral", "sintonia", "cenit"}
	IntroFonts    = []string{"launcher", "launcherSecondary", "sans", "display", "serif", "mono"}
	IntroWeights  = []string{"regular", "bold", "black"}
	IntroSpacings = []string{"tight", "normal", "wide"}
	IntroScales   = []string{"small", "medium", "large"}
	LoaderStyles  = []string{"bar", "dots", "orbit", "pulse"}
)

// Claves lógicas de los archivos extra (las mismas de ExtraData).
const (
	ExtraKeyAssets       = "assets"
	ExtraKeyAccounts     = "accounts"
	ExtraKeyHistory      = "history"
	ExtraKeyProfiles     = "profiles"
	ExtraKeyCrashHistory = "crashHistory"
)

// Claves planas válidas de la apariencia (las mismas del frontend).
var AppearancePlainKeys = []string{
	"background", "surface2", "surface3", "border", "borderStrong", "faint", "danger",
}

// Defectos de los colores planos (iguales a los tokens del frontend).
var AppearancePlainDefaults = map[string]string{
	"background":   "#0a0a0b",
	"surface2":     "#1c1c20",
	"surface3":     "#28282e",
	"border":       "#2e343d",
	"borderStrong": "#3a414c",
	"faint":        "#6b7280",
	"danger":       "#e05656",
}

// Botones conocidos del menú (los mismos del registro del frontend): solo
// estos ids sobreviven al saneado, el resto se descarta.
var MenuSidebarKnown = []string{"instances", "mods", "screenshots", "settings", "account"}
var MenuDockKnown = []string{"play", "version", "downloads", "news"}

// MenuAllKnown es la unión de ambos catálogos: cualquier botón puede vivir
// en cualquier zona (el usuario mueve Noticias al sidebar si quiere).
// Las zonas de fábrica se conservan para el restablecido.
var MenuAllKnown = []string{"instances", "mods", "screenshots", "settings", "account", "play", "version", "downloads", "news"}

// Atajos de teclado de fábrica (id → combo canónico).
var DefaultShortcuts = map[string]string{
	"zoomIn":    "Ctrl++",
	"zoomOut":   "Ctrl+-",
	"zoomReset": "Ctrl+0",
}

// DefaultAppearance devuelve la apariencia de fábrica (igual que el frontend).
func DefaultAppearance() AppearanceConfig {
	plain := make(map[string]string, len(AppearancePlainKeys))
	for _, k := range AppearancePlainKeys {
		plain[k] = AppearancePlainDefaults[k]
	}
	return AppearanceConfig{
		Wave:                   boolPtr(true),
		Shadows:                boolPtr(true),
		Blur:                   boolPtr(false),
		Animations:             boolPtr(true),
		BlurTarget:             BlurTargetModal,
		Rounded:                "soft",
		BorderWidth:            1,
		BorderStyle:            "solid",
		BorderRadius:           10,
		AnimSpeed:              floatPtr(1),
		UiFont:                 "inter",
		DisplayFont:            "lexend",
		TitleSize:              17,
		TextSize:               13,
		PanelOpacity:           100,
		BgVeil:                 0,
		IconScale:              100,
		Accent:                 "#e8eaf0",
		Sidebar:                "#131315",
		Modal:                  "#131315",
		Dock:                   "#131315",
		Plain:                  plain,
		NotificationPosition:   "top-center",
		NotificationDuration:   5,
		SidebarPosition:        "center-left",
		DockPosition:           "bottom-center",
		UserWidgetPosition:     "bottom-left",
		DownloadWidgetPosition: "bottom-right",
		IntroId:                "ruleta",
		IntroAccent:            "#e8eaf0",
		IntroBackground:        "#0a0a0b",
		IntroSurface:           "#1c1c20",
		IntroFont:              "launcher",
		IntroWeight:            "bold",
		IntroSpacing:           "normal",
		IntroScale:             "medium",
		LoaderStyle:            "bar",
		IntroVideoPath:         "",
		IntroBgImagePath:       "",
		IntroMediaOpacity:      100,
		IntroCentralHidden:     false,
		MenuSidebar:            []string{"instances", "screenshots", "settings"},
		MenuDock:               []string{"play", "version", "downloads", "news"},
		// Mods todavía no abre nada: de fábrica no sale en ninguna barra. Si el
		// usuario lo enseña a mano queda en menuHidden (el botón en su barra
		// manda sobre este defecto).
		MenuHidden: []string{"mods"},
		// La tarjeta de cuenta suelta sale por defecto; si se apaga, la cuenta
		// pasa a ser un botón del menú.
		AccountCard: boolPtr(true),
		Shortcuts:   copyShortcuts(DefaultShortcuts),
	}
}

// copyShortcuts clona un mapa de atajos (nil = mapa vacío, nunca nil).
func copyShortcuts(src map[string]string) map[string]string {
	out := make(map[string]string, len(src))
	for k, v := range src {
		out[k] = v
	}
	return out
}
