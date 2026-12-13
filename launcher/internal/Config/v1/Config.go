// Paquete v1: esquema versionado v1 de launcher_config.json.
// Es la foto congelada de la config del launcher (solo launcher, no motor):
// si mañana llega v2, se crea Config/v2 y se migra v1→v2 sin adivinar claves.
// Los tipos de aquí son la referencia canónica; el Manager vivo
// (internal/Config) los duplica hoy para no romper importadores, pero las
// claves y la versión mandan desde References.go.
package v1

import (
	"encoding/json"
	"fmt"

	launcherassets "StepLauncher/internal/Media/Assets"
)

// MinecraftConfig agrupa los ajustes del juego (ventana, Java, proxy, GPU…).
type MinecraftConfig struct {
	// HardwareEnabled/HardwareAcceleration/GPUType se conservan para leer
	// configuraciones antiguas; la interfaz ya no los usa. El comportamiento
	// gráfico depende de los campos gpu* de abajo.
	HardwareEnabled      bool   `json:"hardwareEnabled"`
	HardwareAcceleration bool   `json:"hardwareAcceleration"`
	GPUType              string `json:"gpuType"`
	GPUPreset            string `json:"gpuPreset"`
	// GPUDevice identifica la GPU concreta elegida ("auto" = la del
	// sistema, "off" = no fijar ninguna). Lo devuelve la detección de GPU.
	GPUDevice string `json:"gpuDevice"`
	// GPUBackend elige la ruta de render: auto, native, zink o software.
	GPUBackend string `json:"gpuBackend"`
	// GPUShaderCacheDisabled apaga la caché de shaders de Mesa (estabilidad).
	GPUShaderCacheDisabled bool `json:"gpuShaderCacheDisabled"`
	// GPUThreading activa la carga de trabajo GL en un hilo aparte.
	// Nil equivale a true.
	GPUThreading *bool `json:"gpuThreading,omitempty"`
	// GPUVsyncOff desactiva la sincronización vertical del juego.
	GPUVsyncOff bool `json:"gpuVsyncOff"`
	// AndroidRenderer elige el perfil gráfico del motor en Android: auto
	// (GL4ES sobre GLES2; Zink desde 1.21.11), gles2, gles3, zink (Vulkan) o
	// mobileglues (GL de escritorio sobre el GLES del sistema). En escritorio
	// no se usa: allí manda gpuBackend.
	AndroidRenderer string `json:"androidRenderer"`
	// LwjglStack fuerza la pila LWJGL del motor en Android: auto, lwjgl33
	// o lwjgl34. Sirve para probar una versión con la otra pila cuando la
	// detección por classpath no acierta.
	LwjglStack string `json:"lwjglStack"`
	// AndroidSdlMode avisa a MainActivity de que la versión que se va a
	// lanzar abre la ventana con SDL3 (26.3 en adelante). Se escribe como
	// marcador antes de mostrar la SurfaceView, porque el puente Java debe
	// inicializarse antes de que arranque la JVM. No se muestra en la UI.
	AndroidSdlMode bool `json:"androidSdlMode,omitempty"`

	JavaMode       string `json:"javaMode"`
	JavaCustomPath string `json:"javaCustomPath"`
	// JavaSystemPath es el Java concreto elegido en modo sistema (vacío =
	// automático por PATH). Lo elige el usuario en Juego > Java.
	JavaSystemPath string `json:"javaSystemPath"`
	// JavaManagedPath es el binario de un Java descargado por el launcher
	// (modo managed). Se elige en Juego > Java > Java descargado.
	JavaManagedPath string `json:"javaManagedPath"`

	ProxyEnabled bool   `json:"proxyEnabled"`
	ProxyHost    string `json:"proxyHost"`
	ProxyPort    int    `json:"proxyPort"`
	ProxyUser    string `json:"proxyUser"`
	ProxyPass    string `json:"proxyPass"`

	AuthVerify bool `json:"authVerify"`

	WindowWidth  int  `json:"windowWidth"`
	WindowHeight int  `json:"windowHeight"`
	Fullscreen   bool `json:"fullscreen"`
	// GameMargin es el margen horizontal en dp de la ventana del juego en
	// Android (0 = pantalla completa). La altura siempre es el 100 %.
	GameMargin int `json:"gameMargin"`
	// GameMarginSide indica en qué lado se recorta el ancho: both, left o
	// right. Sirve para esquivar la cámara frontal en horizontal.
	GameMarginSide string `json:"gameMarginSide"`

	JavaArgs string `json:"javaArgs"`
	GameArgs string `json:"gameArgs"`

	OfflineMode  bool `json:"offlineMode"`
	CompatMode   bool `json:"compatMode"`
	DetailedLogs bool `json:"detailedLogs"`

	// CustomAgentEnabled añade un -javaagent extra ADEMÁS del de
	// authlib-injector (sección Avanzado de la config de Minecraft).
	CustomAgentEnabled bool `json:"customAgentEnabled"`
	// CustomAgentPath es la ruta al .jar del JavaAgent personalizado.
	CustomAgentPath string `json:"customAgentPath"`
	// CustomAgentArgs son los parámetros manuales del JavaAgent: se escriben
	// a mano tal cual los pida el agente y se añaden tras "-javaagent:ruta=".
	CustomAgentArgs string `json:"customAgentArgs"`

	// SeparateGameDir: true = <workDir>/game, false = workDir como gameDir
	// (nil equivale a true). En modo Minecraft se fuerza a false.
	SeparateGameDir *bool `json:"separateGameDir,omitempty"`
}

// GPUThreadingValue indica si la carga GL va en un hilo aparte (nil = true).
func (mc MinecraftConfig) GPUThreadingValue() bool {
	if mc.GPUThreading == nil {
		return true
	}
	return *mc.GPUThreading
}

// SeparateGameDirValue devuelve el valor efectivo (nil = true).
func (mc MinecraftConfig) SeparateGameDirValue() bool {
	if mc.SeparateGameDir == nil {
		return true
	}
	return *mc.SeparateGameDir
}

// LauncherConfig agrupa descargas, reintentos, verificación y opciones.
// Nota v1: maxCores ya no existe (Minecraft no corre en varios núcleos).
type LauncherConfig struct {
	MaxRAMGB int     `json:"maxRamGB"`
	MaxMbps  float64 `json:"maxMbps"`
	// MinMbps es el piso de velocidad de descarga (0 = sin mínimo).
	MinMbps              float64 `json:"minMbps"`
	ConcurrentDownloads  int     `json:"concurrentDownloads"`
	HideLauncherOnLaunch bool    `json:"hideLauncherOnLaunch"`
	// TrayOnClose minimiza a la bandeja al cerrar en vez de salir.
	// Nil equivale a true para conservarlo en configs antiguas.
	TrayOnClose *bool `json:"trayOnClose,omitempty"`
	// Reintentos globales de descarga (los usa el motor cuando la
	// petición no trae valores propios).
	MaxRetries      int `json:"maxRetries"`
	StallTimeoutMs  int `json:"stallTimeoutMs"`
	MaxStallRetries int `json:"maxStallRetries"`
	// SkipVerify omite la verificación por archivo. Vive sincronizado
	// con VerifyIntegrity (son el mismo ajuste visto desde la interfaz).
	// Nil equivale a true.
	SkipVerify *bool `json:"skipVerify,omitempty"`
	// Sin maxCores desde v1: el juego no permite varios núcleos.
	VerifyIntegrity    *bool  `json:"verifyIntegrity"`
	IntegritySector    string `json:"integritySector"`
	LaunchAfterInstall bool   `json:"launchAfterInstall"`
	// StartWithSystem abre el launcher al iniciar sesión (defecto false).
	StartWithSystem    bool  `json:"startWithSystem"`
	VerifyBeforeLaunch *bool `json:"verifyBeforeLaunch"`
	// RichPresence indica si se muestra la presencia en Discord.
	// Nil equivale a true para conservar el comportamiento por defecto
	// en configs antiguas donde la clave no existe.
	RichPresence *bool `json:"richPresence,omitempty"`
	// DownloadJavaRuntime incluye el Java oficial de Mojang al descargar
	// una versión (Ajustes > Descargas). Nil equivale a true.
	DownloadJavaRuntime *bool `json:"downloadJavaRuntime,omitempty"`
	// NewsEnabled muestra el widget de noticias de Minecraft y permite su
	// descarga (Ajustes > General). Nil equivale a true.
	NewsEnabled *bool `json:"newsEnabled,omitempty"`
	// NotifyInstall avisa por el sistema cuando termina de instalar una
	// versión o una instancia (Ajustes > General > Notificaciones). Solo
	// salta si el usuario no está mirando el launcher. Nil equivale a true.
	NotifyInstall *bool `json:"notifyInstall,omitempty"`
	// NotifyLaunch avisa por el sistema cuando Minecraft arranca o no al
	// lanzar (Ajustes > General > Notificaciones). Nil equivale a true.
	NotifyLaunch *bool `json:"notifyLaunch,omitempty"`
	// Fullscreen abre el launcher a pantalla completa (Ajustes > General >
	// Sistema). Defecto false: las configs viejas sin la clave arrancan en
	// ventana, igual que antes.
	Fullscreen bool `json:"fullscreen"`

	// Caducidad de la caché por categoría (formato de duración de Go:
	// "24h", "30m"). Vacío = la caducidad por defecto del motor.
	// Antes estos deslizadores existían en el panel pero no se guardaban
	// en ningún sitio: el valor nunca llegaba al gestor de caché.
	CacheTTLManifest  string `json:"cacheTTLManifest,omitempty"`
	CacheTTLAssets    string `json:"cacheTTLAssets,omitempty"`
	CacheTTLVersions  string `json:"cacheTTLVersions,omitempty"`
	CacheTTLModloader string `json:"cacheTTLModloader,omitempty"`
	CacheTTLJava      string `json:"cacheTTLJava,omitempty"`
}

// RichPresenceEnabled indica si la presencia está activa (defecto true).
func (l LauncherConfig) RichPresenceEnabled() bool {
	if l.RichPresence == nil {
		return true
	}
	return *l.RichPresence
}

// VerifyEnabled indica si se verifica integridad (nil = true).
func (l LauncherConfig) VerifyEnabled() bool {
	if l.VerifyIntegrity == nil {
		return true
	}
	return *l.VerifyIntegrity
}

// VerifyBeforeLaunchEnabled indica si se verifica antes de jugar (nil = true).
func (l LauncherConfig) VerifyBeforeLaunchEnabled() bool {
	if l.VerifyBeforeLaunch == nil {
		return true
	}
	return *l.VerifyBeforeLaunch
}

// TrayOnCloseEnabled indica si cerrar minimiza a la bandeja (defecto true).
func (l LauncherConfig) TrayOnCloseEnabled() bool {
	if l.TrayOnClose == nil {
		return true
	}
	return *l.TrayOnClose
}

// SkipVerifyValue indica si se omite la verificación (defecto true).
func (l LauncherConfig) SkipVerifyValue() bool {
	if l.SkipVerify == nil {
		return true
	}
	return *l.SkipVerify
}

// NotifyInstallEnabled avisa al terminar una instalación (defecto true).
func (l LauncherConfig) NotifyInstallEnabled() bool {
	if l.NotifyInstall == nil {
		return true
	}
	return *l.NotifyInstall
}

// NotifyLaunchEnabled avisa al lanzar Minecraft (defecto true).
func (l LauncherConfig) NotifyLaunchEnabled() bool {
	if l.NotifyLaunch == nil {
		return true
	}
	return *l.NotifyLaunch
}

// DownloadJavaEnabled indica si se descarga el Java oficial (defecto true).
func (l LauncherConfig) DownloadJavaEnabled() bool {
	if l.DownloadJavaRuntime == nil {
		return true
	}
	return *l.DownloadJavaRuntime
}

// NewsEnabledValue indica si las noticias están activadas (defecto true).
func (l LauncherConfig) NewsEnabledValue() bool {
	if l.NewsEnabled == nil {
		return true
	}
	return *l.NewsEnabled
}

// BackgroundConfig describe el fondo del launcher.
type BackgroundConfig struct {
	Type            string   `json:"type"`
	ImagePath       string   `json:"imagePath"`
	VideoPath       string   `json:"videoPath"`
	DynamicImages   []string `json:"dynamicImages"`
	DynamicOrder    string   `json:"dynamicOrder"`
	DynamicInterval int      `json:"dynamicInterval"`
	ImageAuthor     string   `json:"imageAuthor,omitempty"`
	ImageModName    string   `json:"imageModName,omitempty"`
	ImageUrl        string   `json:"imageUrl,omitempty"`
}

// MusicConfig refleja la UI de música de fondo (interruptor y volumen).
type MusicConfig struct {
	Enabled bool    `json:"enabled"`
	Volume  float64 `json:"volume"`
}

// GameLogsConfig son los ajustes del panel de registros (Ajustes > Registros).
// Se guardan en launcher_config.json.
//
// El autoscroll y las líneas del launcher NO viven aquí: son preferencias de
// la sesión del panel (arrancan siempre encendidas y se apagan en caliente),
// así que guardarlas soloservía para que una config vieja los dejara
// apagados para siempre.
type GameLogsConfig struct {
	// MaxLines es cuántas líneas se guardan en memoria para el log en vivo
	// (0 = el valor por defecto del backend).
	MaxLines int `json:"maxLines"`
	// OpenOnCrash abre el panel de registros cuando un juego se cae.
	OpenOnCrash bool `json:"openOnCrash"`
	// KeepDays borra los registros más viejos que esos días al arrancar y al
	// guardar la config (0 = conservarlos para siempre).
	KeepDays int `json:"keepDays"`
	// MaxSizeMB limita el tamaño total de la carpeta de registros (del
	// launcher y de las partidas). Si se supera, se borran los más viejos
	// hasta bajar del tope (0 = sin límite).
	MaxSizeMB int `json:"maxSizeMB"`
}

// GameLogsConfigValue devuelve los valores por defecto del panel de
// registros (límite de líneas en memoria) y sanea los topes de retención.
func (g GameLogsConfig) GameLogsConfigValue() GameLogsConfig {
	out := g
	if out.MaxLines <= 0 {
		out.MaxLines = 2000
	}
	if out.KeepDays < 0 {
		out.KeepDays = 0
	}
	if out.MaxSizeMB < 0 {
		out.MaxSizeMB = 0
	}
	return out
}

// Personalization agrupa escala, fondo, música de fondo y tipografías.
type Personalization struct {
	UIScale         int              `json:"uiScale"`
	Background      BackgroundConfig `json:"background"`
	BackgroundMusic MusicConfig      `json:"backgroundMusic"`
	FontPrimary     string           `json:"fontPrimary"`
	FontSecondary   string           `json:"fontSecondary"`
}

// AppearanceConfig refleja 1:1 el estado de useAppearance del frontend.
type AppearanceConfig struct {
	Wave                 *bool                      `json:"wave,omitempty"`
	Shadows              *bool                      `json:"shadows,omitempty"`
	Blur                 *bool                      `json:"blur,omitempty"`
	Animations           *bool                      `json:"animations,omitempty"`
	BlurTarget           string                     `json:"blurTarget"`
	Rounded              string                     `json:"rounded"`
	BorderWidth          int                        `json:"borderWidth"`
	BorderStyle          string                     `json:"borderStyle"`
	BorderRadius         int                        `json:"borderRadius"`
	AnimSpeed            *float64                   `json:"animSpeed,omitempty"`
	UiFont               string                     `json:"uiFont"`
	DisplayFont          string                     `json:"displayFont"`
	TitleSize            int                        `json:"titleSize"`
	TextSize             int                        `json:"textSize"`
	PanelOpacity         int                        `json:"panelOpacity"`
	BgVeil               int                        `json:"bgVeil"`
	IconScale            int                        `json:"iconScale"`
	TitleShadow          *launcherassets.FontShadow `json:"titleShadow,omitempty"`
	TextShadow           *launcherassets.FontShadow `json:"textShadow,omitempty"`
	Accent               string                     `json:"accent"`
	Sidebar              string                     `json:"sidebar"`
	Modal                string                     `json:"modal"`
	Dock                 string                     `json:"dock"`
	Plain                map[string]string          `json:"plain"`
	NotificationPosition string                     `json:"notificationPosition"`
	NotificationDuration int                        `json:"notificationDuration"`
	// Posiciones de los elementos reubicables (mismo vocabulario que la
	// rejilla del frontend). Dos elementos nunca comparten posición: el
	// saneado lo garantiza también en configs editadas a mano.
	SidebarPosition        string `json:"sidebarPosition"`
	DockPosition           string `json:"dockPosition"`
	UserWidgetPosition     string `json:"userWidgetPosition"`
	DownloadWidgetPosition string `json:"downloadWidgetPosition"`
	// Pantalla de carga: intro elegida, tema propio y forma de avance.
	IntroId         string `json:"introId"`
	IntroAccent     string `json:"introAccent"`
	IntroBackground string `json:"introBackground"`
	IntroSurface    string `json:"introSurface"`
	IntroFont       string `json:"introFont"`
	IntroWeight     string `json:"introWeight"`
	IntroSpacing    string `json:"introSpacing"`
	IntroScale      string `json:"introScale"`
	LoaderStyle     string `json:"loaderStyle"`
	// IntroVideoPath es la animación de carga personalizada (MP4/WEBM/GIF)
	// importada a cache/backgrounds; vacío = se usa la intro elegida. Cuando
	// existe, ocupa el 100 % del bootstrap y tapa el contenido central.
	IntroVideoPath string `json:"introVideoPath"`
	// IntroBgImagePath es la imagen de fondo del bootstrap (en vez del color
	// sólido); vacío = color de la intro. Solo se ve cuando no hay animación.
	IntroBgImagePath string `json:"introBgImagePath"`
	// IntroMediaOpacity es la opacidad 0..100 del fondo y la animación del
	// bootstrap (100 = sólido). Permite atenuarlos para leer el contenido.
	IntroMediaOpacity  int      `json:"introMediaOpacity"`
	IntroCentralHidden bool     `json:"introCentralHidden"`
	MenuSidebar        []string `json:"menuSidebar"`
	MenuDock           []string `json:"menuDock"`
	// MenuHidden son los botones ocultos por el usuario (no se ven en
	// ninguna zona; el editor los ofrece en su zona de fábrica). Sin esta
	// lista no se distingue "oculto a propósito" de "botón nuevo que aún
	// no está en lo guardado", y el orden visible los repondría solos.
	MenuHidden []string `json:"menuHidden"`
	// AccountCard muestra la tarjeta de cuenta suelta (avatar y nombre) abajo
	// a la izquierda. Apagada, la cuenta pasa a ser un botón más del menú, en
	// la barra que el usuario elija. Nunca están las dos a la vez.
	AccountCard *bool `json:"accountCard,omitempty"`
	// Shortcuts son los atajos de teclado configurables (id → combo
	// canónico, p. ej. "zoomIn" → "Ctrl++"). Nil equivale a los de
	// fábrica (ver DefaultAppearance): el saneado los rellena.
	Shortcuts map[string]string `json:"shortcuts,omitempty"`
}

// WaveValue devuelve el valor efectivo (nil = true).
func (a AppearanceConfig) WaveValue() bool {
	if a.Wave == nil {
		return true
	}
	return *a.Wave
}

// ShadowsValue devuelve el valor efectivo (nil = true).
func (a AppearanceConfig) ShadowsValue() bool {
	if a.Shadows == nil {
		return true
	}
	return *a.Shadows
}

// BlurValue devuelve el valor efectivo (nil = false).
func (a AppearanceConfig) BlurValue() bool {
	if a.Blur == nil {
		return false
	}
	return *a.Blur
}

// AnimationsValue devuelve el valor efectivo (nil = true).
func (a AppearanceConfig) AnimationsValue() bool {
	if a.Animations == nil {
		return true
	}
	return *a.Animations
}

// AnimSpeedValue devuelve la velocidad (nil = 1, el 0 explícito se respeta).
func (a AppearanceConfig) AnimSpeedValue() float64 {
	if a.AnimSpeed == nil {
		return 1
	}
	return *a.AnimSpeed
}

// AccountCardValue devuelve el valor efectivo (nil = true: la tarjeta de
// cuenta sale por defecto; apagada, la cuenta es un botón del menú).
func (a AppearanceConfig) AccountCardValue() bool {
	if a.AccountCard == nil {
		return true
	}
	return *a.AccountCard
}

// ExtraData mapea las claves lógicas a sus archivos.
type ExtraData struct {
	Assets       string `json:"assets"`
	Accounts     string `json:"accounts"`
	History      string `json:"history"`
	Profiles     string `json:"profiles"`
	CrashHistory string `json:"crashHistory"`
}

// UnmarshalJSON acepta objeto o lista vieja de nombres de archivo.
func (e *ExtraData) UnmarshalJSON(b []byte) error {
	type alias ExtraData
	var obj alias
	if err := json.Unmarshal(b, &obj); err == nil {
		*e = ExtraData(obj)
		return nil
	}
	var arr []string
	if err := json.Unmarshal(b, &arr); err != nil {
		return fmt.Errorf("extraData: formato invalido")
	}
	for _, n := range arr {
		switch n {
		case FileAssets:
			e.Assets = n
		case FileAccounts:
			e.Accounts = n
		case FileHistory:
			e.History = n
		case FileProfiles:
			e.Profiles = n
		case FileCrashHistory:
			e.CrashHistory = n
		}
	}
	return nil
}

// Config es la raíz de launcher_config.json en esquema v1.
type Config struct {
	SchemaVersion   int              `json:"schemaVersion"`
	AppVersion      string           `json:"appVersion,omitempty"`
	MinecraftConfig MinecraftConfig  `json:"minecraftConfig"`
	Launcher        LauncherConfig   `json:"launcher"`
	Personalization Personalization  `json:"personalization"`
	Appearance      AppearanceConfig `json:"appearance"`
	// GameLogs son los ajustes del panel de registros del juego.
	GameLogs    GameLogsConfig `json:"gameLogs"`
	ExtraData   ExtraData      `json:"extraData"`
	FirstLaunch bool           `json:"firstLaunch"`
}
