package engine

import (
	"StepLauncher/internal/Game/Catalog"
)

// Catálogo oficial cacheado en <workDir>/cache/json (ver Game/Catalog).
//
// Todo maven/manifiesto pasa por Go: se descarga, se cachea con su
// caducidad y luego se sirve desde el archivo descargado. Los endpoints
// por versión de Minecraft (Fabric/Quilt/LegacyFabric) son pequeños y
// siguen bajo demanda con la caché compartida.

// catalogStore arma el almacén sobre cache/json con el cliente del motor
// (respeta el proxy de Ajustes > Red).
func (e *Engine) catalogStore() *catalog.Store {
	return catalog.NewStore(
		catalog.Dir(e.config.Get().WorkDir),
		e.downloader.HTTPClient(),
		e.log.Info,
	)
}

// CatalogDir devuelve la carpeta del catálogo (<workDir>/cache/json).
func (e *Engine) CatalogDir() string {
	return catalog.Dir(e.config.Get().WorkDir)
}

// PrefetchCatalogJSONs deja vigentes los JSON globales del catálogo.
// Devuelve el estado por archivo ("ok" o el error): best-effort.
func (e *Engine) PrefetchCatalogJSONs() map[string]string {
	return e.catalogStore().PrefetchAll(catalog.DefaultSources)
}

// ReadCatalogJSON lee un archivo ya cacheado del catálogo.
// Falla si aún no está descargado para que se use la red directa.
func (e *Engine) ReadCatalogJSON(name string) (string, error) {
	return e.catalogStore().Read(catalog.DefaultSources, name)
}

// warmCatalogCache calienta el catálogo en segundo plano al arrancar
// (limitado por caducidad: normalmente no descarga nada).
func (e *Engine) warmCatalogCache() {
	e.catalogStore().PrefetchAll(catalog.DefaultSources)
}
