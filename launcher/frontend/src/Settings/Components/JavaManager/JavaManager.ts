// Lógica del gestor de Javas del launcher. El panel se organiza en dos
// pestañas: los Javas ya descargados (se pueden usar, abrir o eliminar) y la
// descarga de una compilación nueva desde los proveedores soportados
// (Mojang, Adoptium y Azul Zulu). Antes de descargar nada se muestran las
// especificaciones de la compilación para que el usuario confirme.
//
// La descarga vive en el estado compartido de Common para que el widget del
// menú principal siga mostrando el progreso cuando este panel se cierra.
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { notify } from '@/Common/Components/Ui/Index'
import type { UiSelectOption } from '@/Common/Components/Ui/UiSelect/UiSelect'
import { isOffline } from '@/Common/Composables/Connectivity'
import {
  getJavaPlatform,
  listJavaProviders,
  listJavaReleases,
  openExternalLink,
  openJavaFolder,
  removeJavaInstall,
} from '@/Common/NativeWails/Index'
import type {
  JavaInstallation,
  JavaPlatformInfo,
  JavaProviderInfo,
  JavaRelease,
} from '@/Common/NativeWails/Index'
import {
  cancelJavaDownload,
  dismissJavaDownload,
  javaDownload,
  javaDownloadPercent,
  javaDownloadRunning,
  javaDownloadIndeterminate,
  javaInstalls,
  loadJavaInstalls,
  onJavaInstallFinished,
  startJavaDownload,
} from '@/Common/Composables/JavaDownloads'
import { providerLogo } from './Logos'

// Pestañas del gestor de Javas.
export type JavaTab = 'installed' | 'download'

// Una pestaña del gestor.
export interface JavaTabEntry {
  id: JavaTab
  label: string
}

// Pestañas del gestor (los instalados llevan la cuenta de descargados).
export const JAVA_TABS: JavaTabEntry[] = [
  { id: 'installed', label: 'Instalados' },
  { id: 'download', label: 'Descargar' },
]

// Tamaños de página que admite el gestor.
export const JAVA_PAGE_SIZES: number[] = [10, 15, 20, 25]

// Opciones del selector de tamaño de página.
export const JAVA_PAGE_SIZE_OPTIONS: UiSelectOption[] = JAVA_PAGE_SIZES.map((value) => ({
  value: String(value),
  label: `${value} por página`,
}))

// Entrada del paginador: un número de página o un hueco de elipsis.
export type JavaPageEntry = number | 'gap'

// Fila de especificaciones de la confirmación (etiqueta + valor).
export interface JavaSpecRow {
  label: string
  value: string
}

// Props del gestor: el panel decide qué hacer al usar una instalación y
// cómo refrescar su estado cuando se instala o elimina una.
export interface JavaManagerProps {
  onUse?: (installation: JavaInstallation) => void
  onInstalled?: (installation: JavaInstallation) => void
  onRemoved?: (installation: JavaInstallation) => void
  // Ruta del Java que el juego está usando ahora mismo (vacía si es automático).
  currentPath?: string
}

// Versiones LTS de Java: se marcan en la lista para elegir de un vistazo.
const JAVA_LTS_MAJORS = [8, 11, 17, 21, 25]

// Crea el estado del gestor de Javas.
export function useJavaManager(props: JavaManagerProps) {
  // Pestaña activa.
  const tab = ref<JavaTab>('installed')

  // Javas descargados (lista reactiva compartida con los ajustes).
  const installs = javaInstalls

  // Proveedores, plataforma de descarga y selección del formulario.
  const providers = ref<JavaProviderInfo[]>([])
  const platform = ref<JavaPlatformInfo | null>(null)
  const providerID = ref<string>('')
  const major = ref<string>('21')

  // Compilaciones consultadas, estado de la búsqueda y compilación elegida
  // (mientras hay una elegida se muestra la confirmación con sus datos).
  const releases = ref<JavaRelease[]>([])
  const loadingReleases = ref<boolean>(false)
  const searched = ref<boolean>(false)
  const releaseError = ref<string>('')
  const selected = ref<JavaRelease | null>(null)
  const majorAvailability = ref<Record<string, boolean>>({})

  // Paginación de las compilaciones.
  const releasePage = ref<number>(1)
  const releasePageSize = ref<number>(10)

  // Filtros y paginación de los Javas instalados.
  const installedProvider = ref<string>('all')
  const installedQuery = ref<string>('')
  const installedPage = ref<number>(1)
  const installedPageSize = ref<number>(10)

  // Descarga en curso (estado compartido con el widget del menú).
  const download = javaDownload
  const running = javaDownloadRunning
  const percent = javaDownloadPercent
  const indeterminate = javaDownloadIndeterminate

  // Sin internet: la pestaña de descarga lo avisa (los proveedores no
  // responden sin red).
  const offline = isOffline

  // Alguna operación de descarga empezando ahora mismo.
  const busy = ref<boolean>(false)

  // Confirmación de borrado en dos toques.
  const pendingRemove = ref<string>('')
  let removeTimer: number | null = null

  // Deja de escuchar los eventos del backend al desmontar.
  let stopInstall: (() => void) | null = null

  // Proveedor elegido (nulo mientras no llega la lista).
  const currentProvider = computed<JavaProviderInfo | null>(
    () => providers.value.find((entry) => entry.id === providerID.value) ?? null,
  )

  // Opciones del selector de versión mayor del proveedor elegido. Las
  // versiones que ya se consultaron y no devolvieron builds se marcan en el
  // desplegable.
  const majorOptions = computed<UiSelectOption[]>(() => {
    const provider = currentProvider.value
    const list = provider?.majors ?? []
    return list.map((value) => {
      const available = majorAvailability.value[majorKey(provider?.id ?? '', value)]
      const suffix = available === false ? ' · sin builds' : ''
      return { value: String(value), label: `Java ${value}${suffix}` }
    })
  })

  // ¿La descarga terminó (bien, mal o cancelada) y se puede cerrar?
  const jobActive = computed<boolean>(() => download.value !== null)

  // Mensaje y estado de la descarga compartida.
  const jobState = computed<string>(() => download.value?.state ?? '')
  const jobMessage = computed<string>(() => download.value?.message ?? '')
  const jobTitle = computed<string>(() => {
    const target = download.value
    if (target === null) {
      return ''
    }
    return `${target.providerLabel} ${target.version}`
  })

  // Logo del proveedor en la tarjeta de progreso.
  const jobLogo = computed<string>(() => providerLogo(download.value?.provider ?? ''))

  // Etiqueta corta de la fase de la descarga (la del pie de la barra).
  const PHASE_LABELS: Record<string, string> = {
    downloading: 'Descargando',
    verifying: 'Verificando',
    extracting: 'Extrayendo',
    installing: 'Instalando',
    done: 'Completado',
    installed: 'Completado',
    error: 'Error',
    cancelled: 'Cancelado',
  }
  const phaseLabel = computed<string>(() => {
    const state = jobState.value
    if (state === 'installed' || state === 'error' || state === 'cancelled') {
      return PHASE_LABELS[state] ?? 'Completado'
    }
    const phase = download.value?.phase ?? ''
    return PHASE_LABELS[phase] ?? 'Descargando'
  })

  // Especificaciones de la compilación elegida (lo que confirma el usuario).
  const confirmRows = computed<JavaSpecRow[]>(() => {
    const release = selected.value
    if (release === null) {
      return []
    }
    return [
      { label: 'Sistema', value: `${osLabel(release.os)} · ${release.arch}` },
      { label: 'Tipo de imagen', value: release.imageType },
      { label: 'Publicado', value: formatDate(release.releasedAt) },
      { label: 'Tamaño', value: formatSize(release.sizeBytes) },
      { label: 'Archivo', value: release.fileName },
      {
        label: 'Verificación',
        value:
          (release.sha256 ?? '') !== ''
            ? 'SHA-256'
            : (release.sha1 ?? '') !== ''
              ? 'SHA-1'
              : 'Firma del proveedor',
      },
    ]
  })

  // Logo del proveedor de la compilación elegida.
  const selectedLogo = computed<string>(() => providerLogo(selected.value?.provider ?? ''))

  // Nota de la confirmación: la del proveedor si la trae; si no, la genérica.
  const confirmNote = computed<string>(() => {
    const note = selected.value?.notes?.trim() ?? ''
    if (note !== '') {
      return note
    }
    return 'Se descargará y verificará el archivo antes de guardarlo en el launcher. Puedes seguir usando la app mientras termina; el progreso también aparece en el widget del menú principal.'
  })

  // Plataforma de descarga legible.
  const platformLabel = computed<string>(() => {
    const info = platform.value
    if (info === null) {
      return ''
    }
    return `${info.osLabel} ${info.archLabel}`
  })

  // Proveedores que tienen al menos un Java instalado (filtro de la lista).
  const installedProviders = computed<string[]>(() => {
    const seen = new Set<string>()
    const list: string[] = []
    for (const install of installs.value) {
      if (install.provider !== '' && !seen.has(install.provider)) {
        seen.add(install.provider)
        list.push(install.provider)
      }
    }
    return list
  })

  // Opciones del filtro por proveedor de los instalados.
  const installedProviderOptions = computed<UiSelectOption[]>(() => {
    const options: UiSelectOption[] = [{ value: 'all', label: 'Todos los proveedores' }]
    for (const id of installedProviders.value) {
      const label = installs.value.find((entry) => entry.provider === id)?.providerLabel ?? id
      options.push({ value: id, label })
    }
    return options
  })

  // Javas instalados que pasan los filtros activos.
  const installedFiltered = computed<JavaInstallation[]>(() => {
    const term = installedQuery.value.trim().toLowerCase()
    return installs.value.filter((install) => {
      if (installedProvider.value !== 'all' && install.provider !== installedProvider.value) {
        return false
      }
      if (term === '') {
        return true
      }
      const haystack = [
        install.providerLabel,
        install.version,
        install.os,
        install.arch,
        install.javaPath,
      ]
        .join(' ')
        .toLowerCase()
      return haystack.includes(term)
    })
  })

  // Páginas de los instalados.
  const installedPageCount = computed<number>(() =>
    pageCount(installedFiltered.value.length, installedPageSize.value),
  )
  const installedPageItems = computed<JavaInstallation[]>(() =>
    pageItems(installedFiltered.value, installedPage.value, installedPageSize.value),
  )
  const installedRange = computed<string>(() =>
    rangeLabel(installedFiltered.value.length, installedPage.value, installedPageSize.value),
  )
  const installedPageEntries = computed<JavaPageEntry[]>(() =>
    javaPageEntries(installedPage.value, installedPageCount.value),
  )
  const installedTotalSize = computed<string>(() =>
    formatSize(installedFiltered.value.reduce((sum, entry) => sum + entry.sizeBytes, 0)),
  )

  // Páginas de las compilaciones.
  const releasePageCount = computed<number>(() =>
    pageCount(releases.value.length, releasePageSize.value),
  )
  const releasePageItems = computed<JavaRelease[]>(() =>
    pageItems(releases.value, releasePage.value, releasePageSize.value),
  )
  const releaseRange = computed<string>(() =>
    rangeLabel(releases.value.length, releasePage.value, releasePageSize.value),
  )
  const releasePageEntries = computed<JavaPageEntry[]>(() =>
    javaPageEntries(releasePage.value, releasePageCount.value),
  )

  // Mensaje del estado vacío de compilaciones (dice qué falta y qué probar).
  const emptyReleaseMessage = computed<string>(() => {
    if (
      !searched.value ||
      loadingReleases.value ||
      releases.value.length > 0 ||
      releaseError.value !== ''
    ) {
      return ''
    }
    const provider = currentProvider.value?.label ?? 'El proveedor'
    const version = currentProvider.value?.supportsMajor === true ? ` de Java ${major.value}` : ''
    const platformText = platformLabel.value !== '' ? ` para ${platformLabel.value}` : ''
    return `${provider} no tiene compilaciones${version}${platformText}. Prueba otra versión u otro proveedor.`
  })

  // Carga inicial: proveedores, plataforma e instalaciones.
  onMounted(async () => {
    stopInstall = onJavaInstallFinished(handleInstalled)
    const [providerList, platformInfo] = await Promise.all([
      listJavaProviders(),
      getJavaPlatform(),
    ])
    providers.value = providerList
    platform.value = platformInfo
    if (providerID.value === '' && providerList.length > 0) {
      providerID.value = providerList[0]!.id
      applyDefaultMajor()
    }
    void loadJavaInstalls()
  })

  // Suelta los eventos y el temporizador al cerrar el gestor.
  onUnmounted(() => {
    if (stopInstall !== null) {
      stopInstall()
      stopInstall = null
    }
    if (removeTimer !== null) {
      window.clearTimeout(removeTimer)
      removeTimer = null
    }
  })

  // Cambia de pestaña (la primera vez en Descargar trae las compilaciones).
  function selectTab(next: JavaTab): void {
    tab.value = next
    if (next === 'download' && !searched.value && !loadingReleases.value) {
      void onSearch()
    }
  }

  // Versión mayor por defecto del proveedor (la 21 si existe).
  function applyDefaultMajor(): void {
    const list = currentProvider.value?.majors ?? []
    if (list.length === 0) {
      major.value = ''
      return
    }
    major.value = String(list.includes(21) ? 21 : list[0])
  }

  // Cambia el proveedor y recarga sus compilaciones al instante.
  function onProvider(value: string): void {
    providerID.value = value
    releases.value = []
    searched.value = false
    releaseError.value = ''
    selected.value = null
    releasePage.value = 1
    applyDefaultMajor()
    void onSearch()
  }

  // Cambia la versión mayor y recarga sus compilaciones al instante.
  function onMajor(value: string): void {
    major.value = value
    releases.value = []
    searched.value = false
    releaseError.value = ''
    selected.value = null
    releasePage.value = 1
    void onSearch()
  }

  // Token de la última búsqueda: las respuestas viejas se descartan.
  let searchToken = 0

  // Consulta las compilaciones del proveedor con la versión elegida.
  async function onSearch(): Promise<void> {
    const provider = providerID.value.trim()
    if (provider === '') {
      return
    }
    const token = ++searchToken
    loadingReleases.value = true
    searched.value = true
    releaseError.value = ''
    selected.value = null
    releasePage.value = 1
    try {
      const requested =
        currentProvider.value?.supportsMajor === true
          ? Number.parseInt(major.value, 10) || 0
          : 0
      const found = await listJavaReleases(provider, requested)
      if (token !== searchToken) {
        return
      }
      releases.value = found
      if (currentProvider.value?.supportsMajor === true) {
        majorAvailability.value = {
          ...majorAvailability.value,
          [majorKey(provider, requested)]: found.length > 0,
        }
      }
    } catch (error) {
      if (token !== searchToken) {
        return
      }
      releases.value = []
      releaseError.value = errorMessage(error)
    } finally {
      if (token === searchToken) {
        loadingReleases.value = false
      }
    }
  }

  // Pide confirmación de la compilación eligiendo la ficha.
  function onChoose(release: JavaRelease): void {
    if (running.value) {
      return
    }
    selected.value = release
  }

  // Cancela la confirmación (no descarga nada).
  function cancelSelection(): void {
    selected.value = null
  }

  // Confirma la descarga de la compilación elegida.
  async function onInstallConfirm(): Promise<void> {
    const release = selected.value
    if (release === null || busy.value || running.value) {
      return
    }
    busy.value = true
    try {
      const result = await startJavaDownload(release)
      if (result.id === '') {
        notify({
          type: 'danger',
          title: 'No se pudo empezar la descarga',
          message: result.error !== '' ? result.error : 'El backend no devolvió un identificador.',
        })
        return
      }
      selected.value = null
    } finally {
      busy.value = false
    }
  }

  // Cancela la descarga en curso.
  async function onCancelDownload(): Promise<void> {
    if (!running.value) {
      return
    }
    const cancelled = await cancelJavaDownload()
    if (!cancelled) {
      notify({
        type: 'danger',
        title: 'No se pudo cancelar',
        message: 'La descarga de Java sigue en marcha.',
      })
    }
  }

  // Cierra el panel de progreso (solo cuando ya terminó).
  function dismissJob(): void {
    dismissJavaDownload()
  }

  // Usa un Java descargado (el panel lo aplica a la configuración).
  function onUse(installation: JavaInstallation): void {
    props.onUse?.(installation)
  }

  // Abre la carpeta de la instalación en el explorador.
  async function onOpen(installation: JavaInstallation): Promise<void> {
    const opened = await openJavaFolder(installation.id)
    if (!opened) {
      notify({
        type: 'danger',
        title: 'No se pudo abrir la carpeta',
        message: 'Revisa que la instalación siga en el disco.',
      })
    }
  }

  // Elimina una instalación: el primer toque arma, el segundo borra.
  function onRemove(installation: JavaInstallation): void {
    if (pendingRemove.value !== installation.id) {
      pendingRemove.value = installation.id
      if (removeTimer !== null) {
        window.clearTimeout(removeTimer)
      }
      removeTimer = window.setTimeout(() => {
        pendingRemove.value = ''
        removeTimer = null
      }, 3200)
      return
    }
    pendingRemove.value = ''
    if (removeTimer !== null) {
      window.clearTimeout(removeTimer)
      removeTimer = null
    }
    void performRemove(installation)
  }

  // Borra la instalación confirmada y avisa al panel.
  async function performRemove(installation: JavaInstallation): Promise<void> {
    const error = await removeJavaInstall(installation.id)
    if (error !== '') {
      notify({ type: 'danger', title: 'No se pudo eliminar', message: error })
      return
    }
    await loadJavaInstalls()
    installedPage.value = 1
    notify({
      type: 'success',
      title: 'Java eliminado',
      message: `${installation.providerLabel} ${installation.version} se quitó del launcher.`,
    })
    props.onRemoved?.(installation)
  }

  // Abre la página web del proveedor en el navegador del sistema.
  function openProviderSite(provider: JavaProviderInfo): void {
    const url = provider.homepage.trim()
    if (url !== '') {
      void openExternalLink(url)
    }
  }

  // Abre la web del proveedor elegido (el enlace de la cabecera).
  function openCurrentProviderSite(): void {
    const provider = currentProvider.value
    if (provider !== null) {
      openProviderSite(provider)
    }
  }

  // Logo del proveedor de una instalación (cadena vacía si no tiene).
  function installedLogo(installation: JavaInstallation): string {
    return providerLogo(installation.provider)
  }

  // ¿Esta instalación es el Java que usa el juego ahora mismo?
  function isInUse(installation: JavaInstallation): boolean {
    const current = (props.currentPath ?? '').trim()
    return current !== '' && current === installation.javaPath
  }

  // ¿La versión mayor es LTS? (se marca en la lista de compilaciones).
  function isLts(major: number): boolean {
    return JAVA_LTS_MAJORS.includes(major)
  }

  // ¿La fila es la compilación más reciente de la lista? (solo en la primera
  // página: las compilaciones llegan ordenadas de más nueva a más antigua).
  function isLatest(index: number): boolean {
    return releasePage.value === 1 && index === 0
  }

  // Página de compilaciones (acotada al rango real).
  function goReleasePage(page: number): void {
    releasePage.value = Math.min(Math.max(1, page), releasePageCount.value)
  }

  // Cambia el tamaño de página de las compilaciones.
  function setReleasePageSize(value: string): void {
    const size = Number.parseInt(value, 10)
    if (!Number.isFinite(size) || size <= 0) {
      return
    }
    releasePageSize.value = size
    releasePage.value = 1
  }

  // Filtra los instalados por proveedor.
  function onInstalledProvider(value: string): void {
    installedProvider.value = value
    installedPage.value = 1
  }

  // Filtra los instalados por texto (versión, sistema, ruta…).
  function setInstalledQuery(value: string): void {
    installedQuery.value = value
    installedPage.value = 1
  }

  // Cambia el tamaño de página de los instalados.
  function setInstalledPageSize(value: string): void {
    const size = Number.parseInt(value, 10)
    if (!Number.isFinite(size) || size <= 0) {
      return
    }
    installedPageSize.value = size
    installedPage.value = 1
  }

  // Página de instalados (acotada al rango real).
  function goInstalledPage(page: number): void {
    installedPage.value = Math.min(Math.max(1, page), installedPageCount.value)
  }

  // Limpia los filtros de la lista de instalados.
  function clearInstalledFilters(): void {
    installedProvider.value = 'all'
    installedQuery.value = ''
    installedPage.value = 1
  }

  // Avisa al panel de la instalación nueva (la lista ya se refrescó sola).
  function handleInstalled(installation: JavaInstallation): void {
    props.onInstalled?.(installation)
  }

  return {
    tab,
    installs,
    providers,
    platform,
    providerID,
    major,
    releases,
    loadingReleases,
    searched,
    releaseError,
    selected,
    majorAvailability,
    download,
    currentProvider,
    majorOptions,
    running,
    percent,
    indeterminate,
    offline,
    jobActive,
    jobState,
    jobMessage,
    jobTitle,
    jobLogo,
    busy,
    pendingRemove,
    platformLabel,
    confirmRows,
    selectedLogo,
    confirmNote,
    phaseLabel,
    installedProvider,
    installedQuery,
    installedPageSize,
    installedPage,
    installedFiltered,
    installedPageItems,
    installedPageCount,
    installedRange,
    installedPageEntries,
    installedTotalSize,
    installedProviderOptions,
    releasePageSize,
    releasePage,
    releasePageItems,
    releasePageCount,
    releaseRange,
    releasePageEntries,
    emptyReleaseMessage,
    selectTab,
    onProvider,
    onMajor,
    onSearch,
    onChoose,
    cancelSelection,
    onInstallConfirm,
    onCancelDownload,
    dismissJob,
    onUse,
    onOpen,
    onRemove,
    openProviderSite,
    openCurrentProviderSite,
    installedLogo,
    isInUse,
    isLts,
    isLatest,
    goReleasePage,
    setReleasePageSize,
    onInstalledProvider,
    setInstalledQuery,
    setInstalledPageSize,
    goInstalledPage,
    clearInstalledFilters,
    formatDate,
    formatSize,
    osLabel,
  }
}

// Clave de disponibilidad de una versión mayor por proveedor.
function majorKey(provider: string, major: number): string {
  return `${provider}:${major}`
}

// Cantidad de páginas (mínimo una para no romper el paginador).
function pageCount(total: number, size: number): number {
  return Math.max(1, Math.ceil(total / size))
}

// Recorta una lista a la página indicada.
function pageItems<T>(items: T[], page: number, size: number): T[] {
  const start = (page - 1) * size
  return items.slice(start, start + size)
}

// Texto del rango visible de una lista paginada.
function rangeLabel(total: number, page: number, size: number): string {
  if (total === 0) {
    return 'Sin resultados'
  }
  const start = (page - 1) * size + 1
  const end = Math.min(total, page * size)
  return `Mostrando ${start}–${end} de ${total}`
}

// Números del paginador con elipsis cuando hay muchas páginas.
export function javaPageEntries(current: number, total: number): JavaPageEntry[] {
  if (total <= 7) {
    return Array.from({ length: total }, (_, index) => index + 1)
  }
  const entries: JavaPageEntry[] = [1]
  const from = Math.max(2, current - 1)
  const to = Math.min(total - 1, current + 1)
  if (from > 2) {
    entries.push('gap')
  }
  for (let page = from; page <= to; page += 1) {
    entries.push(page)
  }
  if (to < total - 1) {
    entries.push('gap')
  }
  entries.push(total)
  return entries
}

// Fecha ISO → fecha corta en español (si no se reconoce, se deja tal cual).
export function formatDate(raw: string): string {
  const value = (raw ?? '').trim()
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value)
  if (match === null) {
    return value
  }
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])))
  return new Intl.DateTimeFormat('es-ES', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date)
}

// Identificador de sistema del backend → nombre visible.
export function osLabel(os: string): string {
  if (os === 'windows') {
    return 'Windows'
  }
  if (os === 'macos') {
    return 'macOS'
  }
  if (os === 'linux') {
    return 'Linux'
  }
  if (os === 'android') {
    return 'Android'
  }
  return os
}

// Tamaño en bytes → texto legible.
export function formatSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) {
    return '—'
  }
  const units = ['B', 'KB', 'MB', 'GB']
  let value = bytes
  let unit = 0
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024
    unit += 1
  }
  const rounded = value >= 100 || unit === 0 ? Math.round(value) : Math.round(value * 10) / 10
  return `${rounded} ${units[unit]}`
}

// Mensaje legible de un error de la búsqueda.
function errorMessage(error: unknown): string {
  if (error instanceof Error && error.message.trim() !== '') {
    return error.message
  }
  if (typeof error === 'string' && error.trim() !== '') {
    return error
  }
  return 'No se pudieron consultar las compilaciones de Java.'
}
