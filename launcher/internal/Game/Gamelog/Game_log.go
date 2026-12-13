package gamelog

import (
	"fmt"
	"os"
	"path/filepath"
	"regexp"
	"runtime"
	"sort"
	"strings"
	"sync"
	"time"
)

const (
	defaultLimit = 1500
	maxLimit     = 10000
	minLimit     = 100
	defaultKeep  = 7
)

type GameLogConfig struct {
	LogDir       string
	LauncherName string
	Version      string
	Limit        int
	KeepDays     int
	MaxFiles     int
	// AndroidLayout agrupa los registros por versión en
	// <LogDir>/<version>/ y usa un nombre fijo sin fecha. Solo se activa en
	// Android; en escritorio se conserva un archivo por día.
	AndroidLayout bool
}

var mcLogPattern = regexp.MustCompile(`^\[(\d{2}:\d{2}:\d{2})\]\s+\[([^/]+)/(\w+)\](?:\s+\([^)]+\))?:\s+(.*)$`)

type ParsedLogLine struct {
	Time    string
	Thread  string
	Level   string
	Logger  string
	Message string
}

func ParseLine(line string) ParsedLogLine {
	if line == "" {
		return ParsedLogLine{Level: "RAW", Message: line}
	}
	m := mcLogPattern.FindStringSubmatch(line)
	if m != nil {
		return ParsedLogLine{
			Time:    m[1],
			Thread:  m[2],
			Level:   strings.ToUpper(m[3]),
			Logger:  m[2],
			Message: m[4],
		}
	}
	return ParsedLogLine{Level: "RAW", Message: line}
}

type ClasspathEntry struct {
	Path   string
	Exists bool
}

type NativeEntry struct {
	Path string
}

type PreLaunchInfo struct {
	Version, VanillaVersionID, MainClass, JavaExec string
	MinRAM, MaxRAM                                 int
	GCPreset, GPUPreference                        string
	HWAccelDisabled                                bool
	GameDir, AssetsDir, LibrariesDir, NativesDir   string
	AssetIndexID                                   string
	AssetIndexVirtual                              string
	LauncherName, LauncherVersion                  string
	ClasspathEntries                               []ClasspathEntry
	Natives                                        []NativeEntry
	JVMArgs, GameArgs                              []string
}

type GameLogManager struct {
	mu           sync.Mutex
	file         *os.File
	logDir       string
	date         string
	launcherName string
	version      string

	buffer  chan string
	limit   int
	dropped int
	closed  bool

	keepDays    int
	maxFiles    int
	broadcastFn func(stream, line string)
	// androidLayout agrupa por versión y path recuerda el archivo real
	// abierto (con o sin fecha) para que GetLogPath no lo reconstruya mal.
	androidLayout bool
	path          string
}

func (g *GameLogManager) SetBroadcastFn(fn func(stream, line string)) {
	g.mu.Lock()
	defer g.mu.Unlock()
	g.broadcastFn = fn
}

func NewGameLogManager(cfg GameLogConfig) (*GameLogManager, error) {
	limit := cfg.Limit
	if limit <= 0 {
		limit = defaultLimit
	}
	if limit < minLimit {
		limit = minLimit
	}
	if limit > maxLimit {
		limit = maxLimit
	}

	keepDays := cfg.KeepDays
	maxFiles := cfg.MaxFiles

	l := &GameLogManager{
		logDir:        cfg.LogDir,
		launcherName:  cfg.LauncherName,
		version:       cfg.Version,
		limit:         limit,
		keepDays:      keepDays,
		maxFiles:      maxFiles,
		buffer:        make(chan string, limit),
		androidLayout: cfg.AndroidLayout,
	}

	l.cleanupOldLogs()

	if err := l.rotate(); err != nil {
		return nil, err
	}

	return l, nil
}

func (g *GameLogManager) cleanupOldLogs() {
	if g.logDir == "" {
		return
	}

	name := g.launcherName
	if name == "" {
		name = "StepLauncher"
	}

	// En Android el registro vive en <LogDir>/<versión>/ y el nombre no
	// lleva fecha; en escritorio sigue habiendo un archivo por día.
	dir := g.logDir
	prefix := name + "-" + g.version + "-"
	if g.androidLayout {
		dir = filepath.Join(g.logDir, g.version)
		prefix = name + "-" + g.version
	}

	entries, err := os.ReadDir(dir)
	if err != nil {
		return
	}

	type logFile struct {
		path string
		mod  time.Time
	}

	var logs []logFile
	cutoff := time.Now().AddDate(0, 0, -g.keepDays)

	for _, e := range entries {
		if e.IsDir() || !strings.HasPrefix(e.Name(), prefix) || !strings.HasSuffix(e.Name(), ".log") {
			continue
		}
		info, err := e.Info()
		if err != nil {
			continue
		}
		l := logFile{path: filepath.Join(dir, e.Name()), mod: info.ModTime()}

		if g.keepDays > 0 && info.ModTime().Before(cutoff) {
			os.Remove(l.path)
			continue
		}
		logs = append(logs, l)
	}

	if g.maxFiles > 0 && len(logs) > g.maxFiles {
		sort.Slice(logs, func(i, j int) bool {
			return logs[i].mod.After(logs[j].mod)
		})
		for _, l := range logs[g.maxFiles:] {
			os.Remove(l.path)
		}
	}
}

func (g *GameLogManager) rotate() error {
	today := time.Now().Format("2006-01-02")
	if today == g.date && g.file != nil {
		return nil
	}

	if g.file != nil {
		g.file.Close()
		g.file = nil
	}

	g.date = today

	name := g.launcherName
	if name == "" {
		name = "StepLauncher"
	}

	// En Android el registro se agrupa por versión y el nombre es fijo (sin
	// fecha); en escritorio se mantiene un archivo por día.
	dir := g.logDir
	var filename string
	if g.androidLayout {
		dir = filepath.Join(g.logDir, g.version)
		filename = fmt.Sprintf("%s-%s.log", name, g.version)
	} else {
		filename = fmt.Sprintf("%s-%s-%s.log", name, g.version, today)
	}
	path := filepath.Join(dir, filename)

	if err := os.MkdirAll(dir, 0755); err != nil {
		return err
	}

	// O_APPEND: el proceso del juego escribe su salida en este mismo
	// fichero (por stdout/stderr). Sin append, las líneas del launcher se
	// escribirían en su posición y pisarían la salida del juego.
	f, err := os.OpenFile(path, os.O_CREATE|os.O_WRONLY|os.O_TRUNC|os.O_APPEND, 0644)
	if err != nil {
		return err
	}

	g.file = f
	g.path = path
	return nil
}

// FormatPreLaunchInfo devuelve el resumen de lanzamiento en texto plano,
// sin separadores ASCII, con los valores sensibles redactados. Es el mismo
// contenido que se escribe en el log del juego pero apto para mostrar en UI.
func FormatPreLaunchInfo(info PreLaunchInfo) string {
	var b strings.Builder

	fmt.Fprintf(&b, "  Version        : %s\n", info.Version)
	fmt.Fprintf(&b, "  Main Class     : %s\n", info.MainClass)
	fmt.Fprintf(&b, "  Game Dir       : %s\n", info.GameDir)
	fmt.Fprintf(&b, "  Assets Dir     : %s\n", info.AssetsDir)
	fmt.Fprintf(&b, "  Libraries Dir  : %s\n", info.LibrariesDir)
	fmt.Fprintf(&b, "  Natives Dir    : %s\n", info.NativesDir)
	fmt.Fprintf(&b, "  Asset Index    : %s\n", info.AssetIndexID)
	fmt.Fprintf(&b, "  Virtual Assets : %s\n", orStr(info.AssetIndexVirtual, "unset"))
	b.WriteString("\n")

	fmt.Fprintf(&b, "  Java Exec  : %s\n", info.JavaExec)
	fmt.Fprintf(&b, "  Min Memory : %d MB\n", info.MinRAM)
	fmt.Fprintf(&b, "  Max Memory : %d MB\n", info.MaxRAM)
	if info.GCPreset != "" {
		fmt.Fprintf(&b, "  GC Preset  : %s\n", info.GCPreset)
	}
	if info.GPUPreference != "" {
		fmt.Fprintf(&b, "  GPU Pref   : %s\n", info.GPUPreference)
	}
	fmt.Fprintf(&b, "  HW Accel   : %v\n", boolStr(!info.HWAccelDisabled))
	b.WriteString("\n")

	fmt.Fprintf(&b, "  Total entries: %d\n", len(info.ClasspathEntries))
	for _, e := range info.ClasspathEntries {
		mark := "OK"
		if !e.Exists {
			mark = "MISSING"
		}
		fmt.Fprintf(&b, "    [%s] %s\n", mark, e.Path)
	}
	if len(info.Natives) > 0 {
		b.WriteString("\n")
		fmt.Fprintf(&b, "  Native libraries: %d\n", len(info.Natives))
		for _, n := range info.Natives {
			fmt.Fprintf(&b, "    %s\n", n.Path)
		}
	}
	b.WriteString("\n")

	allArgs := append([]string{info.JavaExec}, info.JVMArgs...)
	allArgs = append(allArgs, info.MainClass)
	allArgs = append(allArgs, info.GameArgs...)
	fmt.Fprintf(&b, "  Full launch command (%d args)\n", len(allArgs))
	prevSensitive := false
	for i, a := range allArgs {
		if prevSensitive {
			fmt.Fprintf(&b, "  [%3d] [REDACTED]\n", i)
			prevSensitive = false
			continue
		}
		if isSensitiveFlag(a) {
			prevSensitive = true
		}
		fmt.Fprintf(&b, "  [%3d] %s\n", i, redactSensitive(a))
	}

	return b.String()
}

func (g *GameLogManager) WritePreLaunchInfo(info PreLaunchInfo) {
	g.mu.Lock()
	defer g.mu.Unlock()

	if g.closed || g.file == nil {
		return
	}

	border := strings.Repeat("=", 70)
	dash := strings.Repeat("-", 70)

	g.writeLine(border)
	g.writeLine("  StepLauncher Game Log")
	g.writeLine("  Started    : " + time.Now().Format("2006-01-02 15:04:05"))
	g.writeLine(border)
	g.writeLine("")

	g.writeLine(dash)
	g.writeLine("  SYSTEM")
	g.writeLine(dash)
	g.writeLine(fmt.Sprintf("  OS      : %s / %s", runtime.GOOS, runtime.GOARCH))
	g.writeLine(fmt.Sprintf("  CPU     : %d cores", runtime.NumCPU()))
	g.writeLine(fmt.Sprintf("  RAM     : %d MB (%d min / %d max)", info.MaxRAM, info.MinRAM, info.MaxRAM))
	g.writeLine(fmt.Sprintf("  Go      : %s", runtime.Version()))
	g.writeLine("")

	g.writeLine(dash)
	g.writeLine("  MINECRAFT CONFIGURATION")
	g.writeLine(dash)
	g.writeLine(fmt.Sprintf("  Version        : %s", info.Version))
	g.writeLine(fmt.Sprintf("  Main Class     : %s", info.MainClass))
	g.writeLine(fmt.Sprintf("  Game Dir       : %s", info.GameDir))
	g.writeLine(fmt.Sprintf("  Assets Dir     : %s", info.AssetsDir))
	g.writeLine(fmt.Sprintf("  Libraries Dir  : %s", info.LibrariesDir))
	g.writeLine(fmt.Sprintf("  Natives Dir    : %s", info.NativesDir))
	g.writeLine(fmt.Sprintf("  Asset Index    : %s", info.AssetIndexID))
	g.writeLine(fmt.Sprintf("  Virtual Assets : %s", orStr(info.AssetIndexVirtual, "unset")))
	g.writeLine("")

	g.writeLine(dash)
	g.writeLine("  JVM CONFIGURATION")
	g.writeLine(dash)
	g.writeLine(fmt.Sprintf("  Java Exec  : %s", info.JavaExec))
	g.writeLine(fmt.Sprintf("  Min Memory : %d MB", info.MinRAM))
	g.writeLine(fmt.Sprintf("  Max Memory : %d MB", info.MaxRAM))
	if info.GCPreset != "" {
		g.writeLine(fmt.Sprintf("  GC Preset  : %s", info.GCPreset))
	}
	if info.GPUPreference != "" {
		g.writeLine(fmt.Sprintf("  GPU Pref   : %s", info.GPUPreference))
	}
	g.writeLine(fmt.Sprintf("  HW Accel   : %v", boolStr(!info.HWAccelDisabled)))
	g.writeLine("")

	g.writeLine(dash)
	g.writeLine("  CLASSPATH LIBRARIES")
	g.writeLine(dash)
	g.writeLine(fmt.Sprintf("  Total entries: %d", len(info.ClasspathEntries)))
	for _, e := range info.ClasspathEntries {
		mark := "OK"
		if !e.Exists {
			mark = "MISSING"
		}
		g.writeLine(fmt.Sprintf("    [%s] %s", mark, e.Path))
	}
	g.writeLine("")

	g.writeLine(dash)
	g.writeLine("  NATIVE LIBRARIES")
	g.writeLine(dash)
	if len(info.Natives) > 0 {
		for _, n := range info.Natives {
			g.writeLine(fmt.Sprintf("    %s", n.Path))
		}
	} else {
		g.writeLine("    (none)")
	}
	g.writeLine("")

	g.writeLine(dash)
	g.writeLine(fmt.Sprintf("  FULL LAUNCH COMMAND (%d args)", len(info.JVMArgs)+len(info.GameArgs)+2))
	g.writeLine(dash)
	allArgs := append([]string{info.JavaExec}, info.JVMArgs...)
	allArgs = append(allArgs, info.MainClass)
	allArgs = append(allArgs, info.GameArgs...)
	prevSensitive := false
	for i, a := range allArgs {
		if prevSensitive {
			g.writeLine(fmt.Sprintf("  [%3d] [REDACTED]", i))
			prevSensitive = false
			continue
		}
		if isSensitiveFlag(a) {
			prevSensitive = true
		}
		g.writeLine(fmt.Sprintf("  [%3d] %s", i, redactSensitive(a)))
	}
	g.writeLine("")

	g.writeLine(border)
	g.writeLine("  GAME OUTPUT FOLLOWS")
	g.writeLine(border)
	g.writeLine("")
	g.flush()
}

func (g *GameLogManager) WriteGameExit(exitCode int) {
	g.mu.Lock()
	defer g.mu.Unlock()

	if g.closed || g.file == nil {
		return
	}

	g.writeLine("")
	border := strings.Repeat("=", 50)
	g.writeLine(border)
	if exitCode == 0 {
		g.writeLine("  GAME EXIT: clean (0)")
	} else {
		g.writeLine(fmt.Sprintf("  GAME CRASH: exit code %d", exitCode))
	}
	g.writeLine("  " + time.Now().Format("2006-01-02 15:04:05"))
	g.writeLine(border)
	g.flush()
}

func (g *GameLogManager) Log(stream, line string) {
	g.mu.Lock()
	if g.closed || g.file == nil {
		g.mu.Unlock()
		return
	}

	ts := time.Now().Format("15:04:05.000")
	entry := fmt.Sprintf("[%s] [%s] %s", ts, strings.ToUpper(stream), line)

	fmt.Fprintln(g.file, entry)

	select {
	case g.buffer <- entry:
	default:
		select {
		case <-g.buffer:
			g.dropped++
		default:
		}
		select {
		case g.buffer <- entry:
		default:
			g.dropped++
		}
	}

	broadcastFn := g.broadcastFn
	g.mu.Unlock()

	if broadcastFn != nil {
		broadcastFn(stream, line)
	}
}

func (g *GameLogManager) GetMemoryBuffer() []string {
	g.mu.Lock()
	defer g.mu.Unlock()

	var result []string
	for {
		select {
		case line := <-g.buffer:
			result = append(result, line)
		default:
			for _, line := range result {
				select {
				case g.buffer <- line:
				default:
				}
			}
			return result
		}
	}
}

func (g *GameLogManager) GetDroppedCount() int {
	g.mu.Lock()
	defer g.mu.Unlock()
	return g.dropped
}

func (g *GameLogManager) GetLogPath() string {
	// En Android el archivo real abierto se recuerda en path (nombre fijo sin
	// fecha); en escritorio se reconstruye a partir de la fecha actual.
	if g.androidLayout && g.path != "" {
		return g.path
	}
	name := g.launcherName
	if name == "" {
		name = "StepLauncher"
	}
	return filepath.Join(g.logDir,
		fmt.Sprintf("%s-%s-%s.log", name, g.version, g.date))
}

func (g *GameLogManager) Close() {
	g.mu.Lock()
	defer g.mu.Unlock()

	if g.closed {
		return
	}
	g.closed = true

	if g.file != nil {
		g.writeLine("")
		g.writeLine(strings.Repeat("-", 70))
		if g.dropped > 0 {
			g.writeLine(fmt.Sprintf("  WARNING: %d log line(s) dropped (limit=%d)", g.dropped, g.limit))
		}
		g.writeLine(fmt.Sprintf("  Log closed: %s", time.Now().Format("2006-01-02 15:04:05")))
		g.writeLine(strings.Repeat("-", 70))
		g.flush()
		g.file.Close()
		g.file = nil
	}
}

func (g *GameLogManager) writeLine(line string) {
	if g.file != nil {
		fmt.Fprintln(g.file, line)
	}
}

func (g *GameLogManager) flush() {
	if g.file != nil {
		g.file.Sync()
	}
}

var sensitivePatterns = []*regexp.Regexp{
	regexp.MustCompile(`(--?accessToken[= ]+)[^ ]+`),
	regexp.MustCompile(`(--?session[= ]+)[^ ]+`),
	regexp.MustCompile(`(--?user(?:name|properties)?[= ]+)[^ ]+`),
	regexp.MustCompile(`(--?password[= ]+)[^ ]+`),
	regexp.MustCompile(`(--?token[= ]+)[^ ]+`),
	regexp.MustCompile(`(Authorization:?\s*)\S+`),
	// Parámetros de agentes personalizados (-javaagent:ruta=clave=valor):
	// las claves típicas de secretos se redactan aunque vengan sin guiones.
	regexp.MustCompile(`(?i)(password=)[^\s]+`),
	regexp.MustCompile(`(?i)(passwd=)[^\s]+`),
	regexp.MustCompile(`(?i)(token=)[^\s]+`),
	regexp.MustCompile(`(?i)(secret=)[^\s]+`),
}

var sensitiveFlags = []string{
	"--accessToken", "-accessToken",
	"--session", "-session",
	"--password", "-password",
	"--token", "-token",
}

func isSensitiveFlag(arg string) bool {
	for _, f := range sensitiveFlags {
		if arg == f {
			return true
		}
	}
	return false
}

func redactSensitive(line string) string {
	if line == "" {
		return ""
	}
	result := line
	for _, p := range sensitivePatterns {
		result = p.ReplaceAllString(result, "${1}[REDACTED]")
	}
	return result
}

// ReadGameOutput extrae la salida del juego (stdout/stderr) del log del juego:
// toma el contenido posterior al marcador "GAME OUTPUT FOLLOWS", descarta las
// líneas propias del launcher ([LAUNCHER]) y recorta el bloque final de cierre
// del log. Es el texto que se muestra en el modal de crash como "Output".
func ReadGameOutput(logPath string) string {
	const maxBytes = 96 * 1024
	const maxLines = 3000

	data, err := os.ReadFile(logPath)
	if err != nil {
		return ""
	}
	text := string(data)

	idx := strings.LastIndex(text, "GAME OUTPUT FOLLOWS")
	if idx < 0 {
		return ""
	}
	text = text[idx:]

	lines := strings.Split(text, "\n")
	var out []string
	for _, line := range lines {
		trimmed := strings.TrimSpace(line)
		if isLauncherLogLine(trimmed) {
			continue
		}
		out = append(out, line)
	}

	out = trimTrailingLogFooter(out)

	joined := strings.Join(out, "\n")
	joined = strings.TrimSpace(joined)
	if joined == "" {
		return ""
	}

	if len(joined) > maxBytes {
		joined = joined[len(joined)-maxBytes:]
	}
	parts := strings.Split(joined, "\n")
	if len(parts) > maxLines {
		parts = parts[len(parts)-maxLines:]
		joined = strings.Join(parts, "\n")
	}
	return joined
}

// isLauncherLogLine indica si la línea pertenece al launcher ([LAUNCHER]).
func isLauncherLogLine(line string) bool {
	return strings.HasPrefix(line, "[") && strings.Contains(line, "] [LAUNCHER]")
}

// trimTrailingLogFooter recorta el bloque final del log (bordes, "GAME CRASH",
// "GAME EXIT", "Log closed" y advertencias de líneas descartadas).
func trimTrailingLogFooter(lines []string) []string {
	end := len(lines)
	for end > 0 {
		line := strings.TrimSpace(lines[end-1])
		if line == "" || isBorderLine(line) ||
			strings.HasPrefix(line, "GAME CRASH:") || strings.HasPrefix(line, "GAME EXIT:") ||
			strings.HasPrefix(line, "WARNING:") || strings.HasPrefix(line, "Log closed:") ||
			strings.HasPrefix(line, "StepLauncher Game Log") {
			end--
			continue
		}
		break
	}
	return lines[:end]
}

func isBorderLine(line string) bool {
	if len(line) < 20 {
		return false
	}
	for _, c := range line {
		if c != '=' && c != '-' {
			return false
		}
	}
	return true
}

func HasCleanShutdownMarker(logPath string) bool {
	f, err := os.Open(logPath)
	if err != nil {
		return false
	}
	defer f.Close()

	const maxScan = 128 * 1024
	info, err := f.Stat()
	if err != nil {
		return false
	}
	size := info.Size()
	offset := int64(0)
	if size > maxScan {
		offset = size - maxScan
	}
	buf := make([]byte, size-offset)
	if _, err := f.ReadAt(buf, offset); err != nil {
		return false
	}
	return strings.Contains(string(buf), "Stopping!")
}

func orStr(s, def string) string {
	if s == "" {
		return def
	}
	return s
}

func boolStr(b bool) string {
	if b {
		return "enabled"
	}
	return "disabled"
}
