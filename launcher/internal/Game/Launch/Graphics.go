package launch

import "strings"

// GraphicsOptions son los ajustes gráficos que se traducen a variables de
// entorno del proceso del juego. Se pasan como struct (en vez de AdvancedConfig)
// para que este paquete no dependa del paquete game.
type GraphicsOptions struct {
	Preference          string
	Device              string
	DeviceVendor        string
	Backend             string
	Preset              string
	ShaderCacheDisabled bool
	Threading           bool
	VsyncOff            bool
}

// GraphicsEnv construye las variables de entorno de render. El usuario puede
// pisarlas después con su propio mapa de EnvironmentVars.
func GraphicsEnv(opts GraphicsOptions) map[string]string {
	env := GPUEnvVars(opts.Preference)

	set := func(key, value string) {
		if env == nil {
			env = make(map[string]string)
		}
		env[key] = value
	}

	// La preferencia heredada "dgpu" añade variables exclusivas de NVIDIA.
	// Si la GPU detectada es AMD/Intel hay que retirarlas o el driver GLX
	// intenta cargar la librería de NVIDIA y falla.
	nvidia := strings.Contains(strings.ToLower(opts.DeviceVendor), "nvidia")
	if !nvidia {
		delete(env, "__NV_PRIME_RENDER_OFFLOAD")
		delete(env, "__VK_LAYER_NV_optimus")
		delete(env, "__GLX_VENDOR_LIBRARY_NAME")
	}

	// GPU concreta elegida: en Linux/Mesa se fuerza con DRI_PRIME. Mesa exige
	// el formato de /sys/bus/pci/devices con guiones bajos
	// ("pci-0000_01_00_0"), no la notación con dos puntos de sysfs.
	prime := mesaPRIMEDevice(opts.Device)
	if prime != "" {
		set("DRI_PRIME", prime)
	}
	if nvidia && (opts.Preference == "dgpu" || prime != "") {
		set("__NV_PRIME_RENDER_OFFLOAD", "1")
		set("__VK_LAYER_NV_optimus", "NVIDIA_only")
		set("__GLX_VENDOR_LIBRARY_NAME", "nvidia")
	}

	switch strings.ToLower(strings.TrimSpace(opts.Backend)) {
	case "zink":
		set("MESA_LOADER_DRIVER_OVERRIDE", "zink")
		set("GALLIUM_DRIVER", "zink")
	case "software":
		set("LIBGL_ALWAYS_SOFTWARE", "1")
		set("GALLIUM_DRIVER", "llvmpipe")
	}

	// Caché de shaders: desactivarla evita corrupciones en drivers viejos;
	// el preset decide cuánto espacio se reserva cuando está activa.
	if opts.ShaderCacheDisabled {
		set("MESA_SHADER_CACHE_DISABLE", "true")
	} else {
		switch strings.ToLower(strings.TrimSpace(opts.Preset)) {
		case "performance":
			set("MESA_SHADER_CACHE_MAX_SIZE", "1G")
			set("MESA_DISK_CACHE_SINGLE_FILE", "true")
		case "balanced":
			set("MESA_SHADER_CACHE_MAX_SIZE", "512M")
		case "saver":
			set("MESA_SHADER_CACHE_MAX_SIZE", "128M")
		}
	}

	// Carga de trabajo GL en un hilo aparte (mejora equipos con CPU floja).
	if opts.Threading {
		set("mesa_glthread", "true")
	}

	// Sin V-Sync: menos latencia y más FPS, a costa de tearing.
	if opts.VsyncOff {
		set("vblank_mode", "0")
		set("__GL_SYNC_TO_VBLANK", "0")
		set("MESA_VK_WSI_PRESENT_MODE", "immediate")
	}

	return env
}

// mesaPRIMEDevice convierte el identificador de la GPU al formato que
// entiende DRI_PRIME ("pci-0000_01_00_0"). Devuelve vacío si no es una
// dirección PCI de Linux (por ejemplo, un ID de Windows o macOS): así no se
// pisan variables que solo tienen sentido en Mesa.
func mesaPRIMEDevice(device string) string {
	value := strings.TrimSpace(device)
	if value == "" || strings.EqualFold(value, "auto") || strings.EqualFold(value, "off") {
		return ""
	}
	// Ya viene en el formato de Mesa.
	if strings.HasPrefix(value, "pci-") && strings.Count(value, "_") == 3 && !strings.ContainsAny(value, ":.") {
		return value
	}
	value = strings.TrimPrefix(value, "pci-")
	// "01:00.0" sin dominio: sysfs siempre usa el dominio 0000.
	if strings.Count(value, ":") == 1 {
		value = "0000:" + value
	}
	// Solo aceptamos el patrón dominio:bus:dispositivo.función.
	if strings.Count(value, ":") != 2 || !strings.Contains(value, ".") {
		return ""
	}
	for _, r := range value {
		isHex := (r >= '0' && r <= '9') || (r >= 'a' && r <= 'f') || (r >= 'A' && r <= 'F')
		if !isHex && r != ':' && r != '.' {
			return ""
		}
	}
	value = strings.NewReplacer(":", "_", ".", "_").Replace(value)
	return "pci-" + value
}
