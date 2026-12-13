package game

import (
	"time"

	"StepLauncher/internal/Game/Modloader"
)

type AuthLibConfig struct {
	Enabled          bool   `json:"enabled"`
	InjectorPath     string `json:"injectorPath,omitempty"`
	AuthServerURL    string `json:"authServerUrl,omitempty"`
	PreVerifyServer  bool   `json:"preVerifyServer"`
	PreVerifyTimeout int    `json:"preVerifyTimeout,omitempty"`
	SkipServerCheck  bool   `json:"skipServerCheck"`
	Username         string `json:"username,omitempty"`
	ServerToken      string `json:"serverToken,omitempty"`
}

type AdvancedConfig struct {
	AuthLibConfig AuthLibConfig `json:"authlib,omitempty"`

	JavaExec        string `json:"javaExec,omitempty"`
	UseOfficialJava bool   `json:"useOfficialJava"`
	MinRAM          int    `json:"minRam"`
	MaxRAM          int    `json:"maxRam"`
	GCPreset        string `json:"gcPreset,omitempty"`
	GPUPreference   string `json:"gpuPreference,omitempty"`
	GPUPreset       string `json:"gpuPreset,omitempty"`
	GPUDevice       string `json:"gpuDevice,omitempty"`
	GPUBackend      string `json:"gpuBackend,omitempty"`
	// AndroidRenderer elige el perfil gráfico del motor en Android (auto,
	// gles2, gles3 o zink). LwjglStack fuerza la pila LWJGL (auto, lwjgl33
	// o lwjgl34). Ninguno se usa en escritorio.
	AndroidRenderer        string `json:"androidRenderer,omitempty"`
	LwjglStack             string `json:"lwjglStack,omitempty"`
	GPUShaderCacheDisabled bool   `json:"gpuShaderCacheDisabled"`
	GPUVsyncOff            bool   `json:"gpuVsyncOff"`
	// GPUThreading nil equivale a true (carga GL en un hilo aparte).
	GPUThreading         *bool  `json:"gpuThreading,omitempty"`
	HardwareAcceleration *bool  `json:"hardwareAcceleration,omitempty"`
	Fullscreen           bool   `json:"fullscreen"`
	CustomResolution     bool   `json:"customResolution"`
	ResWidth             int    `json:"resWidth"`
	ResHeight            int    `json:"resHeight"`
	WindowTitle          string `json:"windowTitle,omitempty"`
	DemoUser             bool   `json:"demoUser"`
	UserType             string `json:"userType,omitempty"`
	LogLevel             string `json:"logLevel,omitempty"`
	DetailedLogs         bool   `json:"detailedLogs"`

	// CustomAgentEnabled usa un -javaagent propio EN LUGAR del
	// authlib-injector (cuando está activo, el injector no se inyecta: los
	// dos juntos se rompen). Un agente ajeno puede interferir con la sesión
	// y dejar al jugador sin skin ni capa dentro del juego.
	CustomAgentEnabled bool `json:"customAgentEnabled"`
	// CustomAgentPath es la ruta al .jar del JavaAgent personalizado.
	CustomAgentPath string `json:"customAgentPath,omitempty"`
	// CustomAgentArgs son los parámetros manuales del JavaAgent: el usuario
	// los escribe a mano tal cual los pida su agente.
	CustomAgentArgs string `json:"customAgentArgs,omitempty"`

	RuntimeDir     string `json:"runtimeDir,omitempty"`
	GameDir        string `json:"gameDir,omitempty"`
	AssetsDir      string `json:"assetsDir,omitempty"`
	LibrariesDir   string `json:"librariesDir,omitempty"`
	VersionsDir    string `json:"versionsDir,omitempty"`
	NativesBaseDir string `json:"nativesBaseDir,omitempty"`
	NativesDir     string `json:"nativesDir,omitempty"`
	CacheDir       string `json:"cacheDir,omitempty"`
	WorkingDir     string `json:"workingDir,omitempty"`

	AssetIndexID      string `json:"assetIndexId,omitempty"`
	AssetIndexType    string `json:"assetIndexType,omitempty"`
	AssetIndexURL     string `json:"assetIndexUrl,omitempty"`
	AssetIndexVirtual *bool  `json:"assetIndexVirtual,omitempty"`
	DisableAssets     bool   `json:"disableAssets"`
	ForceReindex      bool   `json:"forceReindex"`

	ServerAddress string `json:"serverAddress,omitempty"`
	ServerPort    int    `json:"serverPort"`

	QuickPlayPath      string `json:"quickPlayPath,omitempty"`
	MinecraftLogConfig string `json:"minecraftLogConfig,omitempty"`
	MaxMetaspaceSize   int    `json:"maxMetaspaceSize,omitempty"`
	StackSize          int    `json:"stackSize,omitempty"`

	JavaArgs []string `json:"javaArgs,omitempty"`
	GameArgs []string `json:"gameArgs,omitempty"`

	DisableLibraries    bool `json:"disableLibraries"`
	SkipLibraryCheck    bool `json:"skipLibraryCheck"`
	SkipAssetCheck      bool `json:"skipAssetCheck"`
	SkipNativeExtract   bool `json:"skipNativeExtract"`
	SkipVersionDownload bool `json:"skipVersionDownload"`

	ExecutionPlan  *modloader.ExecutionPlan `json:"-"`
	ProfileVersion string                   `json:"profileVersion,omitempty"`
	BaseVersion    string                   `json:"baseVersion,omitempty"`

	EnvironmentVars map[string]string `json:"environmentVars,omitempty"`
	JVMFlags        map[string]bool   `json:"jvmFlags,omitempty"`
	CleanupDelay    time.Duration     `json:"-"`

	DownloadConcurrency int    `json:"downloadConcurrency,omitempty"`
	MaxRetries          int    `json:"maxRetries,omitempty"`
	ConnectionTimeout   int    `json:"connectionTimeout,omitempty"`
	ProxyHost           string `json:"proxyHost,omitempty"`
	ProxyPort           int    `json:"proxyPort,omitempty"`
	ProxyUser           string `json:"proxyUser,omitempty"`
	ProxyPass           string `json:"proxyPass,omitempty"`
	LibraryCustomRepo   string `json:"libraryCustomRepo,omitempty"`
	AssetCustomURL      string `json:"assetCustomUrl,omitempty"`
	ForceRedownload     bool   `json:"forceRedownload"`

	JavaModulePath string   `json:"javaModulePath,omitempty"`
	JavaAddModules []string `json:"javaAddModules,omitempty"`
	JavaAddExports []string `json:"javaAddExports,omitempty"`
	JavaAddOpens   []string `json:"javaAddOpens,omitempty"`

	DirectMemorySize  int `json:"directMemorySize,omitempty"`
	ReservedCodeCache int `json:"reservedCodeCache,omitempty"`
	MetaspaceSize     int `json:"metaspaceSize,omitempty"`

	VerifyBeforeLaunch bool `json:"verifyBeforeLaunch"`

	AllowServerList  *bool  `json:"allowServerList,omitempty"`
	AllowMultiplayer *bool  `json:"allowMultiplayer,omitempty"`
	AllowChat        *bool  `json:"allowChat,omitempty"`
	AllowRealms      *bool  `json:"allowRealms,omitempty"`
	FramerateLimit   int    `json:"framerateLimit,omitempty"`
	Renderer         string `json:"renderer,omitempty"`

	PreLaunchCommand  string `json:"preLaunchCommand,omitempty"`
	PostLaunchCommand string `json:"postLaunchCommand,omitempty"`

	LogKeepDays  int `json:"logKeepDays,omitempty"`
	LogMaxFiles  int `json:"logMaxFiles,omitempty"`
	GameLogLines int `json:"gameLogLines,omitempty"`

	LibraryExcludePatterns []string `json:"libraryExcludePatterns,omitempty"`
}

func DefaultAdvancedConfig() AdvancedConfig {
	return AdvancedConfig{
		MinRAM:              64,
		MaxRAM:              2048,
		UserType:            "mojang",
		GPUDevice:           "auto",
		GPUBackend:          "auto",
		AndroidRenderer:     "auto",
		LwjglStack:          "auto",
		GPUPreset:           "balanced",
		CleanupDelay:        5 * time.Minute,
		DownloadConcurrency: 4,
		MaxRetries:          3,
		ConnectionTimeout:   30,
		GameLogLines:        1500,
		VerifyBeforeLaunch:  true,
	}
}

// GPUThreadingEnabled indica si la carga GL va en un hilo aparte (nil = true).
func (a AdvancedConfig) GPUThreadingEnabled() bool {
	if a.GPUThreading == nil {
		return true
	}
	return *a.GPUThreading
}

// MergeAdvancedConfig superpone los valores informative de la capa sobre la
// base. Un valor "vacío" (false, 0, "", nil, lista vacía) NO pisa la base:
// es la diferencia entre "no informado" y "informado en falso", que en Go no
// se puede distinguir con un bool plano.
//
// Se usa para las instancias: la base es la config global del launcher y la
// capa es la config avanzada que la instancia guardó por su cuenta.
func MergeAdvancedConfig(base, layer AdvancedConfig) AdvancedConfig {
	out := base

	// Interruptores: solo un "true" informado pisa la base.
	if layer.CustomAgentEnabled {
		out.CustomAgentEnabled = true
	}
	if layer.DisableAssets {
		out.DisableAssets = true
	}
	if layer.ForceReindex {
		out.ForceReindex = true
	}
	if layer.SkipLibraryCheck {
		out.SkipLibraryCheck = true
	}
	if layer.SkipAssetCheck {
		out.SkipAssetCheck = true
	}
	if layer.SkipNativeExtract {
		out.SkipNativeExtract = true
	}
	if layer.SkipVersionDownload {
		out.SkipVersionDownload = true
	}
	if layer.DisableLibraries {
		out.DisableLibraries = true
	}
	if layer.ForceRedownload {
		out.ForceRedownload = true
	}
	if layer.VerifyBeforeLaunch {
		out.VerifyBeforeLaunch = true
	}
	if layer.CustomResolution {
		out.CustomResolution = true
	}
	if layer.DemoUser {
		out.DemoUser = true
	}
	if layer.Fullscreen {
		out.Fullscreen = true
	}
	if layer.DetailedLogs {
		out.DetailedLogs = true
	}
	if layer.UseOfficialJava {
		out.UseOfficialJava = true
	}
	if layer.HardwareAcceleration != nil {
		out.HardwareAcceleration = layer.HardwareAcceleration
	}
	if layer.GPUThreading != nil {
		out.GPUThreading = layer.GPUThreading
	}
	if layer.AllowServerList != nil {
		out.AllowServerList = layer.AllowServerList
	}
	if layer.AllowMultiplayer != nil {
		out.AllowMultiplayer = layer.AllowMultiplayer
	}
	if layer.AllowChat != nil {
		out.AllowChat = layer.AllowChat
	}
	if layer.AllowRealms != nil {
		out.AllowRealms = layer.AllowRealms
	}

	// Textos: solo un texto no vacío pisa la base.
	if layer.JavaExec != "" {
		out.JavaExec = layer.JavaExec
	}
	if layer.GCPreset != "" {
		out.GCPreset = layer.GCPreset
	}
	if layer.GPUPreference != "" {
		out.GPUPreference = layer.GPUPreference
	}
	if layer.GPUDevice != "" {
		out.GPUDevice = layer.GPUDevice
	}
	if layer.GPUPreset != "" {
		out.GPUPreset = layer.GPUPreset
	}
	if layer.GPUBackend != "" {
		out.GPUBackend = layer.GPUBackend
	}
	if layer.AndroidRenderer != "" {
		out.AndroidRenderer = layer.AndroidRenderer
	}
	if layer.LwjglStack != "" {
		out.LwjglStack = layer.LwjglStack
	}
	if layer.GPUShaderCacheDisabled {
		out.GPUShaderCacheDisabled = true
	}
	if layer.GPUVsyncOff {
		out.GPUVsyncOff = true
	}
	if layer.WindowTitle != "" {
		out.WindowTitle = layer.WindowTitle
	}
	if layer.UserType != "" {
		out.UserType = layer.UserType
	}
	if layer.CustomAgentPath != "" {
		out.CustomAgentPath = layer.CustomAgentPath
	}
	if layer.CustomAgentArgs != "" {
		out.CustomAgentArgs = layer.CustomAgentArgs
	}
	if layer.PreLaunchCommand != "" {
		out.PreLaunchCommand = layer.PreLaunchCommand
	}
	if layer.PostLaunchCommand != "" {
		out.PostLaunchCommand = layer.PostLaunchCommand
	}
	if layer.MinecraftLogConfig != "" {
		out.MinecraftLogConfig = layer.MinecraftLogConfig
	}

	// Números: solo un valor > 0 pisa la base.
	if layer.MinRAM > 0 {
		out.MinRAM = layer.MinRAM
	}
	if layer.MaxRAM > 0 {
		out.MaxRAM = layer.MaxRAM
	}
	if layer.ResWidth > 0 {
		out.ResWidth = layer.ResWidth
	}
	if layer.ResHeight > 0 {
		out.ResHeight = layer.ResHeight
	}
	if layer.ServerPort > 0 {
		out.ServerPort = layer.ServerPort
	}
	if layer.MaxMetaspaceSize > 0 {
		out.MaxMetaspaceSize = layer.MaxMetaspaceSize
	}
	if layer.StackSize > 0 {
		out.StackSize = layer.StackSize
	}
	if layer.FramerateLimit > 0 {
		out.FramerateLimit = layer.FramerateLimit
	}
	if layer.LogKeepDays > 0 {
		out.LogKeepDays = layer.LogKeepDays
	}
	if layer.LogMaxFiles > 0 {
		out.LogMaxFiles = layer.LogMaxFiles
	}
	if layer.GameLogLines > 0 {
		out.GameLogLines = layer.GameLogLines
	}
	if layer.DownloadConcurrency > 0 {
		out.DownloadConcurrency = layer.DownloadConcurrency
	}
	if layer.MaxRetries > 0 {
		out.MaxRetries = layer.MaxRetries
	}
	if layer.ConnectionTimeout > 0 {
		out.ConnectionTimeout = layer.ConnectionTimeout
	}

	// Listas y mapas: solo si tienen algo.
	if len(layer.JavaArgs) > 0 {
		out.JavaArgs = layer.JavaArgs
	}
	if len(layer.GameArgs) > 0 {
		out.GameArgs = layer.GameArgs
	}
	if len(layer.EnvironmentVars) > 0 {
		out.EnvironmentVars = layer.EnvironmentVars
	}
	if len(layer.LibraryExcludePatterns) > 0 {
		out.LibraryExcludePatterns = layer.LibraryExcludePatterns
	}
	if len(layer.JavaAddModules) > 0 {
		out.JavaAddModules = layer.JavaAddModules
	}
	if len(layer.JavaAddExports) > 0 {
		out.JavaAddExports = layer.JavaAddExports
	}
	if len(layer.JavaAddOpens) > 0 {
		out.JavaAddOpens = layer.JavaAddOpens
	}
	return out
}
