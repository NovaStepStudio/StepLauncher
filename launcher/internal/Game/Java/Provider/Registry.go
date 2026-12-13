package provider

import (
	"net/http"

	"StepLauncher/internal/Game/Java"
	platform "StepLauncher/internal/System/Platform"
)

// DefaultRegistry crea el registro con los proveedores de Java que trae el
// launcher. En escritorio siguen Mojang, Eclipse Temurin y Azul Zulu; en
// Android solo se registra el OpenJDK multiarch aarch64, porque los otros
// no ofrecen un Java utilizable por StepRuntime en una APK.
func DefaultRegistry(client *http.Client) *java.Registry {
	registry := java.NewRegistry()
	if platform.IsAndroid() {
		registry.Register(NewPojavAndroidProvider(client))
		registry.Register(NewOpenJDKAndroidProvider(client))
		return registry
	}
	registry.Register(NewMojangProvider(client))
	registry.Register(NewAdoptiumProvider(client))
	registry.Register(NewZuluProvider(client))
	return registry
}
