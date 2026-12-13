// Paquete provider: los proveedores de Java del launcher. Cada proveedor
// vive en su propio archivo y aporta sus datos (qué ofrece, qué devuelve y
// cómo se descarga), igual que los proveedores de modloaders. El motor los
// registra en el Registry de internal/Game/Java y el gestor solo los usa.
package provider

import (
	"fmt"
	"net/url"
	"strings"

	"StepLauncher/internal/Game/Java"
)

// validateURL comprueba que la URL sea https y venga de un host permitido
// del proveedor. Sin esta lista, una petición manipulada podría descargar
// desde cualquier servidor (o desde localhost).
func validateURL(raw string, allowedHosts []string) error {
	raw = strings.TrimSpace(raw)
	if raw == "" {
		return fmt.Errorf("URL de descarga vacía")
	}
	parsed, err := url.Parse(raw)
	if err != nil {
		return fmt.Errorf("URL de descarga inválida: %w", err)
	}
	if parsed.Scheme != "https" {
		return fmt.Errorf("la descarga debe usar https")
	}
	host := strings.ToLower(parsed.Hostname())
	for _, allowed := range allowedHosts {
		if host == allowed {
			return nil
		}
	}
	return fmt.Errorf("host de descarga no permitido: %s", host)
}

// validateArchiveRelease comprueba los campos de una compilación que se baja
// como archivo (zip o tar.gz) con su checksum.
func validateArchiveRelease(release java.Release, allowedHosts []string) error {
	if err := validateURL(release.DownloadURL, allowedHosts); err != nil {
		return err
	}
	if strings.TrimSpace(release.SHA256) == "" && strings.TrimSpace(release.SHA1) == "" {
		return fmt.Errorf("la compilación no trae checksum de verificación")
	}
	archive := strings.ToLower(strings.TrimSpace(release.ArchiveType))
	if archive != "zip" && archive != "tar.gz" {
		return fmt.Errorf("formato de archivo no soportado: %s", release.ArchiveType)
	}
	return nil
}
