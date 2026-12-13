package config

import (
	"StepLauncher/internal/Config/Version"
	v1 "StepLauncher/internal/Config/v1"
	platform "StepLauncher/internal/System/Platform"
)

func boolPtr(b bool) *bool        { return &b }
func floatPtr(v float64) *float64 { return &v }

// defaultRAMGB calcula la RAM inicial como la mitad de la RAM total
// del equipo, con un mínimo de 2GB y un máximo de 8GB.
func defaultRAMGB() int {
	totalMB := platform.TotalRAMMB()
	if totalMB <= 0 {
		return 4
	}
	halfGB := int(totalMB / 2048)
	if halfGB < 2 {
		return 2
	}
	if halfGB > 8 {
		return 8
	}
	return halfGB
}

// defaultUIScale fija el zoom inicial en 60 % para Android y 100 % para escritorio.
func defaultUIScale() int {
	if platform.IsAndroid() {
		return 60
	}
	return 100
}

func Default() Config {
	return Config{
		SchemaVersion: CurrentSchemaVersion,
		AppVersion:    version.AppVersion,
		MinecraftConfig: MinecraftConfig{
			HardwareEnabled:      false,
			HardwareAcceleration: false,
			GPUType:              "disabled",
			GPUPreset:            "balanced",
			GPUDevice:            "auto",
			GPUBackend:           "auto",
			AndroidRenderer:      "auto",
			LwjglStack:           "auto",
			AndroidSdlMode:       false,
			GPUThreading:         boolPtr(true),
			JavaMode:             "official",
			AuthVerify:           true,
			WindowWidth:          854,
			WindowHeight:         480,
			SeparateGameDir:      boolPtr(true),
			DetailedLogs:         true,
		},
		Launcher: LauncherConfig{
			MaxRAMGB:             defaultRAMGB(),
			MaxMbps:              0,
			MinMbps:              0,
			ConcurrentDownloads:  4,
			HideLauncherOnLaunch: true,
			TrayOnClose:          boolPtr(true),
			MaxRetries:           15,
			StallTimeoutMs:       60000,
			MaxStallRetries:      10,
			SkipVerify:           boolPtr(true),
			VerifyIntegrity:      boolPtr(false),
			IntegritySector:      "todo",
			VerifyBeforeLaunch:   boolPtr(true),
			RichPresence:         boolPtr(true),
			DownloadJavaRuntime:  boolPtr(!platform.IsAndroid()),
			NewsEnabled:          boolPtr(true),
			NotifyInstall:        boolPtr(true),
			NotifyLaunch:         boolPtr(true),
		},
		ExtraData: ExtraData{
			Assets:       FileAssets,
			Accounts:     FileAccounts,
			History:      FileHistory,
			Profiles:     FileProfiles,
			CrashHistory: FileCrashHistory,
		},
		FirstLaunch: true,
		Personalization: Personalization{
			UIScale: defaultUIScale(),
			Background: BackgroundConfig{
				Type:            "none",
				ImagePath:       "",
				VideoPath:       "",
				DynamicImages:   []string{},
				DynamicOrder:    "sequential",
				DynamicInterval: 10,
			},
			BackgroundMusic: MusicConfig{
				Enabled: false,
				Volume:  1,
			},
			FontPrimary:   "Lexend",
			FontSecondary: "Inter",
		},
		Appearance: DefaultAppearance(),
		GameLogs: GameLogsConfig{
			MaxLines: 2000,
			// Apagado de fábrica: al caerse se abre el informe de crash
			// (que explica la causa). El panel de registros se abre a mano
			// o con el botón "Ver registro completo" del informe.
			OpenOnCrash: false,
			// Sin límites de fábrica: los registros se conservan hasta que
			// el usuario decida recortarlos desde Ajustes > Almacenamiento.
			KeepDays:  0,
			MaxSizeMB: 0,
		},
	}
}

// DefaultAppearance devuelve la apariencia de fábrica desde v1
// (fuente única: Config/v1).
func DefaultAppearance() AppearanceConfig {
	return v1.DefaultAppearance()
}
