package accounts

import (
	"strings"
	"testing"
)

// El UUID offline debe ser idéntico al de vanilla
// (`UUID.nameUUIDFromBytes("OfflinePlayer:"+nombre)`) y al trigger
// `offline_mc_uuid` de `api/`: MD5 con versión 3 y variante RFC 4122.
// Sin esos bits el UUID no existe en `profiles.mc_uuid` y el Worker
// responde 204 (juego en Steve). Ver StepLauncher-Bug-2 de la 2.5.1.
func TestOfflineUUIDMatchesVanilla(t *testing.T) {
	got := OfflineUUID("Stepnicka012")
	want := "35fb7422-17e6-3369-afd7-7be4f7fb9ec1"
	if got != want {
		t.Fatalf("OfflineUUID = %s, se esperaba %s", got, want)
	}
	// Bits de versión (3) y variante (RFC 4122) en su sitio.
	raw := strings.ReplaceAll(got, "-", "")
	if raw[12] != '3' {
		t.Fatalf("sin bit de versión 3: %s", got)
	}
	if raw[16] != '8' && raw[16] != '9' && raw[16] != 'a' && raw[16] != 'b' {
		t.Fatalf("sin bits de variante RFC 4122: %s", got)
	}
}
