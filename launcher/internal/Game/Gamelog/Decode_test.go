package gamelog

import (
	"strings"
	"testing"
)

// TestDecodeLogBytes comprueba que la salida del proceso (que llega en
// cp1252) se traduce bien y no sale el caracter de reemplazo.
func TestDecodeLogBytes(t *testing.T) {
	// "Menú Realms: auto ? activado." escrito en cp1252 (0xFA = ú).
	raw := []byte{'M', 'e', 'n', 0xFA, ' ', 'R', 'e', 'a', 'l', 'm', 's'}
	got := DecodeLogBytes(raw)
	if !strings.Contains(got, "Menú") {
		t.Fatalf("no se tradujo la salida del proceso: %q", got)
	}
	if strings.ContainsRune(got, 0xFFFD) {
		t.Fatalf("salio el caracter de reemplazo: %q", got)
	}

	// Un registro entero en UTF-8 se deja tal cual.
	utf8Text := []byte("Configuración guardada: cache")
	if got := DecodeLogBytes(utf8Text); got != string(utf8Text) {
		t.Fatalf("un registro en UTF-8 se toco: %q", got)
	}

	// Un texto vacio no da error.
	if got := DecodeLogBytes(nil); got != "" {
		t.Fatalf("un registro vacio devolvio %q", got)
	}
}
