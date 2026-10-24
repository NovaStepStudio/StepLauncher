package downloads

import (
	"io"
	"net/http"
	"time"
)

type Transport struct {
	inner  http.RoundTripper
	maxBps float64
	// minBps se conserva por compatibilidad de firma, pero NO estrangula:
	// un piso de velocidad aplicado como throttle cortaría a los enlaces
	// lentos en vez de ayudarlos. Solo maxBps limita de verdad.
	minBps float64
}

func NewTransport(inner http.RoundTripper, maxMbps, minMbps float64) *Transport {
	t := &Transport{
		inner:  inner,
		maxBps: maxMbps * 1024 * 1024 / 8,
		minBps: minMbps * 1024 * 1024 / 8,
	}
	if t.inner == nil {
		t.inner = DefaultTransport
	}
	return t
}

type slowReader struct {
	reader io.ReadCloser
	maxBps float64
	start  time.Time
	read   int64
}

func (s *slowReader) Close() error {
	return s.reader.Close()
}

func (s *slowReader) Read(p []byte) (int, error) {
	n, err := s.reader.Read(p)
	if n > 0 {
		s.read += int64(n)
		elapsed := time.Since(s.start).Seconds()
		if elapsed > 0 {
			bps := float64(s.read) / elapsed
			if s.maxBps > 0 && bps > s.maxBps {
				expected := time.Duration(float64(s.read)/s.maxBps*1000) * time.Millisecond
				wait := expected - time.Since(s.start)
				if wait > 0 {
					time.Sleep(wait)
				}
			}
		}
	}
	return n, err
}

func (t *Transport) RoundTrip(req *http.Request) (*http.Response, error) {
	resp, err := t.inner.RoundTrip(req)
	if err != nil {
		return resp, err
	}

	// Solo el tope máximo limita (ver minBps en el struct).
	if t.maxBps > 0 {
		if resp.Body != nil {
			resp.Body = &slowReader{
				reader: resp.Body,
				maxBps: t.maxBps,
				start:  time.Now(),
			}
		}
	}

	return resp, nil
}
