package history

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"
)

const CrashFileName = "launcher_history_crashes.json"

type CrashEntry struct {
	ID               string `json:"id"`
	Timestamp        int64  `json:"timestamp"`
	Version          string `json:"version"`
	ExitCode         int    `json:"exit_code"`
	CrashReason      string `json:"crash_reason,omitempty"`
	CrashCategory    string `json:"crash_category,omitempty"`
	LauncherLogPath  string `json:"launcherLogPath,omitempty"`
	MinecraftLogPath string `json:"minecraftLogPath,omitempty"`
	JvmLogPath       string `json:"jvmLogPath,omitempty"`
	// Analysis es la explicación de la causa (se guarda con el crash para
	// que el historial siga siendo útil aunque el registro ya no esté).
	Analysis *CrashAnalysis `json:"analysis,omitempty"`
}

type CrashFileData struct {
	Entries []CrashEntry `json:"entries"`
}

type CrashManager struct {
	mu       sync.RWMutex
	filePath string
	data     CrashFileData
}

func NewCrashManager(workDir string) *CrashManager {
	return &CrashManager{
		filePath: filepath.Join(workDir, CrashFileName),
		data: CrashFileData{
			Entries: make([]CrashEntry, 0),
		},
	}
}

// WorkDir es la carpeta que contiene el historial (raíz de los registros).
func (m *CrashManager) WorkDir() string {
	return filepath.Dir(m.filePath)
}

func (m *CrashManager) Load() error {
	m.mu.Lock()
	defer m.mu.Unlock()

	if _, err := os.Stat(m.filePath); os.IsNotExist(err) {
		return nil
	}

	data, err := os.ReadFile(m.filePath)
	if err != nil {
		return err
	}

	if err := json.Unmarshal(data, &m.data); err != nil {
		return fmt.Errorf("failed to parse crash history file: %w", err)
	}

	return nil
}

func (m *CrashManager) save() error {
	data, err := json.MarshalIndent(m.data, "", "  ")
	if err != nil {
		return err
	}
	tmpPath := m.filePath + ".tmp"
	if err := os.WriteFile(tmpPath, data, 0644); err != nil {
		return err
	}
	return os.Rename(tmpPath, m.filePath)
}

func (m *CrashManager) EnsureFile() error {
	m.mu.Lock()
	if _, err := os.Stat(m.filePath); err == nil {
		m.mu.Unlock()
		return nil
	}
	m.mu.Unlock()
	return m.save()
}

func (m *CrashManager) AddEntry(entry CrashEntry) error {
	m.mu.Lock()
	defer m.mu.Unlock()

	if entry.ID == "" {
		entry.ID = fmt.Sprintf("%d-%d", time.Now().UnixNano(), len(m.data.Entries))
	}
	if entry.Timestamp == 0 {
		entry.Timestamp = time.Now().Unix()
	}

	m.data.Entries = append(m.data.Entries, entry)
	return m.save()
}

func (m *CrashManager) GetEntries() []CrashEntry {
	m.mu.RLock()
	defer m.mu.RUnlock()

	res := make([]CrashEntry, len(m.data.Entries))
	copy(res, m.data.Entries)
	return res
}

// DeleteEntry borra un crash por id (false si no existe).
func (m *CrashManager) DeleteEntry(id string) (bool, error) {
	m.mu.Lock()
	defer m.mu.Unlock()

	found := false
	updated := make([]CrashEntry, 0, len(m.data.Entries))
	for _, e := range m.data.Entries {
		if e.ID == id {
			found = true
			continue
		}
		updated = append(updated, e)
	}

	if !found {
		return false, nil
	}

	m.data.Entries = updated
	err := m.save()
	return true, err
}

func (m *CrashManager) Clear() int {
	m.mu.Lock()
	defer m.mu.Unlock()

	count := len(m.data.Entries)
	m.data.Entries = make([]CrashEntry, 0)
	if err := m.save(); err != nil {
		return 0
	}
	return count
}

// cleanInsideDir resuelve una ruta del historial dentro del workDir (vacío
// si se sale de él: los registros nunca leen fuera del launcher).
func cleanInsideDir(workDir, raw string) string {
	path := strings.TrimSpace(raw)
	if path == "" {
		return ""
	}
	if !filepath.IsAbs(path) {
		path = filepath.Join(workDir, path)
	}
	clean := filepath.Clean(path)
	rel, err := filepath.Rel(workDir, clean)
	if err != nil || rel == ".." || strings.HasPrefix(rel, ".."+string(filepath.Separator)) {
		return ""
	}
	return clean
}

// tailFile lee la cola de un archivo (tope de bytes y de líneas).
func tailFile(path string, maxBytes, maxLines int) string {
	data, err := os.ReadFile(path)
	if err != nil || len(data) == 0 {
		return ""
	}
	if len(data) > maxBytes {
		data = data[len(data)-maxBytes:]
	}
	text := string(data)
	lines := strings.Split(text, "\n")
	if len(lines) > maxLines {
		lines = lines[len(lines)-maxLines:]
	}
	return strings.TrimSpace(strings.Join(lines, "\n"))
}

// ReadEntryLogs lee los registros de un crash guardado (reporte JVM + cola
// del log del juego) para enseñarlos en pantalla. Sin entrada o sin
// archivos legibles devuelve vacíos, sin error.
func (m *CrashManager) ReadEntryLogs(id, workDir string) (crashLog, gameOutput string) {
	m.mu.RLock()
	var entry *CrashEntry
	for i := range m.data.Entries {
		if m.data.Entries[i].ID == id {
			found := m.data.Entries[i]
			entry = &found
			break
		}
	}
	m.mu.RUnlock()
	if entry == nil {
		return "", ""
	}
	if path := cleanInsideDir(workDir, entry.JvmLogPath); path != "" {
		crashLog = tailFile(path, 32*1024, 400)
	}
	if path := cleanInsideDir(workDir, entry.MinecraftLogPath); path != "" {
		gameOutput = tailFile(path, 64*1024, 400)
	}
	return crashLog, gameOutput
}
