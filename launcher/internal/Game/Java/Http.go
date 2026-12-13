package java

import (
	"context"
	"crypto/sha1"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"hash"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"time"
)

// maxMetaSize limita los JSON de metadatos (manifiestos de Mojang incluidos).
const maxMetaSize = 50 * 1024 * 1024

// DownloadSpec describe una descarga individual.
type DownloadSpec struct {
	URL         string
	Dest        string
	SHA256      string
	SHA1        string
	ExpectedLen int64
}

// FetchJSON descarga y decodifica un JSON de metadatos.
func (b *BaseProvider) FetchJSON(ctx context.Context, rawURL string, out interface{}) error {
	reqCtx, cancel := context.WithTimeout(ctx, 45*time.Second)
	defer cancel()
	req, err := http.NewRequestWithContext(reqCtx, http.MethodGet, rawURL, nil)
	if err != nil {
		return err
	}
	req.Header.Set("User-Agent", "StepLauncher/JavaManager")
	resp, err := b.HTTPClient().Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return fmt.Errorf("HTTP %d en %s", resp.StatusCode, rawURL)
	}
	limited := io.LimitReader(resp.Body, maxMetaSize)
	if err := json.NewDecoder(limited).Decode(out); err != nil {
		return fmt.Errorf("JSON inválido de %s: %w", rawURL, err)
	}
	return nil
}

// Download baja un archivo a Dest, verifica su checksum mientras escribe y
// avisa del avance. Si algo falla deja el destino limpio (sin .part).
func (b *BaseProvider) Download(
	ctx context.Context,
	spec DownloadSpec,
	onBytes ProgressFunc,
) error {
	if err := os.MkdirAll(filepath.Dir(spec.Dest), 0755); err != nil {
		return err
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, spec.URL, nil)
	if err != nil {
		return err
	}
	req.Header.Set("User-Agent", "StepLauncher/JavaManager")
	resp, err := b.HTTPClient().Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return fmt.Errorf("HTTP %d al descargar %s", resp.StatusCode, spec.URL)
	}

	total := resp.ContentLength
	if total <= 0 {
		total = spec.ExpectedLen
	}

	tmp := spec.Dest + ".part"
	out, err := os.Create(tmp)
	if err != nil {
		return err
	}
	cleanup := func() {
		out.Close()
		os.Remove(tmp)
	}

	var sha256Hash hash.Hash
	var sha1Hash hash.Hash
	writers := []io.Writer{out}
	if strings.TrimSpace(spec.SHA256) != "" {
		sha256Hash = sha256.New()
		writers = append(writers, sha256Hash)
	}
	if strings.TrimSpace(spec.SHA1) != "" {
		sha1Hash = sha1.New()
		writers = append(writers, sha1Hash)
	}
	dst := io.MultiWriter(writers...)

	var written int64
	lastEmit := time.Now()
	buf := make([]byte, 256*1024)
	for {
		n, readErr := resp.Body.Read(buf)
		if n > 0 {
			if _, writeErr := dst.Write(buf[:n]); writeErr != nil {
				cleanup()
				return writeErr
			}
			written += int64(n)
			if onBytes != nil {
				since := time.Since(lastEmit)
				if since >= 200*time.Millisecond || (total > 0 && written >= total) {
					onBytes(written, total)
					lastEmit = time.Now()
				}
			}
		}
		if readErr != nil {
			if readErr == io.EOF {
				break
			}
			cleanup()
			return readErr
		}
	}
	if err := out.Close(); err != nil {
		os.Remove(tmp)
		return err
	}
	if total > 0 && written != total {
		os.Remove(tmp)
		return fmt.Errorf("descarga incompleta (%d de %d bytes)", written, total)
	}
	// Los bytes ya llegaron: el trabajo que sigue (checksum, extracción) se
	// anuncia como fase para que la UI no se quede con un 100 % engañoso.
	b.Phase("verifying", "Verificando la descarga…")
	if sha256Hash != nil {
		got := hex.EncodeToString(sha256Hash.Sum(nil))
		if !strings.EqualFold(got, strings.TrimSpace(spec.SHA256)) {
			os.Remove(tmp)
			return fmt.Errorf("checksum SHA-256 incorrecto")
		}
	}
	if sha1Hash != nil {
		got := hex.EncodeToString(sha1Hash.Sum(nil))
		if !strings.EqualFold(got, strings.TrimSpace(spec.SHA1)) {
			os.Remove(tmp)
			return fmt.Errorf("checksum SHA-1 incorrecto")
		}
	}
	if err := os.Rename(tmp, spec.Dest); err != nil {
		os.Remove(tmp)
		return err
	}
	if onBytes != nil {
		onBytes(written, total)
	}
	return nil
}
