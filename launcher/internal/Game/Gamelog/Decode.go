package gamelog

import (
	"strings"
	"unicode/utf8"
)

// cp1252High son los 32 caracteres de la página de códigos 1252 que difieren
// de Latin-1 (los que no están definidos se sustituyen por el de reemplazo).
var cp1252High = [32]rune{
	0x20AC, 0xFFFD, 0x201A, 0x0192, 0x201E, 0x2026, 0x2020, 0x2021,
	0x02C6, 0x2030, 0x0160, 0x2039, 0x0152, 0xFFFD, 0x017D, 0xFFFD,
	0xFFFD, 0x2018, 0x2019, 0x201C, 0x201D, 0x2022, 0x2013, 0x2014,
	0x02DC, 0x2122, 0x0161, 0x203A, 0x0153, 0xFFFD, 0x017E, 0x0178,
}

// DecodeLogBytes convierte los bytes de un registro en texto.
//
// El launcher escribe sus líneas en UTF-8, pero la salida del proceso del
// juego (la JVM) llega en la página de códigos del sistema: en Windows es
// cp1252, así que un "ú" viene como un solo byte 0xFA. Si el registro se
// leyera como UTF-8 esos bytes saldrían como "??" (el carácter de
// reemplazo). Aquí los bytes sueltos que no forman UTF-8 se interpretan como
// cp1252 y el texto sale bien.
func DecodeLogBytes(data []byte) string {
	if len(data) == 0 {
		return ""
	}
	if utf8.Valid(data) {
		return string(data)
	}
	var b strings.Builder
	b.Grow(len(data))
	for i := 0; i < len(data); {
		r, size := utf8.DecodeRune(data[i:])
		if r == utf8.RuneError && size == 1 {
			b.WriteRune(cp1252Rune(data[i]))
			i++
			continue
		}
		b.Write(data[i : i+size])
		i += size
	}
	return b.String()
}

// cp1252Rune traduce un byte de cp1252 a su carácter (en 0xA0-0xFF cp1252
// coincide con Latin-1).
func cp1252Rune(b byte) rune {
	if b >= 0x80 && b <= 0x9F {
		return cp1252High[b-0x80]
	}
	return rune(b)
}
