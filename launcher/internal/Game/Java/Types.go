// Paquete java: descarga y gestión de Javas para Minecraft desde varios
// proveedores con API de descarga abierta (Mojang, Adoptium y Azul Zulu).
// Los runtimes descargados se guardan como una instalación más del launcher
// y se pueden elegir para lanzar el juego (Ajustes > Juego > Java).
//
// Cada proveedor vive en su propio archivo dentro de internal/Game/Java/
// Provider/ (como los modloaders) y se registra en el Registry: añadir uno
// nuevo es escribir su archivo y registrarlo, sin tocar el gestor.
package java

// ProviderInfo describe un proveedor de Java disponible para descargar.
type ProviderInfo struct {
	ID          string `json:"id"`
	Label       string `json:"label"`
	Description string `json:"description"`
	Homepage    string `json:"homepage"`
	// Logo es la clave del logo del proveedor (vacío si no tiene): la UI la
	// busca en sus recursos y, si no encuentra, dibuja las iniciales.
	Logo          string `json:"logo"`
	SupportsMajor bool   `json:"supportsMajor"`
	// Majors son las versiones mayores que ofrece el selector (8, 11, 17…).
	Majors []int `json:"majors"`
}

// Release es una compilación concreta de Java lista para descargar.
type Release struct {
	// ID identifica la compilación dentro de su proveedor.
	ID            string `json:"id"`
	Provider      string `json:"provider"`
	ProviderLabel string `json:"providerLabel"`
	Version       string `json:"version"`
	Major         int    `json:"major"`
	OS            string `json:"os"`
	Arch          string `json:"arch"`
	ImageType     string `json:"imageType"`
	ReleasedAt    string `json:"releasedAt"`
	SizeBytes     int64  `json:"sizeBytes"`
	DownloadURL   string `json:"downloadUrl"`
	SHA256        string `json:"sha256,omitempty"`
	SHA1          string `json:"sha1,omitempty"`
	FileName      string `json:"fileName"`
	ArchiveType   string `json:"archiveType"`
	Notes         string `json:"notes,omitempty"`

	// Campos exclusivos del runtime oficial de Mojang.
	Component    string `json:"component,omitempty"`
	ManifestURL  string `json:"manifestUrl,omitempty"`
	ManifestSHA1 string `json:"manifestSha1,omitempty"`
}

// Installation es un Java ya descargado y disponible para lanzar.
type Installation struct {
	ID            string `json:"id"`
	Provider      string `json:"provider"`
	ProviderLabel string `json:"providerLabel"`
	Version       string `json:"version"`
	Major         int    `json:"major"`
	OS            string `json:"os"`
	Arch          string `json:"arch"`
	ImageType     string `json:"imageType"`
	ReleasedAt    string `json:"releasedAt"`
	InstalledAt   string `json:"installedAt"`
	SizeBytes     int64  `json:"sizeBytes"`
	HomeDir       string `json:"homeDir"`
	JavaPath      string `json:"javaPath"`
	Source        string `json:"source"`
}

// installationMeta es lo que se guarda en launcher-java.json dentro de cada
// instalación. Las rutas son relativas a la carpeta de la instalación para
// que mover el WorkDir del launcher no las rompa.
type installationMeta struct {
	ID            string `json:"id"`
	Provider      string `json:"provider"`
	ProviderLabel string `json:"providerLabel"`
	Version       string `json:"version"`
	Major         int    `json:"major"`
	OS            string `json:"os"`
	Arch          string `json:"arch"`
	ImageType     string `json:"imageType"`
	ReleasedAt    string `json:"releasedAt"`
	InstalledAt   string `json:"installedAt"`
	SizeBytes     int64  `json:"sizeBytes"`
	HomeDir       string `json:"homeDir"`
	JavaPath      string `json:"javaPath"`
	Source        string `json:"source"`
}

// PlatformInfo indica la plataforma para la que se descargan los Javas.
type PlatformInfo struct {
	OS        string `json:"os"`
	OSLabel   string `json:"osLabel"`
	Arch      string `json:"arch"`
	ArchLabel string `json:"archLabel"`
}
