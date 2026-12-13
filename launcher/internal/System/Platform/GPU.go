package platform

import (
	"encoding/json"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strconv"
	"strings"
)

// GPUInfo describe una GPU detectada en el equipo. El ID es lo que se guarda
// en la configuración y lo que usa el lanzador para forzar esa GPU (en Linux,
// DRI_PRIME). En equipos donde el sistema no permite elegir, se detecta igual
// para que el usuario vea qué hardware tiene.
type GPUInfo struct {
	ID        string `json:"id"`
	Name      string `json:"name"`
	Vendor    string `json:"vendor"`
	Driver    string `json:"driver"`
	Type      string `json:"type"`
	VRAMMB    int    `json:"vramMB"`
	IsDefault bool   `json:"isDefault"`
}

// DetectGPUs devuelve las GPU del equipo. Nunca devuelve una lista vacía:
// si no se detecta nada, entrega la opción automática del sistema.
func DetectGPUs() []GPUInfo {
	var gpus []GPUInfo
	switch runtime.GOOS {
	case "linux":
		gpus = detectGPUsLinux()
	case "windows":
		gpus = detectGPUsWindows()
	case "darwin":
		gpus = detectGPUsDarwin()
	}
	if len(gpus) == 0 {
		return []GPUInfo{{
			ID:        "auto",
			Name:      "GPU predeterminada del sistema",
			Type:      "unknown",
			IsDefault: true,
		}}
	}
	// Una sola GPU marcada como predeterminada (la primera si ninguna lo está).
	hasDefault := false
	for _, gpu := range gpus {
		if gpu.IsDefault {
			hasDefault = true
			break
		}
	}
	if !hasDefault && len(gpus) > 0 {
		gpus[0].IsDefault = true
	}
	return gpus
}

func detectGPUsLinux() []GPUInfo {
	entries, _ := filepath.Glob("/sys/class/drm/card*")
	pciNames := linuxPCINames()
	var gpus []GPUInfo
	for _, card := range entries {
		base := filepath.Base(card)
		if !isDRMCard(base) {
			continue
		}
		deviceDir := filepath.Join(card, "device")
		slot := ""
		if target, err := filepath.EvalSymlinks(deviceDir); err == nil {
			slot = filepath.Base(target)
		}
		vendorID := readTrimmed(deviceDir, "vendor")
		driver := ""
		if target, err := filepath.EvalSymlinks(filepath.Join(deviceDir, "driver")); err == nil {
			driver = filepath.Base(target)
		}
		vram := readIntFile(deviceDir, "mem_info_vram_total")
		if vram <= 0 {
			vram = readIntFile(deviceDir, "mem_info_gtt_total")
		}
		name := pciNames[normalizePCISlot(slot)]
		if name == "" {
			name = vendorLabel(vendorID)
		}
		if name == "" {
			name = base
		}
		id := "pci-" + slot
		if slot == "" {
			id = base
		}
		gpus = append(gpus, GPUInfo{
			ID:        id,
			Name:      name,
			Vendor:    vendorLabel(vendorID),
			Driver:    driver,
			Type:      guessGPUType(vendorID, driver, vram),
			VRAMMB:    int(vram / 1024 / 1024),
			IsDefault: readRawFile(filepath.Join(deviceDir, "boot_vga")) == "1",
		})
	}
	return gpus
}

func isDRMCard(base string) bool {
	if !strings.HasPrefix(base, "card") || len(base) <= 4 {
		return false
	}
	for _, r := range base[4:] {
		if r < '0' || r > '9' {
			return false
		}
	}
	return true
}

func readTrimmed(dir, name string) string {
	return strings.TrimSpace(readRawFile(filepath.Join(dir, name)))
}

func readRawFile(path string) string {
	data, err := os.ReadFile(path)
	if err != nil {
		return ""
	}
	return strings.TrimSpace(string(data))
}

func readIntFile(dir, name string) int64 {
	n, err := strconv.ParseInt(readTrimmed(dir, name), 10, 64)
	if err != nil {
		return 0
	}
	return n
}

func normalizePCISlot(slot string) string {
	slot = strings.TrimSpace(slot)
	// sysfs usa "0000:01:00.0"; lspci -mm muestra "01:00.0".
	if len(slot) > 7 && strings.Count(slot, ":") == 2 {
		return slot[len(slot)-7:]
	}
	return slot
}

// linuxPCINames lee los nombres de dispositivo de lspci (si está instalado).
// Sin lspci se usan los IDs de vendor, que siempre existen en sysfs.
func linuxPCINames() map[string]string {
	out, err := exec.Command("lspci", "-mm", "-nn").Output()
	if err != nil {
		return nil
	}
	names := make(map[string]string)
	for _, line := range strings.Split(string(out), "\n") {
		fields := splitQuotedFields(line)
		if len(fields) < 4 {
			continue
		}
		names[normalizePCISlot(fields[0])] = fields[3]
	}
	return names
}

// splitQuotedFields separa una línea de lspci -mm respetando las comillas.
func splitQuotedFields(line string) []string {
	var fields []string
	var cur strings.Builder
	inQuotes := false
	flush := func() {
		if cur.Len() > 0 {
			fields = append(fields, cur.String())
			cur.Reset()
		}
	}
	for _, r := range line {
		switch {
		case r == '"':
			inQuotes = !inQuotes
		case r == ' ' && !inQuotes:
			flush()
		default:
			cur.WriteRune(r)
		}
	}
	flush()
	return fields
}

func vendorLabel(vendorID string) string {
	switch strings.ToLower(strings.TrimSpace(vendorID)) {
	case "0x1002":
		return "AMD"
	case "0x8086":
		return "Intel"
	case "0x10de":
		return "NVIDIA"
	case "0x13b5":
		return "ARM"
	case "0x5143":
		return "Qualcomm"
	case "0x1010":
		return "Imagination"
	case "0x1ae0":
		return "Google"
	}
	return ""
}

func guessGPUType(vendorID, driver string, vram int64) string {
	driver = strings.ToLower(driver)
	switch {
	case strings.Contains(driver, "llvmpipe"), strings.Contains(driver, "swrast"), strings.Contains(driver, "software"):
		return "software"
	case strings.Contains(driver, "nvidia"), strings.EqualFold(vendorID, "0x10de"):
		return "dedicated"
	case vram >= 512*1024*1024:
		return "dedicated"
	case driver == "":
		return "unknown"
	default:
		return "integrated"
	}
}

func detectGPUsWindows() []GPUInfo {
	const script = "Get-CimInstance Win32_VideoController | Select-Object Name,DriverVersion,AdapterRAM,PNPDeviceID | ConvertTo-Json -Compress"
	out, err := exec.Command("powershell", "-NoProfile", "-NonInteractive", "-Command", script).Output()
	if err != nil || len(strings.TrimSpace(string(out))) == 0 {
		return nil
	}
	type winGPU struct {
		Name          string `json:"Name"`
		DriverVersion string `json:"DriverVersion"`
		AdapterRAM    uint64 `json:"AdapterRAM"`
		PNPDeviceID   string `json:"PNPDeviceID"`
	}
	var list []winGPU
	if err := json.Unmarshal(out, &list); err != nil {
		var single winGPU
		if json.Unmarshal(out, &single) != nil {
			return nil
		}
		list = []winGPU{single}
	}
	var gpus []GPUInfo
	for _, item := range list {
		name := strings.TrimSpace(item.Name)
		if name == "" {
			continue
		}
		id := strings.TrimSpace(item.PNPDeviceID)
		if id == "" {
			id = name
		}
		gpus = append(gpus, GPUInfo{
			ID:        id,
			Name:      name,
			Driver:    item.DriverVersion,
			Type:      guessGPUTypeByName(name),
			VRAMMB:    int(item.AdapterRAM / 1024 / 1024),
			IsDefault: len(gpus) == 0,
		})
	}
	return gpus
}

func detectGPUsDarwin() []GPUInfo {
	out, err := exec.Command("system_profiler", "SPDisplaysDataType", "-json").Output()
	if err != nil {
		return nil
	}
	var payload struct {
		Displays []map[string]interface{} `json:"SPDisplaysDataType"`
	}
	if err := json.Unmarshal(out, &payload); err != nil {
		return nil
	}
	var gpus []GPUInfo
	for _, item := range payload.Displays {
		name := firstString(item, "sppci_model", "spdisplays_model", "_name")
		if name == "" {
			continue
		}
		vendorRaw := firstString(item, "spdisplays_vendor", "sppci_vendor")
		vram := parseVRAMMB(firstString(item, "spdisplays_vram", "_spdisplays_vram"))
		gpus = append(gpus, GPUInfo{
			ID:        name,
			Name:      name,
			Vendor:    vendorRaw,
			Type:      guessGPUTypeByName(name + " " + vendorRaw),
			VRAMMB:    vram,
			IsDefault: len(gpus) == 0,
		})
	}
	return gpus
}

func firstString(item map[string]interface{}, keys ...string) string {
	for _, key := range keys {
		if value, ok := item[key]; ok {
			if text, ok := value.(string); ok && strings.TrimSpace(text) != "" {
				return strings.TrimSpace(text)
			}
		}
	}
	return ""
}

// parseVRAMMB acepta “8 GB”, “1536 MB” o un número en bytes.
func parseVRAMMB(raw string) int {
	text := strings.ToLower(strings.TrimSpace(raw))
	if text == "" {
		return 0
	}
	fields := strings.Fields(text)
	if len(fields) == 0 {
		return 0
	}
	number, err := strconv.ParseFloat(fields[0], 64)
	if err != nil {
		return 0
	}
	unit := ""
	if len(fields) > 1 {
		unit = fields[1]
	}
	switch {
	case strings.HasPrefix(unit, "gb"):
		return int(number * 1024)
	case strings.HasPrefix(unit, "mb"):
		return int(number)
	default:
		// Sin unidad se asume MB (formato habitual de system_profiler).
		return int(number)
	}
}

func guessGPUTypeByName(name string) string {
	lower := strings.ToLower(name)
	switch {
	case strings.Contains(lower, "microsoft basic"), strings.Contains(lower, "remote display"), strings.Contains(lower, "llvmpipe"), strings.Contains(lower, "swiftshader"):
		return "software"
	case strings.Contains(lower, "nvidia"), strings.Contains(lower, "geforce"), strings.Contains(lower, "rtx"), strings.Contains(lower, "radeon rx"), strings.Contains(lower, "arc "):
		return "dedicated"
	case strings.Contains(lower, "intel"), strings.Contains(lower, "uhd"), strings.Contains(lower, "iris"), strings.Contains(lower, "radeon graphics"), strings.Contains(lower, "vega"), strings.Contains(lower, "apple"):
		return "integrated"
	}
	return "unknown"
}
