package game

import (
	"encoding/base64"
	"testing"
)

// El User-Agent del juego con injector sale del proveedor (`meta.serverName`),
// nunca quemado: cada servidor Yggdrasil se presenta con su nombre.
func TestUserAgentForInjectorFromServerName(t *testing.T) {
	meta := `{"meta":{"serverName":"Mi Servidor"},"skinDomains":[],"signaturePublickey":""}`
	got := userAgentForInjector(base64.StdEncoding.EncodeToString([]byte(meta)))
	if got != "Mi Servidor" {
		t.Fatalf("userAgent = %q, se esperaba %q", got, "Mi Servidor")
	}
}

func TestUserAgentForInjectorFallback(t *testing.T) {
	for _, raw := range []string{"", "!!!no-base64!!!", "e30=", "bnVsbA=="} {
		if got := userAgentForInjector(raw); got != "StepLauncher" {
			t.Fatalf("userAgent(%q) = %q, se esperaba fallback", raw, got)
		}
	}
	// Solo caracteres inseguros (CJK): también cae al fallback.
	meta := `{"meta":{"serverName":"\u670d\u52a1\u5668"},"skinDomains":[]}`
	if got := userAgentForInjector(base64.StdEncoding.EncodeToString([]byte(meta))); got != "StepLauncher" {
		t.Fatalf("userAgent CJK = %q, se esperaba fallback", got)
	}
}

func TestSanitizeUserAgent(t *testing.T) {
	if got := sanitizeUserAgent("  StepLauncher\tYggdrasil  "); got != "StepLauncher Yggdrasil" {
		t.Fatalf("espacios no colapsados: %q", got)
	}
	if got := sanitizeUserAgent("A\r\nB: evil"); got == "" || len(got) == 0 {
		t.Fatalf("vació un nombre válido: %q", got)
	}
	for _, r := range sanitizeUserAgent("A\r\nB: evil") {
		if r < 32 || r == 127 {
			t.Fatalf("carácter de control en el agente: %q", r)
		}
	}
}
