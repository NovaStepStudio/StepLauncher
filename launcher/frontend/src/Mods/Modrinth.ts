// Cliente de Modrinth (Labrinth v2) para el navegador de mods.
// La búsqueda, el filtrado por tipo/loader y la paginación los resuelve el
// servidor; aquí se construyen las facets, se normalizan los resultados y se
// consultan la ficha y las versiones reales de cada proyecto.
// La API pública permite CORS, así que el WebView puede consultarla sin pasar
// por un binding nativo. Las fichas y las versiones se cachean en memoria para
// no repetir peticiones al volver a abrir el mismo mod.
import type {
  ModCategory,
  ModGalleryImage,
  ModItem,
  ModProject,
  ModSort,
  ModVersion,
  ModVersionFile,
  ModVersionType,
} from './Types'

const MODRINTH_API_URL = 'https://api.modrinth.com/v2'
const MODRINTH_SEARCH_URL = `${MODRINTH_API_URL}/search`

// Límite máximo que acepta la búsqueda de Modrinth por petición.
export const MODRINTH_MAX_PAGE_SIZE = 100

// Tipos de proyecto de Modrinth que usa cada categoría del panel.
const CATEGORY_PROJECT_TYPES: Record<ModCategory, string> = {
  mods: 'mod',
  shaders: 'shader',
  modpacks: 'modpack',
  resourcepacks: 'resourcepack',
}

// Ruta pública de Modrinth que corresponde a cada categoría del panel.
const CATEGORY_PROJECT_PATHS: Record<ModCategory, string> = {
  mods: 'mod',
  shaders: 'shader',
  modpacks: 'modpack',
  resourcepacks: 'resourcepack',
}

// Todas las categorías del panel (sin plugins ni datapacks).
const ALL_PROJECT_TYPES: string[] = Object.values(CATEGORY_PROJECT_TYPES)

// Vuelta de tipo de proyecto de Modrinth a categoría del panel.
const PROJECT_TYPE_CATEGORIES: Record<string, ModCategory> = {
  mod: 'mods',
  shader: 'shaders',
  modpack: 'modpacks',
  resourcepack: 'resourcepacks',
}

// Loaders del filtro lateral y su categoría equivalente en Modrinth.
const LOADER_FACETS: Record<string, string> = {
  Vainilla: 'minecraft',
  Forge: 'forge',
  Fabric: 'fabric',
  NeoForge: 'neoforge',
  Quilt: 'quilt',
  LegacyFabric: 'legacy-fabric',
}

// Etiquetas legibles de las categorías de loader que devuelve Modrinth.
const LOADER_LABELS: Record<string, string> = {
  minecraft: 'Vainilla',
  forge: 'Forge',
  fabric: 'Fabric',
  neoforge: 'NeoForge',
  quilt: 'Quilt',
  'legacy-fabric': 'LegacyFabric',
  iris: 'Iris',
  optifine: 'OptiFine',
  canvas: 'Canvas',
}

// Cachés de sesión: ficha y versiones ya normalizadas por proyecto.
const projectCache = new Map<string, ModProject>()
const versionsCache = new Map<string, ModVersion[]>()

// Forma mínima de un resultado de /search que se usa en el panel.
interface ModrinthSearchHit {
  project_id?: unknown
  project_type?: unknown
  slug?: unknown
  title?: unknown
  description?: unknown
  author?: unknown
  organization?: unknown
  categories?: unknown
  versions?: unknown
  downloads?: unknown
  follows?: unknown
  icon_url?: unknown
}

interface ModrinthSearchResponse {
  hits?: unknown
  total_hits?: unknown
}

// Forma mínima de /project/{id|slug}.
interface ModrinthProjectRaw {
  id?: unknown
  slug?: unknown
  project_type?: unknown
  title?: unknown
  description?: unknown
  body?: unknown
  categories?: unknown
  additional_categories?: unknown
  client_side?: unknown
  server_side?: unknown
  downloads?: unknown
  followers?: unknown
  icon_url?: unknown
  license?: unknown
  gallery?: unknown
  published?: unknown
  updated?: unknown
  source_url?: unknown
  issues_url?: unknown
  wiki_url?: unknown
  discord_url?: unknown
  donation_urls?: unknown
  game_versions?: unknown
  loaders?: unknown
}

interface ModrinthGalleryRaw {
  url?: unknown
  raw_url?: unknown
  featured?: unknown
  title?: unknown
  description?: unknown
  created?: unknown
  ordering?: unknown
}

interface ModrinthLicenseRaw {
  id?: unknown
  name?: unknown
  url?: unknown
}

interface ModrinthDonationRaw {
  platform?: unknown
  url?: unknown
}

// Forma mínima de una versión de /project/{id|slug}/version.
interface ModrinthVersionRaw {
  id?: unknown
  name?: unknown
  version_number?: unknown
  changelog?: unknown
  date_published?: unknown
  downloads?: unknown
  version_type?: unknown
  game_versions?: unknown
  loaders?: unknown
  files?: unknown
}

interface ModrinthVersionFileRaw {
  id?: unknown
  filename?: unknown
  url?: unknown
  size?: unknown
  primary?: unknown
  hashes?: unknown
}

export interface ModSearchOptions {
  // Texto libre del buscador (vacío = catálogo general).
  query: string
  // Categorías elegidas (vacío = todas).
  categories: ModCategory[]
  // Loader elegido del filtro lateral ('all' = todos).
  loader: string
  // Versión de Minecraft elegida ('all' = todas).
  gameVersion: string
  // Orden del listado.
  sort: ModSort
  // Tamaño de página solicitado (se recorta al máximo de Modrinth).
  limit: number
  // Desplazamiento de la página actual.
  offset: number
}

export interface ModSearchResult {
  items: ModItem[]
  total: number
}

// Convierte uno de los arrays desconocidos de la API en lista de textos.
function stringList(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value.filter((entry): entry is string => typeof entry === 'string')
}

// Convierte un contador desconocido en número seguro.
function safeNumber(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0
}

// Convierte un texto desconocido en texto recortado.
function safeString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

// Loaders visibles de un resultado: todas las categorías de loader conocidas.
function resolveLoader(categories: string[]): string {
  const labels: string[] = []
  for (const category of categories) {
    const label = LOADER_LABELS[category]
    if (label !== undefined && !labels.includes(label)) {
      labels.push(label)
    }
  }
  return labels.length > 0 ? labels.join(' · ') : 'Vainilla'
}

// Tipo de proyecto visible como categoría del panel.
function resolveCategory(projectType: string): ModCategory {
  return PROJECT_TYPE_CATEGORIES[projectType] ?? 'mods'
}

// Nombre del autor: se prefiere la organización cuando el proyecto la tiene.
function resolveAuthor(hit: ModrinthSearchHit): string {
  const organization = typeof hit.organization === 'string' ? hit.organization.trim() : ''
  if (organization !== '') return organization
  const author = typeof hit.author === 'string' ? hit.author.trim() : ''
  return author !== '' ? author : 'Desconocido'
}

// Última versión de Minecraft compatible (la API las devuelve ordenadas).
function resolveVersion(versions: string[]): string {
  return versions.length > 0 ? versions[versions.length - 1] : '—'
}

// Normaliza un resultado de Modrinth al modelo de la tarjeta.
function toModItem(hit: ModrinthSearchHit): ModItem | null {
  const id = typeof hit.project_id === 'string' ? hit.project_id : ''
  const title = typeof hit.title === 'string' ? hit.title.trim() : ''
  if (id === '' || title === '') return null
  const categories = stringList(hit.categories)
  const versions = stringList(hit.versions)
  return {
    id,
    provider: 'modrinth',
    slug: typeof hit.slug === 'string' ? hit.slug : '',
    title,
    author: resolveAuthor(hit),
    summary: typeof hit.description === 'string' ? hit.description : '',
    category: resolveCategory(typeof hit.project_type === 'string' ? hit.project_type : ''),
    loader: resolveLoader(categories),
    downloads: safeNumber(hit.downloads),
    likes: safeNumber(hit.follows),
    version: resolveVersion(versions),
    iconUrl: typeof hit.icon_url === 'string' ? hit.icon_url : '',
  }
}

// Etiqueta legible de un loader de Modrinth ("fabric" → "Fabric").
export function modrinthLoaderLabel(loader: string): string {
  const clean = loader.trim()
  if (clean === '') return 'Vainilla'
  return LOADER_LABELS[clean] ?? clean.charAt(0).toUpperCase() + clean.slice(1)
}

// Normaliza la galería oficial del proyecto, conservando el orden del autor.
function toGallery(projectId: string, value: unknown): ModGalleryImage[] {
  if (!Array.isArray(value)) return []
  const ordered = value
    .filter((entry): entry is ModrinthGalleryRaw => entry !== null && typeof entry === 'object')
    .map((entry, index) => ({ entry, index }))
    .sort((left, right) => {
      const leftOrder = typeof left.entry.ordering === 'number' ? left.entry.ordering : left.index
      const rightOrder = typeof right.entry.ordering === 'number' ? right.entry.ordering : right.index
      return leftOrder - rightOrder
    })

  const images: ModGalleryImage[] = []
  for (const { entry, index } of ordered) {
    const thumbnailUrl = safeString(entry.url)
    const fullUrl = safeString(entry.raw_url)
    const resolvedThumbnail = thumbnailUrl !== '' ? thumbnailUrl : fullUrl
    const resolvedFull = fullUrl !== '' ? fullUrl : thumbnailUrl
    if (resolvedThumbnail === '' || resolvedFull === '') continue
    images.push({
      id: `${projectId}-gallery-${index}`,
      title: safeString(entry.title),
      description: safeString(entry.description),
      thumbnailUrl: resolvedThumbnail,
      fullUrl: resolvedFull,
      created: safeString(entry.created),
      featured: entry.featured === true,
    })
  }
  return images
}

// Normaliza las donaciones del proyecto (plataforma + enlace).
function toDonationUrls(value: unknown): { platform: string; url: string }[] {
  if (!Array.isArray(value)) return []
  const urls: { platform: string; url: string }[] = []
  for (const entry of value) {
    if (entry === null || typeof entry !== 'object') continue
    const donation = entry as ModrinthDonationRaw
    const url = safeString(donation.url)
    if (url === '') continue
    urls.push({
      platform: safeString(donation.platform) || 'Apoyar al autor',
      url,
    })
  }
  return urls
}

// Normaliza la ficha completa de un proyecto.
function toModProject(raw: ModrinthProjectRaw): ModProject | null {
  const id = safeString(raw.id)
  const title = safeString(raw.title)
  if (id === '' || title === '') return null

  const categories = [...new Set([...stringList(raw.categories), ...stringList(raw.additional_categories)])]
  const licenseRaw = raw.license !== null && typeof raw.license === 'object'
    ? (raw.license as ModrinthLicenseRaw)
    : {}
  const licenseName = safeString(licenseRaw.name) || safeString(licenseRaw.id)

  return {
    id,
    provider: 'modrinth',
    slug: safeString(raw.slug),
    title,
    summary: safeString(raw.description),
    body: typeof raw.body === 'string' ? raw.body : '',
    category: resolveCategory(safeString(raw.project_type)),
    iconUrl: safeString(raw.icon_url),
    categories,
    loaders: stringList(raw.loaders),
    gameVersions: stringList(raw.game_versions),
    downloads: safeNumber(raw.downloads),
    followers: safeNumber(raw.followers),
    licenseName,
    licenseUrl: safeString(licenseRaw.url),
    published: safeString(raw.published),
    updated: safeString(raw.updated),
    sourceUrl: safeString(raw.source_url),
    issuesUrl: safeString(raw.issues_url),
    wikiUrl: safeString(raw.wiki_url),
    discordUrl: safeString(raw.discord_url),
    donationUrls: toDonationUrls(raw.donation_urls),
    gallery: toGallery(id, raw.gallery),
    clientSide: safeString(raw.client_side),
    serverSide: safeString(raw.server_side),
  }
}

// Canal de publicación de una versión (release por defecto).
function resolveVersionType(value: unknown): ModVersionType {
  if (value === 'beta' || value === 'alpha') return value
  return 'release'
}

// Archivos descargables de una versión.
function toVersionFiles(value: unknown): ModVersionFile[] {
  if (!Array.isArray(value)) return []
  const files: ModVersionFile[] = []
  for (const entry of value) {
    if (entry === null || typeof entry !== 'object') continue
    const file = entry as ModrinthVersionFileRaw
    const url = safeString(file.url)
    if (url === '') continue
    const hashes = file.hashes !== null && typeof file.hashes === 'object' && !Array.isArray(file.hashes)
      ? (file.hashes as Record<string, unknown>)
      : {}
    files.push({
      id: safeString(file.id),
      filename: safeString(file.filename),
      url,
      size: safeNumber(file.size),
      primary: file.primary === true,
      sha1: safeString(hashes.sha1),
      sha512: safeString(hashes.sha512),
    })
  }
  return files
}

// Normaliza una versión publicada.
function toModVersion(raw: ModrinthVersionRaw): ModVersion | null {
  const id = safeString(raw.id)
  if (id === '') return null
  const versionNumber = safeString(raw.version_number)
  const name = safeString(raw.name) || versionNumber || 'Versión sin nombre'
  return {
    id,
    name,
    versionNumber: versionNumber || name,
    changelog: typeof raw.changelog === 'string' ? raw.changelog : '',
    datePublished: safeString(raw.date_published),
    versionType: resolveVersionType(raw.version_type),
    gameVersions: stringList(raw.game_versions),
    loaders: stringList(raw.loaders),
    downloads: safeNumber(raw.downloads),
    files: toVersionFiles(raw.files),
  }
}

// Índice de orden de Modrinth equivalente al del panel.
function sortIndex(sort: ModSort): string {
  if (sort === 'downloads') return 'downloads'
  if (sort === 'likes') return 'follows'
  return 'relevance'
}

// Facets de la búsqueda: tipos de proyecto (OR entre ellos), loader y versión
// de Minecraft (AND).
function buildFacets(options: ModSearchOptions): string[][] {
  const projectTypes =
    options.categories.length > 0
      ? options.categories.map((category) => CATEGORY_PROJECT_TYPES[category])
      : ALL_PROJECT_TYPES
  const facets: string[][] = [projectTypes.map((type) => `project_type:${type}`)]
  const loader = LOADER_FACETS[options.loader]
  if (loader !== undefined) {
    facets.push([`categories:${loader}`])
  }
  const gameVersion = options.gameVersion.trim()
  if (gameVersion !== '' && gameVersion !== 'all') {
    facets.push([`versions:${gameVersion}`])
  }
  return facets
}

// Petición JSON común a todos los endpoints de Modrinth.
async function fetchModrinthJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(url, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal,
  })
  if (!response.ok) {
    throw new Error(`Modrinth respondió ${response.status}`)
  }
  return (await response.json()) as T
}

// Busca proyectos en Modrinth y devuelve la página ya normalizada.
export async function searchModrinth(
  options: ModSearchOptions,
  signal?: AbortSignal,
): Promise<ModSearchResult> {
  const limit = Math.min(
    Math.max(1, Math.round(options.limit)),
    MODRINTH_MAX_PAGE_SIZE,
  )
  const offset = Math.max(0, Math.round(options.offset))
  const params = new URLSearchParams()
  params.set('query', options.query.trim())
  params.set('index', sortIndex(options.sort))
  params.set('limit', String(limit))
  params.set('offset', String(offset))
  params.set('facets', JSON.stringify(buildFacets(options)))

  const data = await fetchModrinthJson<ModrinthSearchResponse>(
    `${MODRINTH_SEARCH_URL}?${params.toString()}`,
    signal,
  )
  const hits = Array.isArray(data.hits) ? data.hits : []
  const items: ModItem[] = []
  for (const entry of hits) {
    if (entry === null || typeof entry !== 'object') continue
    const item = toModItem(entry as ModrinthSearchHit)
    if (item !== null) items.push(item)
  }
  return {
    items,
    total: safeNumber(data.total_hits),
  }
}

// Descarga la ficha completa de un proyecto (por id o slug).
export async function fetchModrinthProject(
  idOrSlug: string,
  signal?: AbortSignal,
): Promise<ModProject> {
  const key = idOrSlug.trim()
  if (key === '') {
    throw new Error('El proyecto de Modrinth no tiene identificador')
  }
  const cached = projectCache.get(key)
  if (cached !== undefined) return cached

  const raw = await fetchModrinthJson<ModrinthProjectRaw>(
    `${MODRINTH_API_URL}/project/${encodeURIComponent(key)}`,
    signal,
  )
  const project = toModProject(raw)
  if (project === null) {
    throw new Error('Modrinth devolvió una ficha incompleta')
  }

  projectCache.set(key, project)
  projectCache.set(project.id, project)
  if (project.slug !== '') projectCache.set(project.slug, project)
  return project
}

// Descarga las versiones publicadas de un proyecto, con su changelog.
export async function fetchModrinthVersions(
  idOrSlug: string,
  signal?: AbortSignal,
): Promise<ModVersion[]> {
  const key = idOrSlug.trim()
  if (key === '') {
    throw new Error('El proyecto de Modrinth no tiene identificador')
  }
  const cached = versionsCache.get(key)
  if (cached !== undefined) return cached

  const raw = await fetchModrinthJson<unknown>(
    `${MODRINTH_API_URL}/project/${encodeURIComponent(key)}/version?include_changelog=true`,
    signal,
  )
  const list = Array.isArray(raw) ? raw : []
  const versions: ModVersion[] = []
  for (const entry of list) {
    if (entry === null || typeof entry !== 'object') continue
    const version = toModVersion(entry as ModrinthVersionRaw)
    if (version !== null) versions.push(version)
  }

  versionsCache.set(key, versions)
  return versions
}

// URL pública del proyecto en Modrinth.
export function modrinthProjectUrl(
  project: Pick<ModProject, 'id' | 'slug' | 'category'>,
): string {
  const slug = project.slug !== '' ? project.slug : project.id
  return `https://modrinth.com/${CATEGORY_PROJECT_PATHS[project.category]}/${encodeURIComponent(slug)}`
}
