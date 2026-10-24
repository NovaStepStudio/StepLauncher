package downloads

import (
	"context"
	"crypto/tls"
	"errors"
	"fmt"
	"io"
	"math/rand"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"sync"
	"sync/atomic"
	"time"
)

const (
	// bufferSize es el bloque de lectura/escritura. 64 KB (antes 256 KB):
	// en enlaces lentos genera progreso más fluido y detecta stalls antes,
	// sin coste medible frente a la propia red.
	bufferSize       = 64 * 1024
	progressInterval = 300 * time.Millisecond
	retryBaseDelay   = 1000 * time.Millisecond
	// retryMaxDelay topa el backoff exponencial para no dormir minutos.
	retryMaxDelay = 30 * time.Second

	maxIdleConns = 100
	// maxIdleConnsPerHost acompaña al tope duro de 8 descargas concurrentes.
	maxIdleConnsPerHost = 8
	idleConnTimeout     = 90 * time.Second

	// Tiempos de establecimiento de conexión: fallar rápido al conectar y
	// ser paciente transfiriendo (sin deadline total: un archivo grande a
	// 0.1 MB/s tarda minutos y eso es normal).
	dialTimeout   = 30 * time.Second
	tlsTimeout    = 30 * time.Second
	headerTimeout = 60 * time.Second

	// minStallTimeout es el suelo del detector de bloqueo: por debajo de
	// 30 s los enlaces de 0.1~0.8 Mb/s generan falsos positivos.
	minStallTimeout = 30 * time.Second
	// maxStallTimeout topa el escalado por tamaño de archivo.
	maxStallTimeout = 180 * time.Second

	// chunkThreshold: a partir de este tamaño el archivo se baja por
	// tramos en paralelo (cada tramo reanuda por separado).
	chunkThreshold = 16 * 1024 * 1024
	// chunkSize es el tamaño objetivo de cada tramo.
	chunkSize = 8 * 1024 * 1024
	// maxChunks limita los tramos por archivo (no saturar el enlace).
	maxChunks = 4

	// partExt es la extensión del parcial reanudable (antes .tmp, que se
	// borraba en cada reintento perdiendo todo el progreso).
	partExt = ".part"
)

var (
	// DefaultTransport es la base de TODOS los clientes HTTP del game.
	// Reglas: por defecto en directo (Proxy nil: no hereda el proxy del
	// sistema ni de variables de entorno) y solo HTTP/1.1 (la negociación
	// HTTP/2 falla contra capas de inspección transparentes y produce el
	// "malformed HTTP status code"). El proxy explícito de Ajustes >
	// Descargas SÍ se aplica a las peticiones (ver BuildProxyFunc); el de
	// Ajustes > Red ya no existe como sección y sus flags -D siguen siendo
	// SOLO para la JVM del juego.
	DefaultTransport = &http.Transport{
		Proxy: nil,
		// Desactivar HTTP/2 de forma explícita: ForceAttemptHTTP2 solo no
		// basta en transportes estándar; el mapa TLSNextProto no-nil evita
		// que net/http negocie h2 por ALPN.
		ForceAttemptHTTP2:   false,
		TLSNextProto:        map[string]func(authority string, c *tls.Conn) http.RoundTripper{},
		MaxIdleConns:        maxIdleConns,
		MaxIdleConnsPerHost: maxIdleConnsPerHost,
		MaxConnsPerHost:     0,
		IdleConnTimeout:     idleConnTimeout,
		DisableCompression:  false,
		DialContext: (&net.Dialer{
			Timeout:   dialTimeout,
			KeepAlive: 30 * time.Second,
		}).DialContext,
		TLSHandshakeTimeout:   tlsTimeout,
		ResponseHeaderTimeout: headerTimeout,
		ExpectContinueTimeout: 5 * time.Second,
	}

	errStall = errors.New("download stalled: no data received within timeout")
)

// partPath devuelve la ruta del parcial reanudable de un destino.
func partPath(dest string) string {
	return dest + partExt
}

// DefaultHTTPClient devuelve el cliente base SIN deadline total: el timeout
// global de 90 s condenaba cualquier archivo grande en conexiones lentas
// (20 MB a 0.1 MB/s ≈ 200 s). La paciencia la pone el detector de stall
// por tramo, no un temporizador global.
func DefaultHTTPClient() *http.Client {
	return &http.Client{
		Transport: DefaultTransport.Clone(),
		Timeout:   0,
	}
}

// NewConfiguredHTTPClient construye el cliente HTTP del launcher: en directo
// por defecto y con el proxy explícito de Ajustes > Descargas cuando el
// usuario lo activa (http/https/socks5). El proxy NUNCA se hereda del sistema
// ni de variables de entorno: solo el configurado a mano. Solo se aplica aquí
// además el límite de velocidad.
func NewConfiguredHTTPClient(maxMbps float64, proxyEnabled bool, proxyHost string, proxyPort int, proxyUser, proxyPass string) (*http.Client, error) {
	transport := DefaultTransport.Clone()
	proxyFn, err := BuildProxyFunc(proxyEnabled, proxyHost, proxyPort, proxyUser, proxyPass)
	if err != nil {
		return nil, err
	}
	transport.Proxy = proxyFn
	var roundTripper http.RoundTripper = transport
	if maxMbps > 0 {
		roundTripper = NewTransport(transport, maxMbps, 0)
	}
	return &http.Client{Transport: roundTripper, Timeout: 0}, nil
}

// isProxyProtocolError detecta el error típico de confundir un proxy SOCKS con uno HTTP
// (o viceversa), que se manifiesta como "malformed HTTP status code" con bytes binarios.
func isProxyProtocolError(err error) bool {
	if err == nil {
		return false
	}
	msg := err.Error()
	return strings.Contains(msg, "malformed HTTP status code") ||
		strings.Contains(msg, "malformed HTTP response") ||
		strings.Contains(msg, "HTTP/1.x transport connection broken") ||
		strings.Contains(msg, `"\x00`) ||
		strings.Contains(msg, "proxyconnect tcp")
}

// IsProxyProtocolError es la versión exportada para que otros paquetes puedan detectar
// si un error de fetch se debe a una mala configuración del proxy.
func IsProxyProtocolError(err error) bool {
	return isProxyProtocolError(err)
}

// WrapProxyError decora un error de red con una pista accionable sobre el proxy.
// Si no se conoce el proxy en uso (host vacío), no se inventa un "proxy :0":
// se indica que la petición iba directa o tras un proxy del sistema.
func WrapProxyError(err error, host string, port int) error {
	if err == nil {
		return nil
	}
	if isProxyProtocolError(err) {
		host = strings.TrimSpace(host)
		if host == "" {
			return fmt.Errorf("%w — la petición falló con respuesta no-HTTP (la red puede estar interceptada por un proxy del sistema, VPN o antivirus). Revisa tu conexión y Ajustes > Red > Proxy: si usas Clash/V2Ray, el puerto HTTP suele ser 7890, no el SOCKS 7891", err)
		}
		return fmt.Errorf("%w — el proxy %s:%d parece no ser HTTP (¿es SOCKS? Prueba con socks5://%s:%d o usa el puerto HTTP de tu proxy, ej. Clash usa 7890 para HTTP y 7891 para SOCKS; o desactívalo en Ajustes > Red)", err, host, port, host, port)
	}
	return err
}

func DownloadFile(ctx context.Context, task DownloadTask, client *http.Client, maxRetries int, onProgress func(int64, int64), stallTimeoutMs int, maxStallRetries int) error {
	dir := filepath.Dir(task.Dest)
	if err := os.MkdirAll(dir, 0755); err != nil {
		return fmt.Errorf("mkdir %s: %w", dir, err)
	}

	// Archivos grandes por tramos paralelos (cada tramo reanuda por
	// separado): un corte a mitad de un jar de 20 MB no reinicia los 20 MB.
	if task.Size >= chunkThreshold {
		if err := downloadChunked(ctx, task, client, onProgress, stallTimeoutMs, maxRetries); err == nil {
			return nil
		} else if !isResumeFallback(err) {
			// Fallo real de los tramos: se reintenta abajo en modo simple.
			os.Remove(partPath(task.Dest))
		}
		// Si el servidor no soporta rangos se sigue en modo simple.
	}

	stallCount := 0
	part := partPath(task.Dest)

	for i := 0; i <= maxRetries; i++ {
		select {
		case <-ctx.Done():
			return ctx.Err()
		default:
		}

		// El parcial se CONSERVA entre intentos: tryDownload reanuda desde
		// los bytes ya escritos en vez de empezar de cero.
		resumed, err := tryDownload(ctx, task.URL, part, task.Dest, task.Size, client, onProgress, stallTimeoutMs)
		if err == nil {
			return nil
		}

		// Cancelación del usuario: no reintentar ni renombrar el error.
		if errors.Is(err, context.Canceled) || errors.Is(err, context.DeadlineExceeded) {
			select {
			case <-ctx.Done():
				return ctx.Err()
			default:
			}
		}

		// Errores fatales (404, destino imposible…): reintentar no sirve.
		if isFatalErr(err) {
			os.Remove(part)
			return err
		}

		if errors.Is(err, errStall) {
			stallCount++
			if stallCount >= maxStallRetries {
				return fmt.Errorf("download failed after %d stall retries: %w", stallCount, errStall)
			}
			if i < maxRetries {
				continue
			}
			return fmt.Errorf("download failed after %d retries (last: stall): %w", maxRetries, err)
		}

		_ = resumed
		if i < maxRetries {
			delay := retryBaseDelay * (1 << i)
			if delay > retryMaxDelay {
				delay = retryMaxDelay
			}
			jitter := time.Duration(rand.Int63n(int64(delay / 2)))
			select {
			case <-ctx.Done():
				return ctx.Err()
			case <-time.After(delay + jitter):
			}
		} else {
			return fmt.Errorf("download failed after %d retries: %w", maxRetries, err)
		}
	}
	return nil
}

// effectiveStallTimeout calcula la paciencia real ante un bloqueo: nunca por
// debajo de 30 s (suelo para enlaces de 0.1~0.8 Mb/s) y con margen extra
// según el tamaño (+10 s por cada 8 MB, tope 180 s). Un stallTimeout de 15 s
// mataba descargas lentas pero sanas.
func effectiveStallTimeout(stallTimeoutMs int, size int64) time.Duration {
	stallTimeout := time.Duration(stallTimeoutMs) * time.Millisecond
	if stallTimeout < minStallTimeout {
		stallTimeout = minStallTimeout
	}
	if size > 0 {
		extra := time.Duration(size/(8*1024*1024)) * 10 * time.Second
		stallTimeout += extra
		if stallTimeout > maxStallTimeout {
			stallTimeout = maxStallTimeout
		}
	}
	return stallTimeout
}

// fatalHTTPStatus indica si reintentar un código es inútil (el archivo no
// existe o el pedido es inválido). Los 429/5xx SÍ se reintentan.
func fatalHTTPStatus(code int) bool {
	switch code {
	case http.StatusBadRequest, http.StatusUnauthorized, http.StatusForbidden,
		http.StatusNotFound, http.StatusGone:
		return true
	}
	return false
}

// isFatalErr detecta errores donde reintentar no sirve (HTTP fatal o fallo
// local de disco). Todo lo demás (timeouts, resets, EOF prematuro, 5xx)
// se considera transitorio.
func isFatalErr(err error) bool {
	if err == nil {
		return false
	}
	msg := err.Error()
	if strings.Contains(msg, "HTTP 400") || strings.Contains(msg, "HTTP 401") ||
		strings.Contains(msg, "HTTP 403") || strings.Contains(msg, "HTTP 404") ||
		strings.Contains(msg, "HTTP 410") {
		return true
	}
	if strings.Contains(msg, "mkdir ") || strings.Contains(msg, "create temp") {
		return true
	}
	return false
}

// errNoRange marca que el servidor no soporta descargas por rangos: quien lo
// recibe debe seguir en modo de descarga simple.
var errNoRange = errors.New("server does not support range requests")

func isResumeFallback(err error) bool {
	return errors.Is(err, errNoRange)
}

// tryDownload descarga un archivo REANUDANDO el parcial previo: si existe
// <dest>.part con N bytes, pide `Range: bytes=N-` y añade al final. Devuelve
// los bytes totales escritos y nil al completar (renombrando a dest).
func tryDownload(ctx context.Context, url, partDest, finalDest string, expectedSize int64, client *http.Client, onProgress func(int64, int64), stallTimeoutMs int) (int64, error) {
	stallTimeout := effectiveStallTimeout(stallTimeoutMs, expectedSize)

	// Punto de partida: lo ya descargado en intentos anteriores.
	var offset int64
	if st, err := os.Stat(partDest); err == nil {
		offset = st.Size()
		if expectedSize > 0 && offset > expectedSize {
			// Parcial corrupto (más grande que lo esperado): reiniciar.
			os.Remove(partDest)
			offset = 0
		} else if expectedSize > 0 && offset == expectedSize {
			// Ya completo de un intento anterior: solo falta renombrar.
			if onProgress != nil {
				onProgress(offset, expectedSize)
			}
			if err := os.Rename(partDest, finalDest); err != nil {
				return offset, fmt.Errorf("rename: %w", err)
			}
			return offset, nil
		}
	}

	attemptCtx, cancel := context.WithCancel(ctx)
	defer cancel()

	req, err := http.NewRequestWithContext(attemptCtx, http.MethodGet, url, nil)
	if err != nil {
		return offset, fmt.Errorf("request: %w", err)
	}
	if offset > 0 {
		req.Header.Set("Range", fmt.Sprintf("bytes=%d-", offset))
	}

	resp, err := client.Do(req)
	if err != nil {
		return offset, fmt.Errorf("http get: %w", err)
	}
	defer resp.Body.Close()

	if offset > 0 && resp.StatusCode == http.StatusRequestedRangeNotSatisfiable {
		// El servidor rechaza el offset (archivo cambiado): reiniciar.
		os.Remove(partDest)
		return 0, fmt.Errorf("range rejected, restarting: HTTP 416")
	}
	if offset > 0 && resp.StatusCode != http.StatusPartialContent {
		if resp.StatusCode == http.StatusOK {
			// Sin soporte de rangos: se reinicia desde cero en este intento
			// (el parcial viejo se trunca al abrir).
			offset = 0
		} else if fatalHTTPStatus(resp.StatusCode) {
			return offset, fmt.Errorf("HTTP %d", resp.StatusCode)
		} else {
			return offset, fmt.Errorf("HTTP %d", resp.StatusCode)
		}
	} else if offset == 0 && resp.StatusCode != http.StatusOK {
		if fatalHTTPStatus(resp.StatusCode) {
			return offset, fmt.Errorf("HTTP %d", resp.StatusCode)
		}
		return offset, fmt.Errorf("HTTP %d", resp.StatusCode)
	}

	var out *os.File
	if offset > 0 {
		out, err = os.OpenFile(partDest, os.O_WRONLY|os.O_APPEND, 0644)
	} else {
		out, err = os.Create(partDest)
	}
	if err != nil {
		return offset, fmt.Errorf("create temp: %w", err)
	}

	var lastRead atomic.Int64
	lastRead.Store(time.Now().UnixNano())

	go func() {
		ticker := time.NewTicker(stallTimeout)
		defer ticker.Stop()
		for {
			select {
			case <-attemptCtx.Done():
				return
			case <-ticker.C:
				if time.Duration(time.Now().UnixNano()-lastRead.Load()) >= stallTimeout {
					cancel()
					return
				}
			}
		}
	}()

	var written = offset
	lastUpdate := time.Now()
	contentLen := resp.ContentLength
	// Total real para el progreso (lo que quede + lo ya reanudado).
	var total int64
	if contentLen > 0 {
		total = offset + contentLen
	} else if expectedSize > 0 {
		total = expectedSize
	}
	buf := make([]byte, bufferSize)

	for {
		select {
		case <-attemptCtx.Done():
			out.Close()
			// El parcial SE CONSERVA para reanudar: solo se distingue la
			// cancelación del usuario (propagar) del stall (reintentar).
			if ctx.Err() != nil {
				return written, ctx.Err()
			}
			return written, errStall
		default:
		}

		n, readErr := resp.Body.Read(buf)
		if n > 0 {
			lastRead.Store(time.Now().UnixNano())

			wn, werr := out.Write(buf[:n])
			if werr != nil {
				out.Close()
				return written, fmt.Errorf("write: %w", werr)
			}
			written += int64(wn)

			if onProgress != nil && total > 0 {
				now := time.Now()
				if now.Sub(lastUpdate) >= progressInterval {
					lastUpdate = now
					onProgress(written, total)
				}
			}
		}
		if readErr == io.EOF {
			break
		}
		if readErr != nil {
			out.Close()
			// Corte a mitad de cuerpo en enlace pobre: reanudable.
			if ctx.Err() != nil {
				return written, ctx.Err()
			}
			return written, fmt.Errorf("read: %w", readErr)
		}
	}

	out.Close()

	if onProgress != nil && total > 0 {
		onProgress(written, total)
	}

	if err := os.Rename(partDest, finalDest); err != nil {
		return written, fmt.Errorf("rename: %w", err)
	}

	return written, nil
}

// downloadChunked baja un archivo grande por tramos paralelos con reanudación
// independiente por tramo (<dest>.part.c0, .c1…). Si el servidor no soporta
// rangos devuelve errNoRange para seguir en modo simple.
func downloadChunked(ctx context.Context, task DownloadTask, client *http.Client, onProgress func(int64, int64), stallTimeoutMs int, maxRetries int) error {
	total := task.Size
	numChunks := int((total + chunkSize - 1) / chunkSize)
	if numChunks < 2 {
		numChunks = 2
	}
	if numChunks > maxChunks {
		numChunks = maxChunks
	}
	part := partPath(task.Dest)

	// Sonda de rangos con el primer tramo: si el servidor responde 200 en
	// vez de 206, no hay soporte y se delega al modo simple.
	if !serverSupportsRange(ctx, client, task.URL) {
		return errNoRange
	}

	var totalWritten atomic.Int64
	// Base ya descargada en tramos previos (para el progreso acumulado).
	for i := 0; i < numChunks; i++ {
		if st, err := os.Stat(chunkPartPath(part, i)); err == nil {
			totalWritten.Add(st.Size())
		}
	}
	var lastEmit atomic.Int64
	lastEmit.Store(time.Now().UnixNano())
	var emitMu sync.Mutex
	report := func() {
		if onProgress == nil || total <= 0 {
			return
		}
		emitMu.Lock()
		defer emitMu.Unlock()
		now := time.Now().UnixNano()
		if time.Duration(now-lastEmit.Load()) < progressInterval {
			return
		}
		lastEmit.Store(now)
		onProgress(totalWritten.Load(), total)
	}

	ctx, cancel := context.WithCancel(ctx)
	defer cancel()

	var wg sync.WaitGroup
	var firstErr atomic.Value
	storeErr := func(err error) {
		if err == nil {
			return
		}
		if firstErr.Load() == nil {
			firstErr.Store(err)
		}
		cancel()
	}

	span := total / int64(numChunks)
	for i := 0; i < numChunks; i++ {
		start := int64(i) * span
		end := total - 1
		if i < numChunks-1 {
			end = start + span - 1
		}
		wg.Add(1)
		go func(idx int, from, to int64) {
			defer wg.Done()
			err := downloadChunk(ctx, client, task.URL, chunkPartPath(part, idx), from, to, stallTimeoutMs, maxRetries, func(n int64) {
				totalWritten.Add(n)
				report()
			})
			storeErr(err)
		}(i, start, end)
	}
	wg.Wait()

	if err, ok := firstErr.Load().(error); ok && err != nil {
		return err
	}

	// Ensamblado en orden.
	out, err := os.Create(part)
	if err != nil {
		return fmt.Errorf("create temp: %w", err)
	}
	for i := 0; i < numChunks; i++ {
		if err := appendFile(out, chunkPartPath(part, i)); err != nil {
			out.Close()
			return err
		}
	}
	out.Close()
	for i := 0; i < numChunks; i++ {
		os.Remove(chunkPartPath(part, i))
	}

	if onProgress != nil && total > 0 {
		onProgress(total, total)
	}
	if err := os.Rename(part, task.Dest); err != nil {
		return fmt.Errorf("rename: %w", err)
	}
	return nil
}

// chunkPartPath es la ruta del tramo N de un parcial.
func chunkPartPath(part string, idx int) string {
	return part + ".c" + strconv.Itoa(idx)
}

// serverSupportsRange comprueba con un Range mínimo si el servidor acepta
// reanudación (206) o la ignora (200).
func serverSupportsRange(ctx context.Context, client *http.Client, url string) bool {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, url, nil)
	if err != nil {
		return false
	}
	req.Header.Set("Range", "bytes=0-0")
	resp, err := client.Do(req)
	if err != nil {
		return false
	}
	defer resp.Body.Close()
	io.Copy(io.Discard, io.LimitReader(resp.Body, 1))
	return resp.StatusCode == http.StatusPartialContent
}

// downloadChunk descarga el intervalo [from, to] reanudando su propio parcial.
func downloadChunk(ctx context.Context, client *http.Client, url, chunkDest string, from, to int64, stallTimeoutMs, maxRetries int, onBytes func(int64)) error {
	stallTimeout := effectiveStallTimeout(stallTimeoutMs, to-from+1)

	var offset int64
	if st, err := os.Stat(chunkDest); err == nil {
		offset = st.Size()
		if from+offset > to+1 {
			os.Remove(chunkDest)
			offset = 0
		} else if from+offset == to+1 {
			return nil
		}
	}

	for attempt := 0; attempt <= maxRetries; attempt++ {
		select {
		case <-ctx.Done():
			return ctx.Err()
		default:
		}

		if err := tryChunkRange(ctx, client, url, chunkDest, from+offset, to, stallTimeout, onBytes, &offset); err == nil {
			return nil
		} else {
			if ctx.Err() != nil {
				return ctx.Err()
			}
			if isFatalErr(err) {
				return err
			}
			if attempt < maxRetries {
				delay := retryBaseDelay * time.Duration(1<<attempt)
				if delay > retryMaxDelay {
					delay = retryMaxDelay
				}
				select {
				case <-ctx.Done():
					return ctx.Err()
				case <-time.After(delay + time.Duration(rand.Int63n(int64(delay/2)+1))):
				}
				continue
			}
			return err
		}
	}
	return nil
}

// tryChunkRange descarga el intervalo [from, to] añadiendo al parcial del
// tramo. Suma los bytes nuevos a *written y los notifica por onBytes.
func tryChunkRange(ctx context.Context, client *http.Client, url, chunkDest string, from, to int64, stallTimeout time.Duration, onBytes func(int64), written *int64) error {
	attemptCtx, cancel := context.WithCancel(ctx)
	defer cancel()

	req, err := http.NewRequestWithContext(attemptCtx, http.MethodGet, url, nil)
	if err != nil {
		return fmt.Errorf("request: %w", err)
	}
	req.Header.Set("Range", fmt.Sprintf("bytes=%d-%d", from, to))

	resp, err := client.Do(req)
	if err != nil {
		return fmt.Errorf("http get: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode == http.StatusRequestedRangeNotSatisfiable {
		return errNoRange
	}
	if resp.StatusCode != http.StatusPartialContent && resp.StatusCode != http.StatusOK {
		if fatalHTTPStatus(resp.StatusCode) {
			return fmt.Errorf("HTTP %d", resp.StatusCode)
		}
		return fmt.Errorf("HTTP %d", resp.StatusCode)
	}
	if resp.StatusCode == http.StatusOK {
		// El servidor ignoró el Range a mitad del tramo.
		return errNoRange
	}

	out, err := os.OpenFile(chunkDest, os.O_CREATE|os.O_WRONLY|os.O_APPEND, 0644)
	if err != nil {
		return fmt.Errorf("create temp: %w", err)
	}

	var lastRead atomic.Int64
	lastRead.Store(time.Now().UnixNano())
	go func() {
		ticker := time.NewTicker(stallTimeout)
		defer ticker.Stop()
		for {
			select {
			case <-attemptCtx.Done():
				return
			case <-ticker.C:
				if time.Duration(time.Now().UnixNano()-lastRead.Load()) >= stallTimeout {
					cancel()
					return
				}
			}
		}
	}()

	buf := make([]byte, bufferSize)
	for {
		select {
		case <-attemptCtx.Done():
			out.Close()
			if ctx.Err() != nil {
				return ctx.Err()
			}
			return errStall
		default:
		}
		n, readErr := resp.Body.Read(buf)
		if n > 0 {
			lastRead.Store(time.Now().UnixNano())
			if wn, werr := out.Write(buf[:n]); werr != nil {
				out.Close()
				return fmt.Errorf("write: %w", werr)
			} else {
				*written += int64(wn)
				if onBytes != nil {
					onBytes(int64(wn))
				}
			}
		}
		if readErr == io.EOF {
			break
		}
		if readErr != nil {
			out.Close()
			if ctx.Err() != nil {
				return ctx.Err()
			}
			return fmt.Errorf("read: %w", readErr)
		}
	}
	out.Close()
	return nil
}

// appendFile vuelca el tramo en el ensamblado final.
func appendFile(out *os.File, chunk string) error {
	in, err := os.Open(chunk)
	if err != nil {
		return fmt.Errorf("open chunk: %w", err)
	}
	defer in.Close()
	if _, err := io.Copy(out, in); err != nil {
		return fmt.Errorf("assemble: %w", err)
	}
	return nil
}
