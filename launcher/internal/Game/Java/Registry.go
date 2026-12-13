package java

import (
	"fmt"
	"net/http"
	"sort"
)

// Registry guarda los proveedores de Java disponibles. El motor lo crea y
// registra uno por uno los proveedores (los que viven en
// internal/Game/Java/Provider/); el gestor solo habla con el registro.
type Registry struct {
	providers map[string]Provider
}

// NewRegistry crea un registro vacío de proveedores.
func NewRegistry() *Registry {
	return &Registry{providers: make(map[string]Provider)}
}

// Register añade un proveedor al registro (si ya existe uno con el mismo id
// se reemplaza).
func (r *Registry) Register(p Provider) {
	if p == nil {
		return
	}
	r.providers[p.ID()] = p
}

// Get devuelve el proveedor con ese identificador.
func (r *Registry) Get(name string) (Provider, error) {
	p, ok := r.providers[name]
	if !ok {
		return nil, fmt.Errorf("proveedor desconocido: %s", name)
	}
	return p, nil
}

// List devuelve los proveedores registrados en orden de identificador.
func (r *Registry) List() []Provider {
	names := make([]string, 0, len(r.providers))
	for name := range r.providers {
		names = append(names, name)
	}
	sort.Strings(names)
	list := make([]Provider, 0, len(names))
	for _, name := range names {
		list = append(list, r.providers[name])
	}
	return list
}

// Infos devuelve la ficha de cada proveedor (la que consume la interfaz).
func (r *Registry) Infos() []ProviderInfo {
	list := r.List()
	infos := make([]ProviderInfo, 0, len(list))
	for _, p := range list {
		infos = append(infos, p.Info())
	}
	return infos
}

// SetHTTPClientAll propaga el cliente HTTP a todos los proveedores
// registrados (cambios de proxy o de límite en caliente).
func (r *Registry) SetHTTPClientAll(client *http.Client) {
	if client == nil {
		return
	}
	for _, p := range r.providers {
		p.SetHTTPClient(client)
	}
}
