// Lógica del detalle real de un mod conectado a Modrinth.
// Al abrir la ficha se consultan el proyecto (descripción, galería, licencia,
// enlaces) y sus versiones publicadas (changelog real, loaders, archivos).
// La descripción y los changelogs se convierten de Markdown a HTML saneado y
// los enlaces externos se abren en el navegador del sistema.
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { notify } from '@/Common/Components/Ui/Index'
import { useEscape } from '@/Common/Composables/Escape'
import {
  installModContent,
  installModpack,
  onBackendEvent,
  openExternalLink,
  saveModInfo,
  type BackendDownloadEvent,
} from '@/Common/NativeWails/Index'
import type { ScreenshotItem } from '@/Screenshots/Types'
import {
  fetchModrinthProject,
  fetchModrinthVersions,
  modrinthLoaderLabel,
  modrinthProjectUrl,
} from '../../Modrinth'
import { renderModrinthMarkdown, resolveModrinthUrl } from '../../Markdown'
import type { InstallProgress } from '../InstallModal/InstallModal'
import type {
  ModDetailTab,
  ModItem,
  ModProject,
  ModVersion,
  ModVersionFile,
  ModVersionType,
} from '../../Types'
import { MOD_CATEGORY_LABELS } from '../../Types'

// Metadatos de las pestañas (el orden manda en la topbar).
const TAB_META: { id: ModDetailTab; label: string }[] = [
  { id: 'description', label: 'Descripción' },
  { id: 'gallery', label: 'Galería' },
  { id: 'changelog', label: 'Historial de Cambios' },
  { id: 'versions', label: 'Versiones' },
]

// Entradas por página en Historial y Versiones.
const CHANGELOG_PAGE_SIZE = 4
const VERSIONS_PAGE_SIZE = 6

// Una fila de la ficha lateral.
interface ModFact {
  label: string
  value: string
}

// Un enlace externo del proyecto.
interface ModLink {
  label: string
  url: string
}

// Entrada del historial ya convertida a HTML seguro.
type ModChangelogEntry = ModVersion & { html: string }

// Textos de entorno que devuelve Modrinth.
const ENVIRONMENT_LABELS: Record<string, string> = {
  required: 'Obligatorio',
  optional: 'Opcional',
  unsupported: 'No compatible',
  unknown: 'Desconocido',
}

// Formato de fecha corto en español.
const dateFormatter = new Intl.DateTimeFormat('es-ES', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
})

// Formato de contador completo y compacto en español.
const fullCountFormatter = new Intl.NumberFormat('es-ES')
const compactCountFormatter = new Intl.NumberFormat('es-ES', {
  notation: 'compact',
  maximumFractionDigits: 1,
})

// Props del detalle.
export interface ModDetailProps {
  mod: ModItem
}

// Fecha legible (vacío o inválido = guion).
function formatDate(value: string): string {
  if (value.trim() === '') return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return dateFormatter.format(date)
}

// Fecha completa con número de descargas y seguidores.
function formatFullCount(value: number): string {
  return fullCountFormatter.format(value)
}

// Contador compacto para la cabecera.
function formatCompactCount(value: number): string {
  return compactCountFormatter.format(value)
}

// Tamaño de archivo legible.
function formatBytes(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '—'
  if (value < 1024) return `${value} B`
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(0)} KB`
  return `${(value / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`
}

// Etiqueta del canal de una versión.
function versionTypeLabel(type: ModVersionType): string {
  if (type === 'beta') return 'Beta'
  if (type === 'alpha') return 'Alfa'
  return 'Estable'
}

// Etiqueta del entorno requerido.
function environmentLabel(value: string): string {
  return ENVIRONMENT_LABELS[value] ?? (value.trim() !== '' ? value : 'Desconocido')
}

// Un error de petición cancelada no debe pintar el aviso de fallo.
function isAbortError(cause: unknown): boolean {
  return (cause as { name?: string } | null)?.name === 'AbortError'
}

// Crea el estado del detalle de un mod.

// Indica si una versión de Minecraft es un snapshot / prerelease.
function isMinecraftSnapshot(value: string): boolean {
  const normalized = value.trim().toLowerCase()
  if (normalized === '') return false
  if (normalized.includes('snapshot')) return true
  if (/\d+w\d+/i.test(normalized)) return true
  if (/(^|-)(pre|rc)\d*/i.test(normalized)) return true
  // El resto: si no parece una versión estable X.Y(.Z), asumir snapshot.
  if (!/^\d+\.\d+(\.\d+)?$/.test(normalized)) return true
  return false
}
export function useModDetail(props: ModDetailProps, emitBack: () => void) {
  const tab = ref<ModDetailTab>('description')

  // Modrinth es el único catálogo activo (CurseForge está en "Próximamente").
  const providerLabel = 'Modrinth'

  // Paginación propia del historial y de las versiones.
  const changelogPage = ref<number>(1)
  const versionsPage = ref<number>(1)

  // Filtros del apartado de versiones.
  const versionQuery = ref<string>('')
  const versionGameVersion = ref<string>('all')
  const versionLoader = ref<string>('all')
  const versionTypeFilter = ref<string>('all')
  const versionPageSize = ref<string>('6')
  // Incluye versiones de Minecraft de tipo snapshot en el selector.
  const versionShowSnapshots = ref<boolean>(false)
  // Opciones disponibles de cada filtro (se rellenan al cargar la ficha).
  const VERSION_PAGE_SIZE_OPTIONS = ['6', '12', '24', '50']

  // Filtros del apartado de historial de cambios.
  const changelogQuery = ref<string>('')
  const changelogGameVersion = ref<string>('all')
  const changelogLoader = ref<string>('all')
  const changelogTypeFilter = ref<string>('all')
  const changelogPageSize = ref<string>('4')
  const changelogShowSnapshots = ref<boolean>(false)
  const CHANGELOG_PAGE_SIZE_OPTIONS = ['4', '8', '16']

  // Ficha y versiones reales (nulas mientras llegan).
  const project = ref<ModProject | null>(null)
  const versions = ref<ModVersion[]>([])
  const loading = ref<boolean>(true)
  const error = ref<string>('')
  const versionsError = ref<string>('')

  // Control de peticiones: al desmontar o recargar se cancela lo anterior.
  let loadSerial = 0
  let controller: AbortController | null = null

  // Carga la ficha y las versiones en paralelo. Si una de las dos falla, la
  // otra sigue visible: la ficha no se cae por un changelog inaccesible.
  async function loadDetail(): Promise<void> {
    const serial = ++loadSerial
    controller?.abort()
    const currentController = new AbortController()
    controller = currentController
    loading.value = true
    error.value = ''
    versionsError.value = ''

    const [projectResult, versionsResult] = await Promise.allSettled([
      fetchModrinthProject(props.mod.id, currentController.signal),
      fetchModrinthVersions(props.mod.id, currentController.signal),
    ])
    if (serial !== loadSerial) return

    if (projectResult.status === 'fulfilled') {
      project.value = projectResult.value
    } else if (!isAbortError(projectResult.reason)) {
      error.value = `No se pudo cargar la ficha del mod desde ${providerLabel}. Revisa tu conexión e inténtalo de nuevo.`
    }

    if (versionsResult.status === 'fulfilled') {
      versions.value = versionsResult.value
    } else if (!isAbortError(versionsResult.reason)) {
      versionsError.value = `No se pudieron cargar las versiones de este mod en ${providerLabel}.`
    }

    loading.value = false
  }

  // Al cambiar de mod se recarga todo (el componente se reutiliza si el padre
  // mantiene la misma instancia).
  watch(
    [() => props.mod.id],
    () => {
      project.value = null
      versions.value = []
      tab.value = 'description'
      changelogPage.value = 1
      versionsPage.value = 1
      versionQuery.value = ''
      versionGameVersion.value = 'all'
      versionLoader.value = 'all'
      versionTypeFilter.value = 'all'
      versionPageSize.value = '6'
      versionShowSnapshots.value = false
      changelogQuery.value = ''
      changelogGameVersion.value = 'all'
      changelogLoader.value = 'all'
      changelogTypeFilter.value = 'all'
      changelogPageSize.value = '4'
      changelogShowSnapshots.value = false
      void loadDetail()
    },
    { immediate: true },
  )

  onUnmounted(() => {
    controller?.abort()
  })

  // Título, icono y resumen visibles desde el primer instante con los datos de
  // la búsqueda; se completan cuando llega la ficha.
  const projectTitle = computed<string>(() => project.value?.title ?? props.mod.title)
  const projectIcon = computed<string>(() => project.value?.iconUrl ?? props.mod.iconUrl)
  const projectInitial = computed<string>(() => projectTitle.value.charAt(0).toUpperCase())
  const projectSummary = computed<string>(() => project.value?.summary ?? props.mod.summary)

  // Subtítulo de la cabecera (autor + cifras reales).
  const subtitleLabel = computed<string>(() => {
    const downloads = project.value?.downloads ?? props.mod.downloads
    const followers = project.value?.followers ?? props.mod.likes
    return `por ${props.mod.author} · ${formatCompactCount(downloads)} descargas · ${formatCompactCount(followers)} seguidores`
  })

  // Descripción larga lista para pintar.
  const descriptionHtml = computed<string>(() => {
    const body = project.value?.body.trim() ?? ''
    if (body === '') return renderModrinthMarkdown(projectSummary.value)
    return renderModrinthMarkdown(body)
  })

  // Fecha de actualización de la ficha.
  const updatedLabel = computed<string>(() => {
    if (project.value === null) return ''
    return formatDate(project.value.updated)
  })

  // Ficha lateral con las cifras principales.
  const facts = computed<ModFact[]>(() => {
    if (project.value === null) return []
    return [
      { label: 'Descargas', value: formatFullCount(project.value.downloads) },
      { label: 'Seguidores', value: formatFullCount(project.value.followers) },
      { label: 'Publicado', value: formatDate(project.value.published) },
      { label: 'Actualizado', value: formatDate(project.value.updated) },
      { label: 'Licencia', value: project.value.licenseName !== '' ? project.value.licenseName : 'Sin licencia' },
    ]
  })

  // Enlaces externos del proyecto, sin duplicados.
  const links = computed<ModLink[]>(() => {
    const found = project.value
    if (found === null) return []
    const result: ModLink[] = []
    const add = (label: string, url: string): void => {
      if (url.trim() === '') return
      if (result.some((link) => link.url === url)) return
      result.push({ label, url })
    }
    add('Código fuente', found.sourceUrl)
    add('Incidencias', found.issuesUrl)
    add('Wiki', found.wikiUrl)
    add('Discord', found.discordUrl)
    add('Licencia', found.licenseUrl)
    for (const donation of found.donationUrls) {
      add(donation.platform, donation.url)
    }
    return result
  })

  // Versiones de Minecraft compatibles (las ocho más nuevas + resto).
  const gameVersionsLabel = computed<string>(() => {
    const all = project.value?.gameVersions ?? []
    if (all.length === 0) return '—'
    const visible = all.slice(-8).reverse()
    const extra = all.length - visible.length
    return extra > 0 ? `${visible.join(', ')} +${extra} más` : visible.join(', ')
  })

  // Entorno cliente/servidor de la ficha.
  const environmentText = computed<string>(() => {
    if (project.value === null) return '—'
    const client = project.value.clientSide.trim()
    const server = project.value.serverSide.trim()
    if (client === '' && server === '') return '—'
    return `Cliente: ${environmentLabel(client)} · Servidor: ${environmentLabel(server)}`
  })

  // Categorías propias de Modrinth (optimización, decoración…).
  const categories = computed<string[]>(() => project.value?.categories ?? [])

  // Versiones con changelog visible para el historial.
  const changelogEntries = computed<ModVersion[]>(() =>
    versions.value.filter((version) => version.changelog.trim() !== ''),
  )

  // Pestañas con sus recuentos reales (para pintar badges). Se ocultan las
  // secciones que no aplican al proyecto (sin galería, sin changelog, sin
  // versiones) salvo mientras carga la ficha.
  const tabs = computed(() => {
    const meta = TAB_META.filter((item) => {
      if (item.id === 'description') return true
      if (loading.value) return true
      if (item.id === 'gallery') {
        return (project.value?.gallery.length ?? 0) > 0
      }
      if (item.id === 'changelog') return changelogEntries.value.length > 0
      if (item.id === 'versions') return versions.value.length > 0 || versionsError.value !== ''
      return true
    })
    return meta.map((item) => {
      if (item.id === 'gallery') return { ...item, count: project.value?.gallery.length ?? 0 }
      if (item.id === 'versions') return { ...item, count: versions.value.length }
      if (item.id === 'changelog') return { ...item, count: changelogEntries.value.length }
      return { ...item, count: 0 }
    })
  })

  // Al cambiar de pestaña, ambas listas vuelven a su primera página.
  watch(tab, () => {
    changelogPage.value = 1
    versionsPage.value = 1
  })

  // Página legible de una lista (recortada al total real).
  function clampPage(page: number, total: number): number {
    if (!Number.isFinite(page)) return 1
    return Math.min(Math.max(1, Math.round(page)), Math.max(1, total))
  }

  const changelogPageSizeNumber = computed<number>(() => {
    const parsed = Number(changelogPageSize.value)
    if (!Number.isFinite(parsed)) return CHANGELOG_PAGE_SIZE
    return Math.max(1, Math.round(parsed))
  })

  const filteredChangelogVersions = computed<ModVersion[]>(() => {
    const query = changelogQuery.value.trim().toLowerCase()
    return changelogEntries.value.filter((version) => {
      if (!changelogShowSnapshots.value) {
        const hasStableTarget = version.gameVersions.some(
          (gameVersion) => !isMinecraftSnapshot(gameVersion),
        )
        if (version.gameVersions.length > 0 && !hasStableTarget) {
          return false
        }
      }
      if (changelogGameVersion.value !== 'all' && !version.gameVersions.includes(changelogGameVersion.value)) {
        return false
      }
      if (changelogLoader.value !== 'all' && !version.loaders.includes(changelogLoader.value)) {
        return false
      }
      if (changelogTypeFilter.value !== 'all' && version.versionType !== changelogTypeFilter.value) {
        return false
      }
      if (query === '') return true
      return (
        version.name.toLowerCase().includes(query) ||
        version.versionNumber.toLowerCase().includes(query)
      )
    })
  })

  const changelogTotalPages = computed<number>(() => {
    if (filteredChangelogVersions.value.length === 0) return 1
    return Math.max(1, Math.ceil(filteredChangelogVersions.value.length / changelogPageSizeNumber.value))
  })

  // Entradas del historial de la página en curso, ya saneadas.
  const pagedChangelog = computed<ModChangelogEntry[]>(() => {
    const start = (changelogPage.value - 1) * changelogPageSizeNumber.value
    return filteredChangelogVersions.value
      .slice(start, start + changelogPageSizeNumber.value)
      .map((version) => ({
        ...version,
        html: renderModrinthMarkdown(version.changelog),
      }))
  })

  // Al cambiar de filtro se vuelve a la primera página.
  watch([changelogQuery, changelogGameVersion, changelogLoader, changelogTypeFilter, changelogPageSize, changelogShowSnapshots], () => {
    changelogPage.value = 1
  })

  // Opciones legibles de los filtros de versiones.
  const versionGameVersionOptions = computed<{ value: string; label: string }[]>(() => [
    { value: 'all', label: 'Todas las versiones de Minecraft' },
    ...availableVersionGameVersions.value.map((gameVersion) => ({
      value: gameVersion,
      label: gameVersion,
    })),
  ])

  const versionLoaderOptions = computed<{ value: string; label: string }[]>(() => [
    { value: 'all', label: 'Todos los loaders' },
    ...availableVersionLoaders.value.map((loader) => ({
      value: loader,
      label: modrinthLoaderLabel(loader),
    })),
  ])

  const versionTypeOptions: { value: string; label: string }[] = [
    { value: 'all', label: 'Todos los canales' },
    { value: 'release', label: 'Estable' },
    { value: 'beta', label: 'Beta' },
    { value: 'alpha', label: 'Alfa' },
  ]

  // Opciones legibles de los filtros del historial.
  const changelogGameVersionOptions = computed<{ value: string; label: string }[]>(() => [
    { value: 'all', label: 'Todas las versiones de Minecraft' },
    ...availableChangelogGameVersions.value.map((gameVersion) => ({
      value: gameVersion,
      label: gameVersion,
    })),
  ])

  const changelogLoaderOptions = computed<{ value: string; label: string }[]>(() => [
    { value: 'all', label: 'Todos los loaders' },
    ...availableChangelogLoaders.value.map((loader) => ({
      value: loader,
      label: modrinthLoaderLabel(loader),
    })),
  ])

  const changelogTypeOptions: { value: string; label: string }[] = [
    { value: 'all', label: 'Todos los canales' },
    { value: 'release', label: 'Estable' },
    { value: 'beta', label: 'Beta' },
    { value: 'alpha', label: 'Alfa' },
  ]

  const changelogPageSizeOptions = CHANGELOG_PAGE_SIZE_OPTIONS.map((value) => ({
    value,
    label: `${value} por página`,
  }))

  const versionPageSizeOptions = VERSION_PAGE_SIZE_OPTIONS.map((value) => ({
    value,
    label: `${value} por página`,
  }))

  const availableVersionGameVersions = computed<string[]>(() => {
    const set = new Set<string>()
    for (const version of versions.value) {
      for (const gameVersion of version.gameVersions) set.add(gameVersion)
    }
    const filtered = [...set].filter(
      (gameVersion) => versionShowSnapshots.value || !isMinecraftSnapshot(gameVersion),
    )
    // Orden descendente: las versiones más nuevas primero.
    return filtered.sort((a, b) => (a < b ? 1 : a > b ? -1 : 0))
  })

  const availableVersionLoaders = computed<string[]>(() => {
    const set = new Set<string>()
    for (const version of versions.value) {
      for (const loader of version.loaders) set.add(loader)
    }
    return [...set].sort()
  })

  // Disponibles para el filtro del historial (solo versiones con changelog).
  const availableChangelogGameVersions = computed<string[]>(() => {
    const set = new Set<string>()
    for (const version of changelogEntries.value) {
      for (const gameVersion of version.gameVersions) set.add(gameVersion)
    }
    const filtered = [...set].filter(
      (gameVersion) => changelogShowSnapshots.value || !isMinecraftSnapshot(gameVersion),
    )
    return filtered.sort((a, b) => (a < b ? 1 : a > b ? -1 : 0))
  })

  const availableChangelogLoaders = computed<string[]>(() => {
    const set = new Set<string>()
    for (const version of changelogEntries.value) {
      for (const loader of version.loaders) set.add(loader)
    }
    return [...set].sort()
  })

  // Versiones filtradas según búsqueda, versión de Minecraft, loader y canal.
  const filteredVersions = computed<ModVersion[]>(() => {
    const query = versionQuery.value.trim().toLowerCase()
    return versions.value.filter((version) => {
      // Si no se permiten snapshots, se descartan las versiones cuyo único
      // objetivo de Minecraft son snapshots.
      if (!versionShowSnapshots.value) {
        const hasStableTarget = version.gameVersions.some(
          (gameVersion) => !isMinecraftSnapshot(gameVersion),
        )
        if (version.gameVersions.length > 0 && !hasStableTarget) {
          return false
        }
      }
      if (versionGameVersion.value !== 'all' && !version.gameVersions.includes(versionGameVersion.value)) {
        return false
      }
      if (versionLoader.value !== 'all' && !version.loaders.includes(versionLoader.value)) {
        return false
      }
      if (versionTypeFilter.value !== 'all' && version.versionType !== versionTypeFilter.value) {
        return false
      }
      if (query === '') return true
      return (
        version.name.toLowerCase().includes(query) ||
        version.versionNumber.toLowerCase().includes(query)
      )
    })
  })

  const versionPageSizeNumber = computed<number>(() => {
    const parsed = Number(versionPageSize.value)
    if (!Number.isFinite(parsed)) return VERSIONS_PAGE_SIZE
    return Math.max(1, Math.round(parsed))
  })

  const versionsTotalPages = computed<number>(() => {
    if (filteredVersions.value.length === 0) return 1
    return Math.max(1, Math.ceil(filteredVersions.value.length / versionPageSizeNumber.value))
  })

  const pagedVersions = computed<ModVersion[]>(() => {
    const start = (versionsPage.value - 1) * versionPageSizeNumber.value
    return filteredVersions.value.slice(start, start + versionPageSizeNumber.value)
  })

  // Al cambiar de filtro se vuelve a la primera página.
  watch([versionQuery, versionGameVersion, versionLoader, versionTypeFilter, versionPageSize, versionShowSnapshots], () => {
    versionsPage.value = 1
  })

  function setChangelogPage(page: number): void {
    changelogPage.value = clampPage(page, changelogTotalPages.value)
  }

  function setVersionsPage(page: number): void {
    versionsPage.value = clampPage(page, versionsTotalPages.value)
  }

  function changelogPrev(): void {
    setChangelogPage(changelogPage.value - 1)
  }

  function changelogNext(): void {
    setChangelogPage(changelogPage.value + 1)
  }

  function versionsPrev(): void {
    setVersionsPage(versionsPage.value - 1)
  }

  function versionsNext(): void {
    setVersionsPage(versionsPage.value + 1)
  }

  // Galería real del proyecto normalizada como capturas del visor compartido.
  const galleryItems = computed<ScreenshotItem[]>(() =>
    (project.value?.gallery ?? []).map((image, index) => ({
      id: image.id,
      name: image.title !== '' ? image.title : `Vista ${index + 1}`,
      // Las imágenes remotas no viven en la carpeta de capturas del launcher.
      path: '',
      size: 0,
      time: image.created,
    })),
  )

  // Miniaturas y tamaño completo de la galería (id → URL).
  const galleryStaticImages = computed<Record<string, string>>(() => {
    const map: Record<string, string> = {}
    for (const image of project.value?.gallery ?? []) {
      map[image.id] = image.thumbnailUrl
    }
    return map
  })
  const galleryStaticFullImages = computed<Record<string, string>>(() => {
    const map: Record<string, string> = {}
    for (const image of project.value?.gallery ?? []) {
      map[image.id] = image.fullUrl
    }
    return map
  })

  const tabIndex = computed<number>(() => tabs.value.findIndex((meta) => meta.id === tab.value))
  const tabCount = computed<number>(() => tabs.value.length)

  // Posición y ancho del indicador deslizante de las pestañas.
  const indicatorStyle = computed<Record<string, string>>(() => ({
    width: `calc(100% / ${Math.max(1, tabCount.value)})`,
    transform: `translateX(${Math.max(0, tabIndex.value) * 100}%)`,
  }))

  // Etiqueta legible de la categoría del contenido.
  const categoryLabel = computed<string>(() => MOD_CATEGORY_LABELS[props.mod.category])

  // Cambia de pestaña.
  function selectTab(next: ModDetailTab): void {
    tab.value = next
  }

  // Vuelve al listado del navegador.
  function requestBack(): void {
    // Con un modpack instalándose el modal bloquea la salida.
    if (installProgress.value?.state === 'working') {
      return
    }
    emitBack()
  }

  // Datos mínimos del proyecto cuando la ficha aún no ha llegado.
  function projectIdentity(): Pick<ModProject, 'id' | 'slug' | 'category'> {
    return project.value ?? {
      id: props.mod.id,
      slug: props.mod.slug,
      category: props.mod.category,
    }
  }

  // URL pública del proyecto en su proveedor.
  function projectUrl(): string {
    return modrinthProjectUrl(projectIdentity())
  }

  // Abre la ficha del proyecto en el navegador.
  function openProject(): void {
    void openExternalLink(projectUrl())
  }

  // Abre una versión concreta en su proveedor.
  function openVersion(version: ModVersion): void {
    const url = `${projectUrl()}/version/${encodeURIComponent(version.versionNumber)}`
    void openExternalLink(url)
  }

  // Abre un enlace externo del proyecto.
  function openLink(url: string): void {
    void openExternalLink(url)
  }

  // Archivo principal de una versión (o el primero disponible).
  function primaryFile(version: ModVersion) {
    return version.files.find((file) => file.primary) ?? version.files[0] ?? null
  }

  // Hay algún archivo descargable en la versión.
  function hasDownload(version: ModVersion): boolean {
    return primaryFile(version) !== null
  }

  // Resumen del archivo descargable de una versión.
  function fileLabel(version: ModVersion): string {
    const file = primaryFile(version)
    if (file === null) return 'Sin archivos descargables'
    const name = file.filename !== '' ? file.filename : 'Archivo de la versión'
    return `${name} · ${formatBytes(file.size)}`
  }

  // Resumen de las versiones de Minecraft de una versión publicada.
  function gameVersionsSummary(values: string[]): string {
    if (values.length === 0) return '—'
    if (values.length <= 3) return values.join(', ')
    return `${values.slice(0, 3).join(', ')} +${values.length - 3}`
  }

  // Archivo principal de la versión, con su URL ya resuelta.
  function resolvePrimaryFile(version: ModVersion): ModVersionFile | null {
    return primaryFile(version)
  }

  // Abre la descarga del archivo principal en el navegador.
  async function downloadVersion(version: ModVersion): Promise<void> {
    if (primaryFile(version) === null) {
      notify({
        type: 'warning',
        title: 'Sin archivo',
        message: `Esta versión no tiene archivos descargables en ${providerLabel}.`,
      })
      return
    }
    const file = resolvePrimaryFile(version)
    if (file !== null) {
      void openExternalLink(file.url)
    }
  }

  // Convierte la categoría del panel al project_type que espera el backend.
  function projectTypeForCategory(category: string): string {
    switch (category) {
      case 'shaders': return 'shader'
      case 'modpacks': return 'modpack'
      case 'resourcepacks': return 'resourcepack'
      default: return 'mod'
    }
  }

  // Instala la versión elegida (archivo principal) en el destino seleccionado.
  // La descarga real se ejecuta en el backend; en los modpacks el mismo modal
  // pasa a mostrar el progreso de la sesión (eventos modpack_*), mientras que
  // el resto de contenido solo anuncia el inicio.
  async function performInstall(
    version: ModVersion,
    payload: { destination: 'global' | 'instance' | 'new'; instance: string; instanceName: string },
  ): Promise<void> {
    const file = resolvePrimaryFile(version)
    if (file === null) {
      if (primaryFile(version) === null) {
        notify({
          type: 'warning',
          title: 'Sin archivo',
          message: `Esta versión no tiene archivos descargables en ${providerLabel}.`,
        })
      }
      installProgress.value = null
      return
    }
    const loader = version.loaders[0] ?? project.value?.loaders[0] ?? ''
    const fileName = file.filename !== '' ? file.filename : `${props.mod.slug}-${version.versionNumber}`
    const isModpack = props.mod.category === 'modpacks'
    if (isModpack) {
      // El modal sigue abierto y cambia de la elección de destino al progreso.
      installProgress.value = {
        state: 'working',
        title: projectTitle.value,
        message: 'Preparando la instalación del modpack…',
        phase: 'resolving',
        progress: 0,
        total: 1,
        instance: payload.destination === 'new' ? payload.instanceName : payload.instance,
        error: '',
      }
    }
    try {
      let result: { sessionId: string; status: string }
      if (isModpack) {
        result = await installModpack({
          title: projectTitle.value,
          fileUrl: file.url,
          fileName,
          fileSize: file.size,
          hashSha1: file.sha1,
          hashSha512: file.sha512,
          destination: payload.destination,
          instance: payload.instance,
          instanceName: payload.instanceName,
          iconUrl: projectIcon.value,
        })
      } else {
        const destination = payload.destination === 'new' ? 'global' : payload.destination
        result = await installModContent({
          projectType: projectTypeForCategory(props.mod.category),
          title: projectTitle.value,
          fileUrl: file.url,
          fileName,
          fileSize: file.size,
          hashSha1: file.sha1,
          hashSha512: file.sha512,
          iconUrl: projectIcon.value,
          projectId: project.value?.id ?? props.mod.id,
          slug: project.value?.slug ?? props.mod.slug,
          description: project.value?.summary ?? props.mod.summary,
          categories: project.value?.categories ?? [],
          modrinthLoader: loader,
          modrinthVersion: version.versionNumber,
          destination,
          instance: payload.instance,
        })
      }

      void saveModInfo({
        projectId: project.value?.id ?? props.mod.id,
        slug: project.value?.slug ?? props.mod.slug,
        title: projectTitle.value,
        summary: project.value?.summary ?? props.mod.summary,
        body: project.value?.body ?? '',
        category: props.mod.category,
        type: project.value?.category ?? props.mod.category,
        loaders: project.value?.loaders ?? [loader],
        gameVersions: project.value?.gameVersions ?? [props.mod.version],
        categories: project.value?.categories ?? [],
        downloads: project.value?.downloads ?? props.mod.downloads,
        followers: project.value?.followers ?? props.mod.likes,
        licenseName: project.value?.licenseName ?? '',
        licenseUrl: project.value?.licenseUrl ?? '',
        published: project.value?.published ?? '',
        updated: project.value?.updated ?? '',
        clientSide: project.value?.clientSide ?? '',
        serverSide: project.value?.serverSide ?? '',
        sourceUrl: project.value?.sourceUrl ?? '',
        issuesUrl: project.value?.issuesUrl ?? '',
        wikiUrl: project.value?.wikiUrl ?? '',
        discordUrl: project.value?.discordUrl ?? '',
        modrinthLoader: loader,
        modrinthVersion: version.versionNumber,
        iconUrl: projectIcon.value,
        gallery: (project.value?.gallery ?? []).map((image) => ({
          title: image.title,
          description: image.description,
          featured: image.featured,
          created: image.created,
          url: image.fullUrl,
        })),
      })

      if (isModpack) {
        if (result.sessionId !== '') {
          installSession.value = result.sessionId
        } else {
          installProgress.value = {
            state: 'error',
            title: projectTitle.value,
            message: 'No se pudo iniciar la instalación del modpack.',
            phase: 'error',
            progress: 0,
            total: 1,
            instance: payload.destination === 'new' ? payload.instanceName : payload.instance,
            error: 'El backend no está disponible para instalar.',
          }
        }
        return
      }

      if (result.sessionId !== '') {
        notify({
          type: 'success',
          title: 'Instalación iniciada',
          message: `«${props.mod.title}» se está instalando (${result.sessionId}).`,
        })
      } else {
        notify({
          type: 'warning',
          title: 'Sin conexión',
          message: 'El backend no está disponible para instalar.',
        })
      }
    } catch (error) {
      if (isModpack) {
        installProgress.value = {
          state: 'error',
          title: projectTitle.value,
          message: 'No se pudo instalar el modpack.',
          phase: 'error',
          progress: 0,
          total: 1,
          instance: payload.destination === 'new' ? payload.instanceName : payload.instance,
          error: String(error),
        }
        return
      }
      notify({
        type: 'danger',
        title: 'No se pudo instalar',
        message: String(error),
      })
    }
  }

  // Modal de instalación: destino primero y, en modpacks, progreso real después.
  const installModalOpen = ref<boolean>(false)
  const installingVersion = ref<ModVersion | null>(null)
  const installProgress = ref<InstallProgress | null>(null)
  // Sesión del backend que corresponde a la instalación abierta en el modal.
  const installSession = ref<string>('')

  // Sigue los eventos modpack_* de la sesión que abrió este detalle y los
  // vuelca en el progreso del modal (fase, mensaje, porcentaje e instancia).
  function handleModpackEvent(event: BackendDownloadEvent): void {
    if (!event.type.startsWith('modpack_')) {
      return
    }
    if (installSession.value === '' || event.id !== installSession.value) {
      return
    }
    const data = event.data
    const readString = (key: string): string =>
      typeof data[key] === 'string' ? (data[key] as string) : ''
    const readNumber = (key: string): number =>
      typeof data[key] === 'number' ? (data[key] as number) : 0

    const phase = readString('phase')
    const instance = readString('instance')
    const message = readString('message')
    const progress = readNumber('progress')
    const total = readNumber('total')
    const title = installProgress.value?.title ?? projectTitle.value

    if (event.type === 'modpack_installed') {
      const done = total > 1 ? total : 1
      // El backend usa Message para avisos no fatales (p. ej. loader ausente).
      installProgress.value = {
        state: 'done',
        title,
        message: message !== '' ? message : 'Modpack instalado correctamente.',
        phase: 'installed',
        progress: done,
        total: done,
        instance,
        error: '',
      }
      notify({
        type: message !== '' ? 'warning' : 'success',
        title: message !== '' ? 'Modpack instalado con avisos' : 'Modpack instalado',
        message:
          instance !== ''
            ? `«${title}» se instaló en «${instance}».`
            : `«${title}» se instaló correctamente.`,
      })
      return
    }

    if (event.type === 'modpack_error') {
      const reason = readString('error')
      installProgress.value = {
        state: 'error',
        title,
        message: 'No se pudo instalar el modpack.',
        phase: 'error',
        progress,
        total,
        instance,
        error: reason !== '' ? reason : message !== '' ? message : 'Error desconocido del backend.',
      }
      return
    }

    installProgress.value = {
      state: 'working',
      title,
      message: message !== '' ? message : 'Trabajando…',
      phase,
      progress,
      total,
      instance,
      error: '',
    }
  }

  let stopBackendEvents: (() => void) | null = null
  onMounted(() => {
    stopBackendEvents = onBackendEvent(handleModpackEvent)
  })
  onUnmounted(() => {
    stopBackendEvents?.()
  })

  function openInstall(version: ModVersion): void {
    installingVersion.value = version
    installProgress.value = null
    installSession.value = ''
    installModalOpen.value = true
  }

  function closeInstall(): void {
    installModalOpen.value = false
    installingVersion.value = null
    installProgress.value = null
    installSession.value = ''
  }

  function onInstallConfirm(payload: { destination: 'global' | 'instance' | 'new'; instance: string; instanceName: string }): void {
    const version = installingVersion.value
    if (version === null) {
      return
    }
    const isModpack = props.mod.category === 'modpacks'
    // Fuera de los modpacks el modal se cierra y el aviso llega por toast; en
    // modpacks se queda abierto enseñando el progreso de la instalación.
    if (!isModpack) {
      closeInstall()
    }
    void performInstall(version, payload)
  }

  // Avisos de progreso real se emiten por el backend; aquí solo queda el arranque.

  // Intercepta los enlaces del Markdown y los abre fuera del WebView.
  function onMarkdownClick(event: MouseEvent): void {
    const target = event.target
    if (!(target instanceof Element)) return
    const anchor = target.closest('a')
    if (!(anchor instanceof HTMLAnchorElement)) return
    const href = anchor.getAttribute('href') ?? ''
    const url = resolveLink(href)
    if (url === '') return
    event.preventDefault()
    void openExternalLink(url)
  }

  // Resuelve un enlace del documento contra el sitio del proveedor.
  function resolveLink(href: string): string {
    return resolveModrinthUrl(href)
  }

  // Reintenta la carga de la ficha y de las versiones.
  function retry(): void {
    void loadDetail()
  }

  // Cierre por Escape.
  useEscape(requestBack)

  return {
    tab,
    tabs,
    tabIndex,
    tabCount,
    selectTab,
    project,
    projectTitle,
    projectIcon,
    projectInitial,
    projectSummary,
    subtitleLabel,
    descriptionHtml,
    updatedLabel,
    facts,
    links,
    categories,
    gameVersionsLabel,
    environmentText,
    loading,
    error,
    versionsError,
    retry,
    galleryItems,
    galleryStaticImages,
    galleryStaticFullImages,
    changelogEntries,
    pagedChangelog,
    providerLabel,
    changelogPage,
    changelogTotalPages,
    setChangelogPage,
    changelogPrev,
    changelogNext,
    pagedVersions,
    versionsPage,
    versionsTotalPages,
    setVersionsPage,
    versionsPrev,
    versionsNext,
    versions,
    filteredVersions,
    versionQuery,
    versionGameVersion,
    versionLoader,
    versionTypeFilter,
    versionPageSize,
    versionShowSnapshots,
    availableVersionGameVersions,
    availableVersionLoaders,
    versionGameVersionOptions,
    versionLoaderOptions,
    versionTypeOptions,
    versionPageSizeOptions,
    VERSION_PAGE_SIZE_OPTIONS,
    filteredChangelogVersions,
    changelogQuery,
    changelogGameVersion,
    changelogLoader,
    changelogTypeFilter,
    changelogPageSize,
    changelogShowSnapshots,
    availableChangelogGameVersions,
    availableChangelogLoaders,
    changelogGameVersionOptions,
    changelogLoaderOptions,
    changelogTypeOptions,
    changelogPageSizeOptions,
    CHANGELOG_PAGE_SIZE_OPTIONS,
    formatDate,
    formatFullCount,
    versionTypeLabel,
    loaderLabel: modrinthLoaderLabel,
    gameVersionsSummary,
    fileLabel,
    hasDownload,
    downloadVersion,
    openInstall,
    closeInstall,
    installModalOpen,
    installProgress,
    onInstallConfirm,
    openVersion,
    openProject,
    openLink,
    onMarkdownClick,
    requestBack,
    categoryLabel,
    indicatorStyle,
  }
}
