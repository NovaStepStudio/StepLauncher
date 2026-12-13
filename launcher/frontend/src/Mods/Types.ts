// Tipos del dominio Mods (navegador conectado a Modrinth; CurseForge queda
// anunciado como "Próximamente").
// Los identificadores van en inglés; los textos visibles van en español.
export type ModCategory = 'mods' | 'shaders' | 'modpacks' | 'resourcepacks'

export type ModSort = 'downloads' | 'likes' | 'relevance'

// Catálogo del que sale el contenido (el panel elige uno cada vez).
export type ModProvider = 'modrinth' | 'curseforge'

export interface ModItem {
  // Identificador del proyecto en su proveedor.
  id: string
  // Proveedor del que sale el proyecto.
  provider: ModProvider
  // Slug público del proyecto (enlace legible en el proveedor).
  slug: string
  // Título visible del contenido.
  title: string
  // Autor o equipo del proyecto.
  author: string
  // Descripción corta que devuelve la búsqueda.
  summary: string
  // Categoría del contenido (para el filtro).
  category: ModCategory
  // Modloader compatible ("Forge", "Fabric", "Vainilla"...).
  loader: string
  // Descargas acumuladas en el proveedor.
  downloads: number
  // Seguidores acumulados en el proveedor.
  likes: number
  // Última versión de Minecraft compatible.
  version: string
  // Icono remoto del proyecto (vacío si no tiene).
  iconUrl: string
}

export type ModDetailTab = 'description' | 'gallery' | 'changelog' | 'versions'

// Imagen de la galería oficial del proyecto.
export interface ModGalleryImage {
  // Identificador estable para la galería compartida.
  id: string
  // Título visible de la captura.
  title: string
  // Descripción de la captura (se usa como texto alternativo).
  description: string
  // Miniatura optimizada que sirve Modrinth.
  thumbnailUrl: string
  // Imagen a tamaño completo para el visor.
  fullUrl: string
  // Fecha de creación en Modrinth.
  created: string
  // Captura destacada por el autor.
  featured: boolean
}

// Ficha completa de un proyecto del proveedor elegido.
export interface ModProject {
  id: string
  provider: ModProvider
  slug: string
  title: string
  // Resumen corto (el mismo que usa la búsqueda).
  summary: string
  // Descripción larga en Markdown.
  body: string
  category: ModCategory
  iconUrl: string
  // Etiquetas de categoría propias de Modrinth.
  categories: string[]
  // Loaders compatibles con el proyecto.
  loaders: string[]
  // Versiones de Minecraft compatibles (orden ascendente).
  gameVersions: string[]
  downloads: number
  followers: number
  licenseName: string
  licenseUrl: string
  published: string
  updated: string
  sourceUrl: string
  issuesUrl: string
  wikiUrl: string
  discordUrl: string
  donationUrls: { platform: string; url: string }[]
  gallery: ModGalleryImage[]
  // Entorno requerido en cliente y servidor.
  clientSide: string
  serverSide: string
}

// Canal de una versión publicada.
export type ModVersionType = 'release' | 'beta' | 'alpha'

// Archivo descargable de una versión.
export interface ModVersionFile {
  id: string
  filename: string
  url: string
  size: number
  primary: boolean
  // Hashes que reporta Modrinth (hex). Vacíos si no los trae.
  sha1: string
  sha512: string
}

// Versión publicada de un proyecto, con su changelog real.
export interface ModVersion {
  id: string
  name: string
  versionNumber: string
  changelog: string
  datePublished: string
  versionType: ModVersionType
  gameVersions: string[]
  loaders: string[]
  downloads: number
  files: ModVersionFile[]
}

export const MOD_CATEGORY_LABELS: Record<ModCategory, string> = {
  mods: 'Mods',
  shaders: 'Shaders',
  modpacks: 'ModPacks',
  resourcepacks: 'Texturas',
}
