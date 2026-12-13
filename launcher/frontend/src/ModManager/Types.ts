// Tipos del dominio ModManager (gestión del contenido instalado).
// Identificadores en inglés; textos visibles en español.
export type ModManagerTarget = 'global' | string

// Destino normalizado para el puente nativo.
export interface ModManagerDestination {
  destination: 'global' | 'instance'
  instance: string
}
