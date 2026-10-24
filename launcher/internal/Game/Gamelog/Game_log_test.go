package gamelog

import (
	"strings"
	"testing"
)

// Los parámetros de un javaagent personalizado pueden traer secretos
// (password=, token=…): no deben quedar en los logs del launcher.
func TestRedactSensitiveAgentParams(t *testing.T) {
	line := "-javaagent:C:/agentes/mi.jar=password=secreto token=abc123 usuario=yo"
	redacted := redactSensitive(line)
	if strings.Contains(redacted, "secreto") || strings.Contains(redacted, "abc123") {
		t.Fatalf("secretos sin redactar: %q", redacted)
	}
	if !strings.Contains(redacted, "usuario=yo") {
		t.Fatalf("redacción excesiva: %q", redacted)
	}
	if !strings.Contains(redacted, "-javaagent:C:/agentes/mi.jar=") {
		t.Fatalf("la ruta del agente debe seguir visible: %q", redacted)
	}
}
