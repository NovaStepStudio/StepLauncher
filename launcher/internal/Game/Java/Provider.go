package java

import (
	"context"
	"net/http"
	"time"
)

// ProgressFunc avisa del avance de una descarga de Java (bytes bajados y
// total esperado, en cero si el servidor no dice el tamaño).
type ProgressFunc func(downloaded, total int64)

// PhaseFunc avisa de un cambio de fase dentro de una instalación (descargar,
// verificar, extraer, instalar). Es opcional: los proveedores que lo emiten
// explican a la UI qué hace el launcher cuando el porcentaje deja de avanzar.
type PhaseFunc func(phase, message string)

// PhaseReporter es la interfaz opcional que los proveedores pueden implementar
// para informar de fases sin cambiar la firma de Provider.Install.
type PhaseReporter interface {
	SetPhaseFunc(fn PhaseFunc)
}

// Provider es un origen de compilaciones de Java que el launcher puede
// consultar e instalar. Cada proveedor vive en su propio archivo dentro de
// internal/Game/Java/Provider/ (como los modloaders) y aporta sus datos:
// qué ofrece, qué devuelve y cómo se descarga. Añadir un proveedor nuevo es
// escribir su archivo y registrarlo, sin tocar el gestor.
type Provider interface {
	// ID es el identificador estable del proveedor (el que viaja a la UI).
	ID() string

	// Info describe el proveedor para la interfaz (logo incluido).
	Info() ProviderInfo

	// SetHTTPClient reemplaza el cliente HTTP del proveedor para que los
	// cambios de red (proxy, límite de velocidad) apliquen sin reiniciar.
	SetHTTPClient(client *http.Client)

	// ListReleases devuelve las compilaciones disponibles para la versión
	// mayor pedida (major <= 0 significa "todas las que ofrezca").
	ListReleases(ctx context.Context, major int) ([]Release, error)

	// Validate comprueba que la compilación sea coherente con el proveedor
	// (URL permitida, checksum y formato del archivo).
	Validate(release Release) error

	// Install descarga la compilación dentro de installDir y devuelve la
	// carpeta raíz del Java instalado (la que contiene bin/java).
	Install(ctx context.Context, release Release, installDir string, progress ProgressFunc) (InstallResult, error)
}

// InstallResult es lo que devuelve la instalación de una compilación.
type InstallResult struct {
	// HomeDir es la carpeta raíz del Java dentro de installDir.
	HomeDir string
	// Source es la URL de origen (la que se guarda en la metadata).
	Source string
}

// BaseProvider es la base común de los proveedores de Java: guarda el
// cliente HTTP y ofrece las descargas compartidas (metadatos JSON y archivos
// con checksum). Los proveedores la embeben y solo aportan su propia lógica.
type BaseProvider struct {
	client  *http.Client
	phaseFn PhaseFunc
}

// SetHTTPClient reemplaza el cliente HTTP del proveedor.
func (b *BaseProvider) SetHTTPClient(client *http.Client) {
	if client == nil {
		return
	}
	b.client = client
}

// HTTPClient devuelve el cliente HTTP en uso (crea uno propio si el
// proveedor se construyó sin cliente).
func (b *BaseProvider) HTTPClient() *http.Client {
	if b.client == nil {
		b.client = &http.Client{Timeout: 15 * time.Minute}
	}
	return b.client
}

// SetPhaseFunc registra el aviso de fases que inyecta el Manager.
func (b *BaseProvider) SetPhaseFunc(fn PhaseFunc) {
	b.phaseFn = fn
}

// Phase emite un cambio de fase (sin nada que hacer si no hay oyente).
func (b *BaseProvider) Phase(phase, message string) {
	if b.phaseFn != nil {
		b.phaseFn(phase, message)
	}
}
