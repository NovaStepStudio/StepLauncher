package deobfuscate

import (
	"archive/zip"
	"context"
	"crypto/sha1"
	"encoding/hex"
	"fmt"
	"io"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strconv"
	"strings"
	"sync"
	"time"

	downloads "StepLauncher/internal/Game/Downloads"
)

// Motores Java de remapeo (se autodescargan la primera vez).
const (
	// TinyRemapperFileName es el remapeador de FabricMC (lee el ProGuard
	// oficial de Mojang tal cual, sin conversión previa).
	TinyRemapperFileName = "tiny-remapper-0.15.0-fat.jar"
	// SpecialSourceFileName lee el .srg legacy nativo de la era MCP.
	SpecialSourceFileName = "SpecialSource-1.11.0-shaded.jar"
)

// tinyRemapperURLs son los espejos del remapeador de FabricMC.
var tinyRemapperURLs = []string{
	"https://maven.fabricmc.net/net/fabricmc/tiny-remapper/0.15.0/tiny-remapper-0.15.0-fat.jar",
	"https://maven.fabricmc.net/net/fabricmc/tiny-remapper/0.12.2/tiny-remapper-0.12.2-fat.jar",
}

// specialSourceURLs son los espejos de SpecialSource.
var specialSourceURLs = []string{
	"https://repo1.maven.org/maven2/net/md-5/SpecialSource/1.11.0/SpecialSource-1.11.0-shaded.jar",
	"https://repo.maven.apache.org/maven2/net/md-5/SpecialSource/1.11.0/SpecialSource-1.11.0-shaded.jar",
}

// userAgent identifica al launcher ante los repos de terceros.
const userAgent = "StepLauncher/1.0 (deobfuscate)"

// EnsureTinyRemapper devuelve la ruta del remapeador de FabricMC,
// descargándolo si no está (es un jar "fat": no trae dependencias).
func EnsureTinyRemapper(ctx context.Context, dir string, logf func(string, ...interface{})) (string, error) {
	dest := filepath.Join(dir, TinyRemapperFileName)
	if st, err := os.Stat(dest); err == nil && st.Size() > 500*1024 {
		return dest, nil
	}
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return "", err
	}
	if err := fetchFirst(ctx, tinyRemapperURLs, dest, "tiny-remapper", 500*1024, logf); err != nil {
		return "", fmt.Errorf("no se pudo descargar tiny-remapper: %w", err)
	}
	return dest, nil
}

// EnsureSpecialSource devuelve la ruta de SpecialSource, descargándolo si
// no está.
func EnsureSpecialSource(ctx context.Context, dir string, logf func(string, ...interface{})) (string, error) {
	dest := filepath.Join(dir, SpecialSourceFileName)
	if st, err := os.Stat(dest); err == nil && st.Size() > 500*1024 {
		return dest, nil
	}
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return "", err
	}
	if err := fetchFirst(ctx, specialSourceURLs, dest, "SpecialSource", 500*1024, logf); err != nil {
		return "", fmt.Errorf("no se pudo descargar SpecialSource: %w", err)
	}
	return dest, nil
}

// RunTinyRemapper remapea inJar (ofuscado) a outJar con los mappings
// oficiales de Mojang. En los mappings de mapping-io el lado izquierdo son
// los nombres oficiales y el derecho los ofuscados, así que la dirección es
// from=target to=source: entrada ofuscada -> salida legible.
//
// El CLI de tiny-remapper (0.12+) escribe SIEMPRE un directorio con las
// clases sueltas (no un jar), así que el directorio se empaqueta después en
// el jar final. El manifiesto que genera es limpio (sin la firma de Mojang),
// que es justo lo que hace falta: un jar con la firma original rechazaría
// sus propias clases.
func RunTinyRemapper(ctx context.Context, tinyJar, inJar, mappings, outJar, javaBin string, threads int) error {
	if javaBin == "" {
		javaBin = "java"
	}
	if threads <= 0 {
		threads = remapThreads()
	}
	for _, p := range []string{inJar, mappings} {
		if _, err := os.Stat(p); err != nil {
			return fmt.Errorf("falta %s", p)
		}
	}
	if err := os.MkdirAll(filepath.Dir(outJar), 0o755); err != nil {
		return err
	}
	outDir := outJar + ".dir"
	if err := os.RemoveAll(outDir); err != nil {
		return err
	}
	if err := os.MkdirAll(outDir, 0o755); err != nil {
		return err
	}
	defer os.RemoveAll(outDir)

	args := []string{
		"-cp", tinyJar, "net.fabricmc.tinyremapper.Main",
		inJar, outDir, mappings, "target", "source",
		"--fixPackageAccess", "--threads=" + strconv.Itoa(threads),
	}
	cmd := exec.CommandContext(ctx, javaForTools(javaBin), args...)
	cmd.Stdout = os.Stdout
	cmd.Stderr = os.Stderr
	if err := cmd.Run(); err != nil {
		return fmt.Errorf("tiny-remapper falló: %w", err)
	}
	if err := zipDirectory(outDir, outJar); err != nil {
		return fmt.Errorf("no se pudo empaquetar el cliente remapeado: %w", err)
	}
	return nil
}

// zipDirectory empaqueta un directorio en un jar (un jar es un zip con las
// rutas internas en "/"). El manifiesto se escribe primero: es lo que
// espera un jar ejecutable.
//
// Las lecturas van en PARALELO a propósito: el cliente de Minecraft son
// más de veinte mil ficheros pequeños y en Windows cada lectura la paga el
// antivirus (en serie el empaquetado se dispara a varios minutos). La
// escritura en el zip sí es secuencial: el zip no admite escritura
// concurrente.
func zipDirectory(src, dest string) error {
	var files []string
	err := filepath.Walk(src, func(path string, info os.FileInfo, err error) error {
		if err != nil {
			return err
		}
		if info.IsDir() {
			return nil
		}
		files = append(files, path)
		return nil
	})
	if err != nil {
		return err
	}
	if len(files) == 0 {
		return fmt.Errorf("el directorio %s está vacío", src)
	}

	out, err := os.Create(dest)
	if err != nil {
		return err
	}
	zw := zip.NewWriter(out)

	// El manifiesto primero: un jar ejecutable lo espera en la cabecera.
	for _, f := range files {
		if isManifestEntry(f) {
			if err := writeZipEntry(zw, src, f); err != nil {
				zw.Close()
				out.Close()
				return err
			}
		}
	}

	type item struct {
		name string
		data []byte
	}
	items := make(chan item, 64)
	paths := make(chan string, 64)
	readErr := make(chan error, 1)

	go func() {
		defer close(paths)
		for _, f := range files {
			if isManifestEntry(f) {
				continue
			}
			paths <- f
		}
	}()

	workers := runtime.NumCPU()
	if workers < 8 {
		workers = 8
	}
	if workers > 32 {
		workers = 32
	}
	var wg sync.WaitGroup
	for i := 0; i < workers; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			for p := range paths {
				data, err := os.ReadFile(p)
				if err != nil {
					select {
					case readErr <- err:
					default:
					}
					return
				}
				rel, err := filepath.Rel(src, p)
				if err != nil {
					select {
					case readErr <- err:
					default:
					}
					return
				}
				items <- item{name: filepath.ToSlash(rel), data: data}
			}
		}()
	}
	go func() {
		wg.Wait()
		close(items)
	}()

	for it := range items {
		w, err := zw.Create(it.name)
		if err != nil {
			zw.Close()
			out.Close()
			return err
		}
		if _, err := w.Write(it.data); err != nil {
			zw.Close()
			out.Close()
			return err
		}
	}
	select {
	case err := <-readErr:
		zw.Close()
		out.Close()
		return err
	default:
	}
	if err := zw.Close(); err != nil {
		out.Close()
		return err
	}
	return out.Close()
}

// writeZipEntry mete un fichero del directorio en el zip con su ruta
// relativa.
func writeZipEntry(zw *zip.Writer, src, path string) error {
	rel, err := filepath.Rel(src, path)
	if err != nil {
		return err
	}
	data, err := os.ReadFile(path)
	if err != nil {
		return err
	}
	w, err := zw.Create(filepath.ToSlash(rel))
	if err != nil {
		return err
	}
	_, err = w.Write(data)
	return err
}

// isManifestEntry indica si la ruta es el manifiesto del jar.
func isManifestEntry(path string) bool {
	return strings.EqualFold(filepath.ToSlash(path), "META-INF/MANIFEST.MF")
}

// RunSpecialSource remapea inJar (ofuscado legacy) a outJar con un .srg
// notch->mcp.
func RunSpecialSource(ctx context.Context, ssJar, inJar, outJar, srg, javaBin string) error {
	if javaBin == "" {
		javaBin = "java"
	}
	if _, err := os.Stat(inJar); err != nil {
		return fmt.Errorf("falta %s", inJar)
	}
	if _, err := os.Stat(srg); err != nil {
		return fmt.Errorf("falta %s", srg)
	}
	if err := os.MkdirAll(filepath.Dir(outJar), 0o755); err != nil {
		return err
	}
	args := []string{"-jar", ssJar, "-i", inJar, "-o", outJar, "-m", srg}
	cmd := exec.CommandContext(ctx, javaForTools(javaBin), args...)
	cmd.Stdout = os.Stdout
	cmd.Stderr = os.Stderr
	if err := cmd.Run(); err != nil {
		return fmt.Errorf("SpecialSource falló: %w", err)
	}
	return nil
}

// javaForTools devuelve el ejecutable de Java que se usa para los motores de
// remapeo. En Windows el launcher resuelve "javaw.exe" (sin consola): para
// estas herramientas interesa el "java.exe" hermano, que sí escribe en la
// salida capturada y deja ver el error si algo falla.
func javaForTools(javaBin string) string {
	if runtime.GOOS != "windows" {
		return javaBin
	}
	lower := strings.ToLower(javaBin)
	if !strings.HasSuffix(lower, "javaw.exe") {
		return javaBin
	}
	alt := filepath.Join(filepath.Dir(javaBin), "java.exe")
	if st, err := os.Stat(alt); err == nil && !st.IsDir() {
		return alt
	}
	return javaBin
}

// remapThreads da el número de hilos para tiny-remapper (con tope: demasiados
// hilos no aportan nada y ralentizan por E/S).
func remapThreads() int {
	n := runtime.NumCPU()
	if n < 1 {
		n = 1
	}
	if n > 8 {
		n = 8
	}
	return n
}

// fetchFirst prueba las URLs en orden hasta que una funciona.
func fetchFirst(ctx context.Context, urls []string, dest, label string, minSize int64, logf func(string, ...interface{})) error {
	var lastErr error
	for _, u := range urls {
		logf("Descargando %s desde %s", label, u)
		if err := fetchURL(ctx, u, dest, label, minSize, logf); err != nil {
			logf("Fallo descargando %s: %v", u, err)
			lastErr = err
			continue
		}
		return nil
	}
	return fmt.Errorf("sin espejo válido para %s: %v", label, lastErr)
}

// fetchURL descarga una URL a dest exigiendo un tamaño mínimo y la firma
// zip. No borra un dest válido existente.
func fetchURL(ctx context.Context, url, dest, label string, minSize int64, logf func(string, ...interface{})) error {
	if st, err := os.Stat(dest); err == nil && st.Size() >= minSize {
		return nil
	}
	if err := os.MkdirAll(filepath.Dir(dest), 0o755); err != nil {
		return err
	}
	reqCtx, cancel := context.WithTimeout(ctx, 10*time.Minute)
	defer cancel()
	req, err := http.NewRequestWithContext(reqCtx, http.MethodGet, url, nil)
	if err != nil {
		return err
	}
	req.Header.Set("User-Agent", userAgent)
	resp, err := downloads.DefaultHTTPClient().Do(req)
	if err != nil {
		return fmt.Errorf("GET %s: %w", url, err)
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return fmt.Errorf("GET %s: %s", url, resp.Status)
	}
	tmp := dest + ".part"
	f, err := os.Create(tmp)
	if err != nil {
		return err
	}
	n, err := io.Copy(f, resp.Body)
	f.Close()
	if err != nil {
		os.Remove(tmp)
		return err
	}
	if n < minSize {
		os.Remove(tmp)
		return fmt.Errorf("%s: solo %d bytes (mínimo %d), posible error", label, n, minSize)
	}
	if err := CheckZip(tmp); err != nil {
		os.Remove(tmp)
		return err
	}
	if err := os.Rename(tmp, dest); err != nil {
		os.Remove(tmp)
		return err
	}
	logf("%s descargado: %s (%d bytes)", label, dest, n)
	return nil
}

// fetchMojangArtifact descarga un artefacto de Mojang verificando su sha1 y
// su tamaño. Los mappings oficiales del cliente se publican en el
// version.json ("downloads.client_mappings").
func fetchMojangArtifact(ctx context.Context, url, dest, expectedSHA1 string, expectedSize int64, logf func(string, ...interface{})) error {
	if url == "" {
		return fmt.Errorf("sin URL de artefacto")
	}
	if st, err := os.Stat(dest); err == nil && st.Size() > 0 {
		if expectedSHA1 == "" {
			return nil
		}
		if ok, err := fileSHA1(dest); err == nil && ok == expectedSHA1 {
			return nil
		}
	}
	if err := os.MkdirAll(filepath.Dir(dest), 0o755); err != nil {
		return err
	}
	reqCtx, cancel := context.WithTimeout(ctx, 10*time.Minute)
	defer cancel()
	req, err := http.NewRequestWithContext(reqCtx, http.MethodGet, url, nil)
	if err != nil {
		return err
	}
	req.Header.Set("User-Agent", userAgent)
	resp, err := downloads.DefaultHTTPClient().Do(req)
	if err != nil {
		return fmt.Errorf("GET %s: %w", url, err)
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return fmt.Errorf("GET %s: %s", url, resp.Status)
	}
	tmp := dest + ".part"
	f, err := os.Create(tmp)
	if err != nil {
		return err
	}
	h := sha1.New()
	n, err := io.Copy(io.MultiWriter(f, h), resp.Body)
	f.Close()
	if err != nil {
		os.Remove(tmp)
		return err
	}
	if expectedSize > 0 && n != expectedSize {
		os.Remove(tmp)
		return fmt.Errorf("tamaño inesperado: %d (esperado %d)", n, expectedSize)
	}
	got := hex.EncodeToString(h.Sum(nil))
	if expectedSHA1 != "" && got != expectedSHA1 {
		os.Remove(tmp)
		return fmt.Errorf("sha1 incorrecto: %s (esperado %s)", got, expectedSHA1)
	}
	if err := os.Rename(tmp, dest); err != nil {
		os.Remove(tmp)
		return err
	}
	logf("Mappings oficiales descargados: %s (%d bytes)", dest, n)
	return nil
}

// fileSHA1 devuelve el sha1 hex de un fichero.
func fileSHA1(path string) (string, error) {
	f, err := os.Open(path)
	if err != nil {
		return "", err
	}
	defer f.Close()
	h := sha1.New()
	if _, err := io.Copy(h, f); err != nil {
		return "", err
	}
	return hex.EncodeToString(h.Sum(nil)), nil
}
