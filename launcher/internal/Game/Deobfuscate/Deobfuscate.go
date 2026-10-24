// Package deobfuscate genera una copia del jar del cliente de Minecraft con
// los nombres legibles (desofuscada) para poder usarla en el arranque.
//
// El jar original de Mojang NUNCA se borra ni se modifica: se genera un
// archivo nuevo "<versionId>-remapped.jar" al lado y el lanzamiento lo
// intercambia en el classpath por el original. La operación es idempotente:
// si el jar remapeado ya existe se reutiliza tal cual (solo se desofusca una
// vez por versión).
//
// Pipeline (portado de Minecraft-CodeDecompiler de NovaStepStudios, MIT):
//
//	26.1+           el jar ya viene sin ofuscar -> copia directa
//	1.14.4-1.21.11  mappings oficiales de Mojang -> tiny-remapper
//	1.0-1.13        mappings MCP (ModCoderPack)  -> SpecialSource
package deobfuscate

import (
	"context"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"strings"
)

// Motores de remapeo usados (se devuelven en Result.Engine).
const (
	// EngineCopy: el jar ya venía limpio y solo se copió.
	EngineCopy = "copia"
	// EngineTinyRemapper: remapeo con los mappings oficiales de Mojang.
	EngineTinyRemapper = "tiny-remapper"
	// EngineSpecialSource: remapeo con los mappings MCP (versiones legacy).
	EngineSpecialSource = "specialsource"
	// EngineCache: el jar remapeado ya existía de un arranque anterior.
	EngineCache = "cache"
)

// SuffixRemapped es el sufijo del jar desofuscado: "<versionId>-remapped.jar".
const SuffixRemapped = "-remapped"

// Options describe una desofuscación concreta.
type Options struct {
	// VersionID es el id de la versión ("1.8.9", "1.20.1"...).
	VersionID string
	// ClientJar es el jar original (ofuscado) de Mojang.
	ClientJar string
	// OutJar es el destino del jar desofuscado.
	OutJar string
	// ToolsDir guarda los motores Java y la caché de mappings.
	ToolsDir string
	// JavaPath es el ejecutable de Java con el que corren los motores.
	JavaPath string
	// MappingsURL son los mappings oficiales (client_mappings.txt). Vacío
	// en versiones antiguas: ahí se usa la vía MCP.
	MappingsURL string
	// MappingsSHA1 y MappingsSize verifican la descarga de los mappings.
	MappingsSHA1 string
	MappingsSize int64
	// Log escribe en el log del launcher.
	Log func(format string, args ...interface{})
	// Progress avisa al usuario del paso actual (sale en el botón Jugar).
	Progress func(message string)
}

// Result describe el jar desofuscado ya disponible.
type Result struct {
	// Path es la ruta del jar desofuscado.
	Path string
	// Created indica que el jar se generó en esta llamada (false = ya existía).
	Created bool
	// Engine es el motor usado (copia, tiny-remapper, specialsource, cache).
	Engine string
	// Classes es el número de clases con nombres legibles del jar.
	Classes int
}

// Ensure deja listo el jar desofuscado de la versión y devuelve su ruta.
// Si el jar remapeado ya existe se reutiliza (no se vuelve a desofuscar).
func Ensure(ctx context.Context, opt Options) (*Result, error) {
	logf := opt.Log
	if logf == nil {
		logf = func(string, ...interface{}) {}
	}
	progress := opt.Progress
	if progress == nil {
		progress = func(string) {}
	}
	if opt.OutJar == "" {
		return nil, fmt.Errorf("falta la ruta del jar desofuscado")
	}
	if opt.ToolsDir == "" {
		return nil, fmt.Errorf("falta la carpeta de herramientas")
	}
	if opt.JavaPath == "" {
		return nil, fmt.Errorf("falta el ejecutable de Java")
	}

	// 1. Ya desofuscado antes: se reutiliza (una sola vez por versión). Si el
	// fichero está corrupto (un corte anterior lo dejó a medias) se rehace.
	if info, err := os.Stat(opt.OutJar); err == nil && info.Size() > 0 {
		classes, cerr := CountOfficial(opt.OutJar)
		if cerr == nil && classes >= 100 {
			logf("Cliente desofuscado ya disponible: %s", opt.OutJar)
			return &Result{Path: opt.OutJar, Created: false, Engine: EngineCache, Classes: classes}, nil
		}
		logf("La copia desofuscada de %s está incompleta: se vuelve a generar", opt.VersionID)
		_ = os.Remove(opt.OutJar)
	}

	if _, err := os.Stat(opt.ClientJar); err != nil {
		return nil, fmt.Errorf("no existe el jar del cliente: %s", opt.ClientJar)
	}
	if err := os.MkdirAll(filepath.Dir(opt.OutJar), 0o755); err != nil {
		return nil, err
	}

	// 2. ¿El jar viene ya sin ofuscar (26.1+)?
	obfuscated, official, err := DetectObfuscation(opt.ClientJar)
	if err != nil {
		return nil, fmt.Errorf("no se pudo inspeccionar el cliente: %w", err)
	}
	if !obfuscated {
		progress("Copiando el cliente (Minecraft ya lo entrega sin ofuscar)…")
		if err := copyFile(opt.ClientJar, opt.OutJar); err != nil {
			return nil, err
		}
		logf("El cliente ya viene sin ofuscar: copia directa -> %s", opt.OutJar)
		return &Result{Path: opt.OutJar, Created: true, Engine: EngineCopy, Classes: official}, nil
	}
	logf("Cliente ofuscado detectado (%d clases legibles): desofuscando", official)

	// 3. Remapear. Se escribe en un temporal y al final se renombra: si el
	// proceso se corta a medias, no queda un jar remapeado corrupto.
	tmpJar := opt.OutJar + ".part"
	_ = os.Remove(tmpJar)

	var engine string
	if opt.MappingsURL != "" {
		engine = EngineTinyRemapper
		err = remapOfficial(ctx, opt, tmpJar, logf, progress)
	} else {
		engine = EngineSpecialSource
		err = remapLegacy(ctx, opt, tmpJar, logf, progress)
	}
	if err != nil {
		_ = os.Remove(tmpJar)
		return nil, err
	}

	// 4. Verificar el resultado antes de publicarlo.
	classes, err := CountOfficial(tmpJar)
	if err != nil {
		_ = os.Remove(tmpJar)
		return nil, fmt.Errorf("el jar remapeado no es válido: %w", err)
	}
	if classes < 100 {
		_ = os.Remove(tmpJar)
		return nil, fmt.Errorf("el jar remapeado tiene muy pocas clases legibles (%d)", classes)
	}
	if err := os.Rename(tmpJar, opt.OutJar); err != nil {
		_ = os.Remove(tmpJar)
		return nil, err
	}
	logf("Cliente desofuscado listo: %s (%d clases legibles, motor %s)", opt.OutJar, classes, engine)
	return &Result{Path: opt.OutJar, Created: true, Engine: engine, Classes: classes}, nil
}

// RemappedJarName devuelve el nombre del jar desofuscado de una versión:
// "<versionId>-remapped.jar".
func RemappedJarName(versionID string) string {
	return versionID + SuffixRemapped + ".jar"
}

// remapOfficial desofusca con los mappings oficiales de Mojang (1.14.4+)
// usando tiny-remapper.
func remapOfficial(ctx context.Context, opt Options, outJar string, logf func(string, ...interface{}), progress func(string)) error {
	progress("Descargando los mappings oficiales de Mojang…")
	mappings, err := ensureOfficialMappings(ctx, opt, logf)
	if err != nil {
		return err
	}
	progress("Desofuscando el cliente (tiny-remapper)…")
	tiny, err := EnsureTinyRemapper(ctx, opt.ToolsDir, logf)
	if err != nil {
		return err
	}
	return RunTinyRemapper(ctx, tiny, opt.ClientJar, mappings, outJar, opt.JavaPath, remapThreads())
}

// remapLegacy desofusca las versiones antiguas (1.0-1.13) con los mappings
// MCP (ModCoderPack) usando SpecialSource.
func remapLegacy(ctx context.Context, opt Options, outJar string, logf func(string, ...interface{}), progress func(string)) error {
	progress("Descargando los mappings MCP…")
	srg, desc, err := EnsureMcpMappings(ctx, opt.ToolsDir, opt.VersionID, "stable", logf)
	if err != nil {
		return err
	}
	logf("Mappings MCP: %s", desc)
	// El srg debe corresponder a ESTE jar: un donante con deriva silenciosa
	// mapea clases a nombres equivocados, así que se aborta.
	rate, n, err := McpAppliesTo(opt.ClientJar, srg, 60)
	if err != nil {
		return fmt.Errorf("verificando el mapeo MCP: %w", err)
	}
	logf("Sondeo del mapeo MCP: %d%% de %d miembros existen en el cliente", int(rate*100+0.5), n)
	if rate < 0.7 {
		return fmt.Errorf("el mapeo MCP no corresponde a este cliente (solo %d%% coincide)", int(rate*100+0.5))
	}
	progress("Desofuscando el cliente (SpecialSource)…")
	ss, err := EnsureSpecialSource(ctx, opt.ToolsDir, logf)
	if err != nil {
		return err
	}
	return RunSpecialSource(ctx, ss, opt.ClientJar, outJar, srg, opt.JavaPath)
}

// ensureOfficialMappings descarga (y cachea) los mappings oficiales del
// cliente. El fichero es el ProGuard que publica Mojang en el version.json.
func ensureOfficialMappings(ctx context.Context, opt Options, logf func(string, ...interface{})) (string, error) {
	dir := filepath.Join(opt.ToolsDir, "mappings")
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return "", err
	}
	dest := filepath.Join(dir, sanitizeFileName(opt.VersionID)+"_client_mappings.txt")
	if st, err := os.Stat(dest); err == nil && st.Size() > 100*1024 {
		logf("Mappings oficiales en caché: %s", dest)
		return dest, nil
	}
	if err := fetchMojangArtifact(ctx, opt.MappingsURL, dest, opt.MappingsSHA1, opt.MappingsSize, logf); err != nil {
		return "", fmt.Errorf("no se pudieron descargar los mappings oficiales: %w", err)
	}
	return dest, nil
}

// copyFile copia un fichero de principio a fin (el jar del cliente puede pesar
// más de 100 MB: se va por bloques, no con ReadFile).
func copyFile(src, dest string) error {
	in, err := os.Open(src)
	if err != nil {
		return err
	}
	defer in.Close()
	if err := os.MkdirAll(filepath.Dir(dest), 0o755); err != nil {
		return err
	}
	out, err := os.Create(dest)
	if err != nil {
		return err
	}
	if _, err := io.Copy(out, in); err != nil {
		out.Close()
		return err
	}
	return out.Close()
}

// sanitizeFileName deja un id de versión apto para nombres de fichero.
func sanitizeFileName(v string) string {
	var b strings.Builder
	for _, r := range v {
		switch {
		case r >= 'a' && r <= 'z', r >= 'A' && r <= 'Z', r >= '0' && r <= '9':
			b.WriteRune(r)
		case r == '.' || r == '-' || r == '_':
			b.WriteRune(r)
		default:
			b.WriteRune('_')
		}
	}
	out := strings.Trim(b.String(), ".")
	if out == "" {
		return "minecraft"
	}
	return out
}
