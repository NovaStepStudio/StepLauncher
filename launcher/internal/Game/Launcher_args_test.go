package game

import (
	"reflect"
	"testing"
)

// Minecraft no lee -D después de la clase principal: el launcher debe mover
// esas propiedades a los argumentos de la JVM para que LWJGL y log4j las vean.
func TestSplitGameSystemProperties(t *testing.T) {
	args := []string{
		"--username", "Steve",
		"-Dorg.lwjgl.util.Debug=true",
		"--fullscreen",
		"-Dlog4j2.formatMsgNoLookups=true",
		"-DsinValor", // no es una propiedad válida: se deja como argumento
		"--server", "127.0.0.1",
	}
	props, rest := splitGameSystemProperties(args)

	wantProps := []string{
		"-Dorg.lwjgl.util.Debug=true",
		"-Dlog4j2.formatMsgNoLookups=true",
	}
	if !reflect.DeepEqual(props, wantProps) {
		t.Fatalf("propiedades = %v, se esperaba %v", props, wantProps)
	}

	wantRest := []string{
		"--username", "Steve",
		"--fullscreen",
		"-DsinValor",
		"--server", "127.0.0.1",
	}
	if !reflect.DeepEqual(rest, wantRest) {
		t.Fatalf("argumentos = %v, se esperaba %v", rest, wantRest)
	}
}

func TestSplitGameSystemPropertiesSinPropiedades(t *testing.T) {
	args := []string{"--username", "Alex", "--fullscreen"}
	props, rest := splitGameSystemProperties(args)
	if len(props) != 0 {
		t.Fatalf("no debería mover nada, se movió %v", props)
	}
	if !reflect.DeepEqual(rest, args) {
		t.Fatalf("argumentos alterados: %v", rest)
	}
}
