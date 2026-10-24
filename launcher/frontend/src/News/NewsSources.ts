// Fuentes de noticias del dominio News (solo red y normalización, sin estado).
// - Noticias del launcher (news.json) y parches de Java (javaPatchNotes.json)
//   de Mojang, con backend Go o fetch directo.
// - Versiones del launcher (notas de versión): la carpeta `launcher/News/`
//   embebida en el binario, servida por vite en desarrollo, o el bucket.
// - Etiquetas visibles, fechas relativas y render de Markdown para las notas
//   de versión. El estado vive en NewsPanel.ts y NewsFilters.ts.
import { getJavaPatchNotes, getMojangNews, readLocalNewsImage, readLocalNewsText } from '@/Common/NativeWails/Index'
import type { BackendJavaPatch, BackendMojangNews } from '@/Common/NativeWails/Mojang'
import type {
  JavaPatchEntry,
  JavaPatchFeed,
  MojangNewsEntry,
  MojangNewsFeed,
} from '@/Widgets/Types'
import { renderMarkdown } from './Markdown'
import type { NewsCardItem } from './Types'

// URL oficial del feed de noticias.
export const MOJANG_NEWS_URL = 'https://launchercontent.mojang.com/v2/news.json'
// URL oficial de los parches de Java Edition.
export const MOJANG_PATCH_URL = 'https://launchercontent.mojang.com/v2/javaPatchNotes.json'
// Base para las imágenes relativas ("/v2/images/...") y los changelogs.
export const MOJANG_BASE_URL = 'https://launchercontent.mojang.com'
// Etiqueta de relleno del feed que no sirve como filtro (está en casi todas).
const NOISE_GAME = 'News page'
// Bucket público de noticias en Supabase (índice, news.json y MDs de releases).
const SUPABASE_NEWS_BASE = 'https://wpnvconaefhdmvgvqbsv.supabase.co/storage/v1/object/public/news/'
// Manifiesto nuevo de versiones, en la raíz del bucket (formato de News/ con
// `old` hacia el índice heredado).
const NEWS_INDEX_URL = `${SUPABASE_NEWS_BASE}index.json`
// Changelogs de versiones (índice con las news.json de cada release).
const RELEASES_INDEX_URL = `${SUPABASE_NEWS_BASE}Releases/index.json`
// Carpeta de releases en el bucket (news.json y MDs por versión).
const RELEASES_DIR_URL = `${SUPABASE_NEWS_BASE}Releases/`
// Carpeta local de noticias que vite sirve en desarrollo (launcher/News/).
const LOCAL_NEWS_BASE = '/news-local/'

// Etiquetas visibles de los juegos (el feed trae slugs pegados como DungeonsII).
const GAME_LABELS: Record<string, string> = {
  News: 'Noticias',
  Bedrock: 'Bedrock',
  Dungeons: 'Dungeons',
  DungeonsII: 'Dungeons II',
  Java: 'Java',
  Legends: 'Legends',
}

// Etiquetas visibles de los tipos de parche.
const PATCH_TYPE_LABELS: Record<string, string> = {
  snapshot: 'Preliminar',
  release: 'Versión',
}

// Noticia de versión tal como viene en el news.json de cada release.
interface ReleaseNewsJson {
  title: string
  type: string
  body: string
  date: string
  changelog: string
  // Ruta del banner de la versión (opcional; "./banner.png" en la misma
  // carpeta que el news.json).
  banner?: string
}

// Entrada del índice de versiones: el manifiesto con los datos de cada
// versión y la ruta de su ficha y de su changelog. Las entradas del índice
// heredado recuerdan la carpeta de la que vienen (`legacyDir`), porque sus
// rutas son relativas a esa carpeta y no a la raíz de News/.
interface ReleaseIndexEntry {
  version: string
  path: string
  title?: string
  date?: string
  type?: string
  changelog?: string
  banner?: string
  legacyDir?: string
}

// Índice de releases (ver News/README.md: versiones con sus news.json).
// `old` (opcional) apunta al índice heredado con las versiones anteriores al
// formato actual (solo versión + ficha, en una carpeta aparte del bucket).
interface ReleasesIndex {
  latest: string
  old?: string
  content: ReleaseIndexEntry[]
}

// Etiqueta visible de un juego del filtro.
export function gameLabel(slug: string): string {
  return GAME_LABELS[slug] ?? slug
}

// Etiqueta visible de un tipo de parche.
export function patchTypeLabel(type: string): string {
  return PATCH_TYPE_LABELS[type] ?? type
}

// Resuelve la imagen del feed de Mojang a URL absoluta.
export function resolveImageUrl(raw: string | undefined): string {
  if (raw === undefined || raw.trim() === '') {
    return ''
  }
  const trimmed = raw.trim()
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return trimmed
  }
  if (trimmed.startsWith('/')) {
    return `${MOJANG_BASE_URL}${trimmed}`
  }
  return trimmed
}

// Une una ruta del índice con su base (respeta ./ y / iniciales).
function joinRawUrl(base: string, path: string): string {
  const clean = path.trim().replace(/^\.\//, '').replace(/^\//, '')
  return `${base}${clean}`
}

// Carpeta de un índice dentro de News/: "./v1/Releases/index.json" ->
// "v1/Releases". Vacío si el índice vive en la propia raíz de News/.
function indexDirOf(indexPath: string | undefined): string {
  const clean = newsRelPath(indexPath ?? '')
  const at = clean.lastIndexOf('/')
  return at > 0 ? clean.slice(0, at) : ''
}

// Extrae la ruta del documento de una versión dentro de su carpeta: el campo
// changelog trae la ruta estilo repo ("Changelogs/Releases/..." o "News/...")
// y se recorta desde "Releases/" o desde "News/".
function changelogCleanPath(changelog: string): string {
  const marker = 'Releases/'
  const at = changelog.indexOf(marker)
  return (at >= 0 ? changelog.slice(at + marker.length) : changelog)
    .replace(/^\.\//, '')
    .replace(/^\//, '')
    .replace(/^News\//i, '')
}

// Resuelve el MD de una release en el bucket: el índice nuevo vive en la raíz
// de Releases/ y las entradas heredadas en la carpeta de su índice viejo
// (p. ej. "v1/Releases/").
function releaseDocUrl(changelog: string, legacyDir?: string): string {
  const base = legacyDir === undefined ? RELEASES_DIR_URL : `${SUPABASE_NEWS_BASE}${legacyDir}/`
  return `${base}${changelogCleanPath(changelog)}`
}

// URL local de un changelog (data URL del lector a través de News/). Con
// carpeta heredada se recolian los documentos bajo esa carpeta.
function localReleaseDocUrl(changelog: string, legacyDir?: string): string {
  const prefix = legacyDir === undefined ? '' : `${legacyDir}/`
  return `local-news://${prefix}${changelogCleanPath(changelog)}`
}

// Lee un archivo del manifest (índice o ficha de versión): primero News/
// local (backend embebido o vite) y, si no está, el bucket público.
async function readNewsFile(rel: string): Promise<string | null> {
  const local = await readLocalNews(rel)
  if (local !== null) {
    return local
  }
  try {
    const response = await fetch(joinRawUrl(SUPABASE_NEWS_BASE, newsRelPath(rel)), {
      cache: 'default',
    })
    if (!response.ok) {
      return null
    }
    return await response.text()
  } catch {
    return null
  }
}

// Normaliza una entrada del feed de noticias.
// El banner sale de newsPageImage (arte apaisado) y la tarjeta de
// playPageImage (arte de tarjeta): cada slot con su imagen, sin recortes raros.
export function normalizeEntry(entry: MojangNewsEntry): NewsCardItem {
  const seen = new Set<string>()
  const games: string[] = []
  for (const raw of entry.newsType ?? []) {
    const game = raw.trim()
    if (game === '' || game === NOISE_GAME || seen.has(game)) {
      continue
    }
    seen.add(game)
    games.push(game)
  }
  const banner = resolveImageUrl(entry.newsPageImage?.url)
  const card = resolveImageUrl(entry.playPageImage?.url)
  return {
    kind: 'article',
    id: entry.id !== '' ? entry.id : `${entry.title} — ${entry.date}`,
    title: entry.title,
    text: entry.text,
    category: entry.category,
    badge: entry.category,
    date: entry.date,
    bannerUrl: banner !== '' ? banner : card,
    cardUrl: card !== '' ? card : banner,
    readMoreLink: entry.readMoreLink,
    games,
  }
}

// Normaliza una nota de parche.
// Sin artículo enlazable (contentPath es JSON crudo): readMoreLink vacío y
// la tarjeta no muestra "Leer más". El arte es cuadrado (540x540) y vale
// para héroe y tarjetas.
export function normalizePatch(entry: JavaPatchEntry): NewsCardItem {
  const art = resolveImageUrl(entry.image?.url)
  const type = entry.type.trim()
  return {
    kind: 'article',
    id: entry.id !== '' ? entry.id : `${entry.title} — ${entry.date}`,
    title: entry.title,
    text: entry.shortText,
    category: 'Minecraft: Java Edition',
    badge: entry.version !== '' ? entry.version : 'Java',
    date: entry.date,
    bannerUrl: art,
    cardUrl: art,
    readMoreLink: '',
    games: [],
    patchType: type !== '' ? type : undefined,
    contentPath: entry.contentPath,
  }
}

// Normaliza la noticia de una versión del launcher. Con banner propio se
// comporta como cualquier otra tarjeta (imagen en el héroe y la rejilla);
// sin banner mantiene la fila de lista de siempre.
function normalizeRelease(
  version: string,
  news: ReleaseNewsJson,
  changelogUrl: string,
  bannerUrl = '',
): NewsCardItem {
  return {
    kind: 'release',
    id: `release-${version}`,
    title: news.title,
    text: news.body,
    category: 'StepLauncher',
    badge: `v${version}`,
    date: news.date,
    bannerUrl,
    cardUrl: bannerUrl,
    readMoreLink: '',
    games: [],
    version,
    changelogUrl,
  }
}

// Fecha visible: precisa si trae hora (hace X minutos/horas) y por día si no
// (hoy, ayer, hace X días o fecha en español).
export function displayDate(item: NewsCardItem): string {
  if (item.date.trim() === '') {
    return ''
  }
  if (item.date.includes('T')) {
    const parsed = new Date(item.date)
    if (Number.isNaN(parsed.getTime())) {
      return item.date
    }
    const diffSeconds = Math.max(0, Math.floor((Date.now() - parsed.getTime()) / 1000))
    if (diffSeconds < 3600) {
      const minutes = Math.max(1, Math.floor(diffSeconds / 60))
      return minutes === 1 ? 'Hace 1 minuto' : `Hace ${minutes} minutos`
    }
    if (diffSeconds < 86400) {
      const hours = Math.floor(diffSeconds / 3600)
      return hours === 1 ? 'Hace 1 hora' : `Hace ${hours} horas`
    }
    const days = Math.floor(diffSeconds / 86400)
    if (days < 30) {
      return days <= 1 ? 'Ayer' : `Hace ${days} días`
    }
    return parsed.toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })
  }
  const parsed = new Date(`${item.date}T00:00:00`)
  if (Number.isNaN(parsed.getTime())) {
    return item.date
  }
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const days = Math.round((today.getTime() - parsed.getTime()) / 86400000)
  if (days <= 0) {
    return 'Hoy'
  }
  if (days === 1) {
    return 'Ayer'
  }
  if (days < 30) {
    return `Hace ${days} días`
  }
  return parsed.toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })
}

// Baja las noticias (backend con caché o fetch directo).
export async function fetchNewsFeed(
  force: boolean,
): Promise<{ items: NewsCardItem[]; raw: MojangNewsEntry[] }> {
  let raw: MojangNewsEntry[] | null = null
  try {
    const payload: BackendMojangNews | null = await getMojangNews(force)
    if (payload !== null) {
      raw = payload.entries
    }
  } catch {
    // Sin backend: se sigue al fetch directo.
  }
  if (raw === null) {
    const response = await fetch(MOJANG_NEWS_URL, { cache: force ? 'reload' : 'default' })
    if (!response.ok) {
      throw new Error(`respuesta ${response.status}`)
    }
    const parsed = (await response.json()) as MojangNewsFeed
    raw = parsed.entries ?? []
  }
  return { items: raw.map(normalizeEntry), raw }
}

// Baja los parches de Java (backend con caché o fetch directo).
export async function fetchPatchFeed(
  force: boolean,
): Promise<{ items: NewsCardItem[]; raw: JavaPatchEntry[] }> {
  let raw: JavaPatchEntry[] | null = null
  try {
    const payload: BackendJavaPatch | null = await getJavaPatchNotes(force)
    if (payload !== null) {
      raw = payload.entries
    }
  } catch {
    // Sin backend: se sigue al fetch directo.
  }
  if (raw === null) {
    const response = await fetch(MOJANG_PATCH_URL, { cache: force ? 'reload' : 'default' })
    if (!response.ok) {
      throw new Error(`respuesta ${response.status}`)
    }
    const parsed = (await response.json()) as JavaPatchFeed
    raw = parsed.entries ?? []
  }
  return { items: raw.map(normalizePatch), raw }
}

// Baja el índice de versiones del launcher con sus noticias.
// Orden de lectura: News/ embebida en el binario (app real, sin red), luego
// /news-local/ de vite (navegador en desarrollo) y, si no hay ninguna, el bucket.
export async function fetchReleaseFeed(): Promise<NewsCardItem[]> {
  const listed = await fetchReleaseIndex()
  const settled = await Promise.all(
    listed.map(async (entry) => {
      try {
        // Las rutas del índice nuevo son relativas a la raíz de News/; las del
        // índice heredado a su propia carpeta (p. ej. "v1/Releases/").
        const localPath =
          entry.legacyDir === undefined
            ? entry.path
            : `${entry.legacyDir}/${newsRelPath(entry.path)}`
        const raw = await readLocalNews(localPath)
        if (raw !== null) {
          const news = JSON.parse(raw) as ReleaseNewsJson
          const banner = await loadReleaseBanner(news.banner, localPath)
          return normalizeRelease(
            entry.version,
            news,
            localReleaseDocUrl(news.changelog, entry.legacyDir),
            banner,
          )
        }
        // Sin News/ local (o versión heredada solo en el bucket): se cae al
        // bucket remoto como antes.
        const remoteBase =
          entry.legacyDir === undefined ? RELEASES_DIR_URL : `${SUPABASE_NEWS_BASE}${entry.legacyDir}/`
        const response = await fetch(joinRawUrl(remoteBase, entry.path), { cache: 'default' })
        if (!response.ok) {
          return releaseFromIndex(entry)
        }
        const remote = (await response.json()) as ReleaseNewsJson
        return normalizeRelease(
          entry.version,
          remote,
          releaseDocUrl(remote.changelog, entry.legacyDir),
          '',
        )
      } catch {
        return releaseFromIndex(entry)
      }
    }),
  )
  return settled.filter((item): item is NewsCardItem => item !== null)
}

// Ficha mínima de una versión tomada del índice, para cuando su news.json no
// se puede leer (el índice es el manifiesto: si el JSON falla, la versión
// sigue apareciendo con lo que el índice sabe de ella).
function releaseFromIndex(entry: ReleaseIndexEntry): NewsCardItem | null {
  if (entry.title === undefined || entry.title.trim() === '') {
    return null
  }
  const news: ReleaseNewsJson = {
    title: entry.title,
    type: entry.type ?? 'changes',
    body: '',
    date: entry.date ?? '',
    changelog: entry.changelog ?? '',
  }
  return normalizeRelease(entry.version, news, localReleaseDocUrl(news.changelog, entry.legacyDir), '')
}

// Lista las versiones disponibles. Prioriza el índice local (embebido o vite)
// y cae al bucket remoto si no hay ninguno. Si el índice declara un manifiesto
// heredado (`old`, ver News/README.md), sus versiones se suman al final.
async function fetchReleaseIndex(): Promise<ReleaseIndexEntry[]> {
  const localIndex = await readLocalNews('index.json')
  if (localIndex !== null) {
    return mergeLegacyIndex(JSON.parse(localIndex) as ReleasesIndex)
  }
  // Bucket: primero el manifiesto nuevo de la raíz (NEWS_INDEX_URL) y, si
  // aún no está subido, el índice clásico de Releases/ (sus entradas no traen
  // legacyDir y resuelven como siempre).
  try {
    const root = await fetch(NEWS_INDEX_URL, { cache: 'default' })
    if (root.ok) {
      return mergeLegacyIndex((await root.json()) as ReleasesIndex)
    }
    const response = await fetch(RELEASES_INDEX_URL, { cache: 'default' })
    if (!response.ok) {
      throw new Error(`respuesta ${response.status}`)
    }
    return (await response.json()).content ?? []
  } catch {
    throw new Error('sin índice de versiones')
  }
}

// Súmale a un manifiesto las versiones de su índice heredado (campo `old`).
// Cada entrada legacy recuerda la carpeta de su índice (`legacyDir`) para
// resolver local y remoto, y no se repite ninguna versión que el índice nuevo
// ya traiga. Índice heredado inalcanzable = se queda lo que haya.
async function mergeLegacyIndex(index: ReleasesIndex): Promise<ReleaseIndexEntry[]> {
  const entries: ReleaseIndexEntry[] = [...(index.content ?? [])]
  const legacyDir = indexDirOf(index.old)
  if (legacyDir === '') {
    return entries
  }
  if (index.old === undefined || index.old.trim() === '') {
    return entries
  }
  try {
    const legacyRaw = await readNewsFile(index.old)
    if (legacyRaw === null) {
      return entries
    }
    const legacy = JSON.parse(legacyRaw) as ReleasesIndex
    const seen = new Set(entries.map((entry) => entry.version))
    for (const oldEntry of legacy.content ?? []) {
      if (oldEntry.version === undefined || oldEntry.version === '' || seen.has(oldEntry.version)) {
        continue
      }
      seen.add(oldEntry.version)
      // La ruta se deja relativa a su propio índice (fetchReleaseFeed la
      // recolia con legacyDir al leer): así no se duplica el prefijo.
      entries.push({
        ...oldEntry,
        legacyDir,
      })
    }
  } catch {
    // Solo se registra la caída: el manifiesto nuevo manda.
  }
  return entries
}

// Las rutas de los news.json vienen con prefijo "News/..." (formato del bucket)
// o sin el (relativas a la carpeta). Se deja siempre relativa a News/, que es
// como las sirve el backend (path.Join("News", rel)) y vite (/news-local/).
function newsRelPath(rel: string): string {
  return rel
    .replace(/\\/g, '/')
    .replace(/^\.\//, '')
    .replace(/^\/+/, '')
    .replace(/^News\//i, '')
}

// Lee un archivo de News/ por backend (app real) o por vite (navegador dev).
// Nulo = no hay News/ local disponible.
async function readLocalNews(rel: string): Promise<string | null> {
  const clean = newsRelPath(rel)
  if (clean === '') {
    return null
  }
  try {
    const viaBackend = await readLocalNewsText(clean)
    if (viaBackend !== null) {
      return viaBackend
    }
    const response = await fetch(`${LOCAL_NEWS_BASE}${clean}`, { cache: 'default' })
    if (!response.ok) {
      return null
    }
    return await response.text()
  } catch {
    return null
  }
}

// Banner de una versión como data URL (para que la tarjeta lo pinte sin red).
// La ruta es relativa al news.json de su versión; vacío si no trae banner.
async function loadReleaseBanner(banner: string | undefined, newsPath: string): Promise<string> {
  const clean = (banner ?? '').trim()
  if (clean === '') {
    return ''
  }
  if (/^https?:\/\//i.test(clean) || clean.startsWith('data:')) {
    return clean
  }
  // El banner vive junto al news.json de su versión.
  const versionDir = newsRelPath(newsPath).replace(/\/[^/]+$/, '')
  const target = `${versionDir}/${newsRelPath(clean)}`
  try {
    const viaBackend = await readLocalNewsImage(target)
    if (viaBackend !== null) {
      return viaBackend
    }
    const response = await fetch(`${LOCAL_NEWS_BASE}${target}`, { cache: 'default' })
    if (!response.ok) {
      return ''
    }
    return URL.createObjectURL(await response.blob())
  } catch {
    return ''
  }
}

// Nota de parche completa tal como la sirve Mojang (HTML crudo en body).
interface PatchDocJson {
  body?: string
}

// Baja el changelog de una versión (javaPatchNotes/xxx.json) y devuelve su
// HTML saneado (sin scripts ni manejadores, listo para v-html).
export async function fetchPatchDoc(item: NewsCardItem): Promise<string> {
  if (item.contentPath === undefined || item.contentPath === '') {
    throw new Error('sin notas')
  }
  const response = await fetch(`${MOJANG_BASE_URL}/v2/${item.contentPath}`, { cache: 'default' })
  if (!response.ok) {
    throw new Error(`respuesta ${response.status}`)
  }
  const doc = (await response.json()) as PatchDocJson
  return sanitizeBodyHtml(doc.body ?? '')
}

// Sanea el HTML de Mojang (inventario real del feed: p, h1-h3, ul/li sin
// cerrar, img con src sin comillas, code, pre, blockquote, strong/em y a).
// Quita scripts, estilos, iframes y manejadores; absolutiza imágenes y les
// pone carga diferida; quita target para que solo mande el lector.
export function sanitizeBodyHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<iframe[\s\S]*?<\/iframe>/gi, '')
    .replace(/<(object|embed|form|input|button|video|link|meta)[\s>][\s\S]*?(?:<\/\1|\/>|>)/gi, '')
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/\starget\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/<img\b/gi, '<img loading="lazy"')
    .replace(/\ssrc\s*=\s*("|')?(\/v2\/[^"'\s>]+)\1?/gi, ' src="https://launchercontent.mojang.com$2"')
}

// Baja el changelog de una versión del launcher y devuelve el HTML listo para
// el lector. El changelog es siempre un Markdown: se renderiza con el render
// del dominio (Markdown.ts).
export async function fetchReleaseDoc(item: NewsCardItem): Promise<string> {
  if (item.changelogUrl === undefined || item.changelogUrl === '') {
    throw new Error('sin notas')
  }
  const local = item.changelogUrl.startsWith('local-news://')
  const raw = local
    ? await readLocalNews(item.changelogUrl.slice('local-news://'.length))
    : await (await fetch(item.changelogUrl, { cache: 'default' })).text()
  if (raw === null) {
    throw new Error('sin notas')
  }
  // Las imágenes del documento son relativas ("![Banner](./Banner.png)"): el
  // lector no tiene base, así que se pasan a data URI antes de renderizar.
  const dir = local
    ? newsRelPath(item.changelogUrl.slice('local-news://'.length)).replace(/\/[^/]+$/, '')
    : ''
  const markdown = dir === '' ? raw : await inlineLocalImages(raw, dir)
  return renderMarkdown(markdown, { baseUrl: local ? '' : item.changelogUrl })
}

// Sustituye por data URI las imágenes locales de un Markdown de News/.
// `dir` es la carpeta del documento dentro de News/ ("StepLauncher-2.6.0").
// Las http(s) y las data URI se dejan tal cual; si una imagen local no se
// puede leer, se quita la imagen entera para que no quede una referencia muerta.
async function inlineLocalImages(raw: string, dir: string): Promise<string> {
  if (dir === '') {
    return raw
  }
  const seen = new Set<string>()
  const matches = [...raw.matchAll(/!\[([^\]]*)\]\(([^)\s]+)\)/g)]
  let out = raw
  for (const match of matches) {
    const src = match[2] ?? ''
    if (/^(https?:|data:)/i.test(src) || seen.has(src)) {
      continue
    }
    seen.add(src)
    // "./Banner.png" dentro de "StepLauncher-2.6.0" -> "StepLauncher-2.6.0/Banner.png".
    const joined = `${dir}/${src}`
      .split('/')
      .filter((part, index) => part !== '' && part !== '.' && !(part === '..' && index === 0))
      .join('/')
    const rel = newsRelPath(joined)
    let dataUri = ''
    try {
      dataUri = (await readLocalNewsImage(rel)) ?? ''
    } catch {
      dataUri = ''
    }
    // Sin imagen legible se quita la imagen entera: un src vacío deja el
    // hueco y el alt roto en pantalla.
    if (dataUri === '') {
      out = out.replace(new RegExp(`!\\[[^\\]]*\\]\\(${escapeRegExp(src)}\\)`, 'g'), '')
      continue
    }
    out = out.split(`](${src})`).join(`](${dataUri})`)
  }
  return out
}

// Escapa una cadena para usarla dentro de una RegExp.
function escapeRegExp(raw: string): string {
  return raw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}
