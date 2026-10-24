package deobfuscate

import (
	"archive/zip"
	"fmt"
	"os"
	"strings"
)

// officialClassThreshold es el número de clases bajo net/minecraft/ a partir
// del cual el jar se considera "limpio" (nombres ya legibles).
const officialClassThreshold = 500

// DetectObfuscation inspecciona el jar y dice si viene ofuscado.
// La heurística es por contenido, no por número de versión:
//
//   - 500+ clases bajo net/minecraft/ -> LIMPIO (26.1+ sin ofuscar, o jar ya
//     remapeado). Un marcador suelto no basta: la 1.0 trae
//     net/minecraft/client/Minecraft sin ofuscar pero el resto (a, b, c...)
//     sí lo está.
//   - en otro caso, si hay clases en el paquete raíz -> OFUSCADO.
//
// Devuelve (ofuscado, nº de clases legibles, error).
func DetectObfuscation(jarPath string) (obfuscated bool, official int, err error) {
	zr, err := zip.OpenReader(jarPath)
	if err != nil {
		return true, 0, err
	}
	defer zr.Close()

	rootClasses := 0
	for _, f := range zr.File {
		if !strings.HasSuffix(f.Name, ".class") {
			continue
		}
		if strings.HasPrefix(f.Name, "net/minecraft/") {
			official++
		} else if !strings.Contains(f.Name, "/") {
			// "ave.class" en la raíz = ofuscado.
			rootClasses++
		}
	}
	if official >= officialClassThreshold {
		return false, official, nil
	}
	if rootClasses > 0 {
		return true, official, nil
	}
	return false, official, nil
}

// CountOfficial cuenta las clases bajo net/minecraft/ del jar (las que llevan
// nombres legibles).
func CountOfficial(jarPath string) (int, error) {
	zr, err := zip.OpenReader(jarPath)
	if err != nil {
		return 0, err
	}
	defer zr.Close()
	n := 0
	for _, f := range zr.File {
		if strings.HasPrefix(f.Name, "net/minecraft/") && strings.HasSuffix(f.Name, ".class") {
			n++
		}
	}
	return n, nil
}

// HasClass indica si el jar contiene la clase dada con su ruta interna
// ("net/minecraft/client/Minecraft" -> "net/minecraft/client/Minecraft.class").
func HasClass(jarPath, className string) (bool, error) {
	zr, err := zip.OpenReader(jarPath)
	if err != nil {
		return false, err
	}
	defer zr.Close()
	wanted := strings.TrimSuffix(className, ".class") + ".class"
	for _, f := range zr.File {
		if f.Name == wanted {
			return true, nil
		}
	}
	return false, nil
}

// CheckZip comprueba que el fichero sea un zip/jar válido (firma "PK"): una
// descarga fallida deja HTML y el motor de remapeo fallaría con un error
// incomprensible.
func CheckZip(path string) error {
	f, err := os.Open(path)
	if err != nil {
		return err
	}
	defer f.Close()
	magic := make([]byte, 2)
	if _, err := f.Read(magic); err != nil {
		return fmt.Errorf("no se pudo leer %s: %w", path, err)
	}
	if magic[0] != 'P' || magic[1] != 'K' {
		return fmt.Errorf("%s no es un zip/jar válido (firma %x), posible página de error", path, magic)
	}
	return nil
}
