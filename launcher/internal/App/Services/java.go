package services

import (
	"errors"
	"fmt"

	engine "StepLauncher/internal/App/Engine"
	javadl "StepLauncher/internal/Game/Java"
	javaprovider "StepLauncher/internal/Game/Java/Provider"
)

// JavaService expone a la UI los proveedores y la gestión de los Javas
// descargados por el launcher (Ajustes > Juego > Java).
type JavaService struct {
	engine *engine.Engine
}

func NewJavaService(eng *engine.Engine) *JavaService {
	return &JavaService{engine: eng}
}

// ListJavaProviders devuelve los proveedores soportados.
func (s *JavaService) ListJavaProviders() []javadl.ProviderInfo {
	if s.engine == nil {
		return javaprovider.DefaultRegistry(nil).Infos()
	}
	return s.engine.JavaProviders()
}

// JavaPlatform devuelve el sistema y la arquitectura de descarga.
func (s *JavaService) JavaPlatform() (javadl.PlatformInfo, error) {
	if s.engine == nil {
		return javadl.PlatformInfo{}, errors.New("engine no disponible")
	}
	return s.engine.JavaPlatform()
}

// ListJavaReleases consulta las compilaciones del proveedor elegido.
func (s *JavaService) ListJavaReleases(provider string, major int) ([]javadl.Release, error) {
	if s.engine == nil {
		return nil, errors.New("engine no disponible")
	}
	return s.engine.ListJavaReleases(provider, major)
}

// ListInstalledJava lista los Javas descargados por el launcher.
func (s *JavaService) ListInstalledJava() []javadl.Installation {
	if s.engine == nil {
		return []javadl.Installation{}
	}
	return s.engine.InstalledJava()
}

// InstallJava arranca la descarga de una compilación y devuelve su id.
func (s *JavaService) InstallJava(release javadl.Release) (string, error) {
	if s.engine == nil {
		return "", errors.New("engine no disponible")
	}
	return s.engine.InstallJava(release)
}

// CancelJavaInstall cancela una descarga de Java en curso.
func (s *JavaService) CancelJavaInstall(id string) error {
	if s.engine == nil {
		return errors.New("engine no disponible")
	}
	return s.engine.CancelJavaInstall(id)
}

// RemoveJavaInstall elimina un Java descargado.
func (s *JavaService) RemoveJavaInstall(id string) error {
	if s.engine == nil {
		return errors.New("engine no disponible")
	}
	return s.engine.RemoveJavaInstall(id)
}

// OpenJavaFolder abre en el explorador la carpeta del Java descargado.
func (s *JavaService) OpenJavaFolder(id string) error {
	if s.engine == nil {
		return errors.New("engine no disponible")
	}
	for _, installation := range s.engine.InstalledJava() {
		if installation.ID == id {
			return s.engine.OpenPath(installation.HomeDir)
		}
	}
	return fmt.Errorf("no se encontró esa instalación de Java")
}
