// Lógica del panel de Mods conectado a la búsqueda pública de Modrinth.
// CurseForge se anuncia en el selector como "Próximamente" pero su integración
// está desactivada: no hay peticiones ni clave de API en la app.
// La búsqueda, el filtrado por tipo/loader/versión y la paginación los resuelve
// cada proveedor; el panel mantiene el texto del buscador, los filtros, la
// página actual y el tamaño de página.
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import type { ComponentPublicInstance } from 'vue'
import { useEscape } from '@/Common/Composables/Escape'
import { notify } from '@/Common/Components/Ui/Index'
import { Events } from '@/Common/NativeWails/Index'
import curseforgeLogo from '../../assets/logos/curseforge.svg'
import modrinthLogo from '../../assets/logos/modrinth.svg'
import fabricIcon from '../../assets/icons/fabric.webp'
import forgeIcon from '../../assets/icons/forge.webp'
import legacyFabricIcon from '../../assets/icons/legacyfabric.webp'
import neoforgeIcon from '../../assets/icons/neoforge.webp'
import quiltIcon from '../../assets/icons/quilt.webp'
import vanillaIcon from '../../assets/icons/minecraft.webp'
import { loadMinecraftVersions, type MinecraftVersion } from './MinecraftVersions'
import { MODRINTH_MAX_PAGE_SIZE, searchModrinth } from './Modrinth'
import type { ModCategory, ModItem, ModProvider, ModSort } from './Types'
import { MOD_CATEGORY_LABELS } from './Types'

// Loaders disponibles en el filtro lateral.
export const MOD_LOADER_FILTERS: string[] = [
  'Vainilla',
  'Forge',
  'Fabric',
  'NeoForge',
  'Quilt',
  'LegacyFabric',
]

// Proveedores del catálogo. CurseForge se anuncia pero todavía no se puede
// elegir: su integración está desactivada y la opción queda en "Próximamente".
export const MOD_PROVIDERS: { value: ModProvider; label: string; icon: string; available: boolean }[] = [
  { value: 'modrinth', label: 'Modrinth', icon: modrinthLogo, available: true },
  { value: 'curseforge', label: 'CurseForge', icon: curseforgeLogo, available: false },
]

// Icono de cada loader en el filtro lateral (los mismos de Descargas).
const LOADER_ICONS: Record<string, string> = {
  Vainilla: vanillaIcon,
  Forge: forgeIcon,
  Fabric: fabricIcon,
  NeoForge: neoforgeIcon,
  Quilt: quiltIcon,
  LegacyFabric: legacyFabricIcon,
}

// Opciones del menú de categoría (sin "Todos": se aplica por selección vacía).
export const MOD_CATEGORY_OPTIONS: { value: ModCategory; label: string }[] = [
  { value: 'mods', label: MOD_CATEGORY_LABELS.mods },
  { value: 'shaders', label: MOD_CATEGORY_LABELS.shaders },
  { value: 'modpacks', label: MOD_CATEGORY_LABELS.modpacks },
  { value: 'resourcepacks', label: MOD_CATEGORY_LABELS.resourcepacks },
]

// Opciones del orden del listado.
export const MOD_SORT_OPTIONS: { value: ModSort; label: string }[] = [
  { value: 'downloads', label: 'Más descargas' },
  { value: 'likes', label: 'Más likes' },
  { value: 'relevance', label: 'De relevancia' },
]

// Cantidades de mods por página (tope de Modrinth: 100).
export const MOD_PAGE_SIZE_OPTIONS: { value: string; label: string }[] = [
  { value: '12', label: '12 por página' },
  { value: '24', label: '24 por página' },
  { value: '48', label: '48 por página' },
  { value: '100', label: '100 por página' },
]

// Tamaño de página de fábrica.
const DEFAULT_PAGE_SIZE = 24

// Espera del buscador para no lanzar una petición por tecla.
const SEARCH_DEBOUNCE_MS = 500

// Normaliza un texto para la búsqueda (minúsculas y sin tildes sueltas).
function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
}

// Formato de números con separador de miles en español.
const countFormatter = new Intl.NumberFormat('es-ES')

// Crea el estado del panel. Recibe el cierre ya cableado desde el .vue.
export function useModsPanel(emitClose: () => void) {
  // Buscador del contenido principal.
  const query = ref<string>('')
  // Categorías elegidas (vacío = todas).
  const selectedCategories = ref<ModCategory[]>([])
  // Orden del listado.
  const sort = ref<ModSort>('relevance')
  // Loader elegido (o 'all' para todos).
  const selectedLoader = ref<string>('all')
  // Densidad del listado: tarjetas o filas.
  const layout = ref<'grid' | 'rows'>('grid')
  // Cantidad de mods por página (texto para el selector UiSelect).
  const pageSize = ref<string>(String(DEFAULT_PAGE_SIZE))
  // Proveedor del catálogo (CurseForge está desactivado: siempre Modrinth).
  const provider = ref<ModProvider>('modrinth')
  // Versión de Minecraft elegida ('all' = todas).
  const gameVersion = ref<string>('all')
  // Catálogo de versiones de Minecraft del manifiesto oficial.
  const minecraftVersions = ref<MinecraftVersion[]>([])
  // Incluye snapshots en el selector de versión.
  const showSnapshots = ref<boolean>(false)

  // Texto normalizado del buscador.
  const normalizedQuery = computed<string>(() => normalize(query.value.trim()))

  // Nombre visible del proveedor activo (CurseForge está "Próximamente").
  const providerLabel = 'Modrinth'

  // Tamaño de página numérico, recortado al máximo del proveedor.
  const pageSizeNumber = computed<number>(() => {
    const parsed = Number(pageSize.value)
    if (!Number.isFinite(parsed)) return DEFAULT_PAGE_SIZE
    return Math.min(Math.max(1, Math.round(parsed)), MODRINTH_MAX_PAGE_SIZE)
  })

  // Cantidades por página disponibles.
  const pageSizeOptions = MOD_PAGE_SIZE_OPTIONS

  // Opciones del filtro de loaders, con su icono (una fila por loader).
  const loaderChoices = computed<{ value: string; label: string; icon: string }[]>(() => [
    { value: 'all', label: 'Todos', icon: '' },
    ...MOD_LOADER_FILTERS.map((loader) => ({
      value: loader,
      label: loader,
      icon: LOADER_ICONS[loader] ?? '',
    })),
  ])

  // Versiones de Minecraft elegibles (todas las estables y, si se piden,
  // también los snapshots y las versiones antiguas).
  const gameVersionOptions = computed<{ value: string; label: string }[]>(() => [
    { value: 'all', label: 'Todas las versiones' },
    ...minecraftVersions.value
      .filter((entry) => showSnapshots.value || entry.type === 'release')
      .map((entry) => ({
        value: entry.id,
        label: entry.type === 'release' ? entry.id : `${entry.id} (${entry.type})`,
      })),
  ])

  // Página de resultados ya normalizada desde Modrinth.
  const items = ref<ModItem[]>([])
  // Total de resultados que reporta la API.
  const totalCount = ref<number>(0)
  // Petición en curso.
  const loading = ref<boolean>(false)
  // Mensaje de error visible (vacío = sin error).
  const error = ref<string>('')

  // Número de página actual (empieza en 1).
  const currentPage = ref<number>(1)

  // Total de páginas según el total real de Modrinth.
  const totalPages = computed<number>(() =>
    Math.max(1, Math.ceil(totalCount.value / pageSizeNumber.value)),
  )

  // La página devuelta por la API ya viene recortada por `limit`/`offset`.
  const pagedMods = computed<ModItem[]>(() => items.value)

  // Etiqueta del contador de resultados para la barra superior.
  const resultLabel = computed<string>(() => {
    if (loading.value && totalCount.value === 0) return 'Cargando…'
    if (error.value !== '' && totalCount.value === 0) return 'Sin conexión'
    const noun = totalCount.value === 1 ? 'resultado' : 'resultados'
    return `${countFormatter.format(totalCount.value)} ${noun}`
  })

  // Rango visible de la página actual (útil al paginar).
  const rangeLabel = computed<string>(() => {
    if (loading.value && totalCount.value === 0) return `Buscando en ${providerLabel}…`
    if (totalCount.value === 0) return 'Sin resultados'
    const start = (currentPage.value - 1) * pageSizeNumber.value + 1
    const end = Math.min(currentPage.value * pageSizeNumber.value, totalCount.value)
    const noun = totalCount.value === 1 ? 'resultado' : 'resultados'
    return `Mostrando ${countFormatter.format(start)}–${countFormatter.format(end)} de ${countFormatter.format(totalCount.value)} ${noun}`
  })

  // Filtros que alteran la búsqueda (el orden también cuenta para limpiar).
  const hasActiveFilters = computed<boolean>(() =>
    query.value.trim() !== '' ||
    selectedCategories.value.length > 0 ||
    selectedLoader.value !== 'all' ||
    gameVersion.value !== 'all' ||
    sort.value !== 'relevance',
  )

  // Cuántos filtros hay puestos (para el aviso del listado).
  const activeFilterCount = computed<number>(() => {
    let count = selectedCategories.value.length
    if (query.value.trim() !== '') count += 1
    if (selectedLoader.value !== 'all') count += 1
    if (gameVersion.value !== 'all') count += 1
    if (sort.value !== 'relevance') count += 1
    return count
  })

  const activeFiltersLabel = computed<string>(() => {
    if (activeFilterCount.value === 0) return ''
    const noun = activeFilterCount.value === 1 ? 'filtro activo' : 'filtros activos'
    return `${activeFilterCount.value} ${noun}`
  })

  // Contenedor que scrollea (para volver arriba al cambiar de página).
  const contentRef = ref<HTMLElement | null>(null)

  // Enlaza el contenedor con `:ref` (VNodeRef no acepta un Ref suelto).
  function setContentElement(element: Element | ComponentPublicInstance | null): void {
    contentRef.value = element instanceof HTMLElement ? element : null
  }

  function scrollContentTop(): void {
    void nextTick(() => {
      contentRef.value?.scrollTo({ top: 0 })
    })
  }

  // Números del paginador, con elipsis cuando hay muchas páginas.
  const pageNumbers = computed<(number | 'ellipsis')[]>(() => {
    const total = totalPages.value
    if (total <= 7) {
      return Array.from({ length: total }, (_, index) => index + 1)
    }
    const current = currentPage.value
    const pages = new Set<number>()
    pages.add(1)
    pages.add(total)
    if (current <= 4) {
      for (let page = 2; page <= 5; page += 1) pages.add(page)
      const sorted = Array.from(pages).sort((left, right) => left - right)
      const result: (number | 'ellipsis')[] = []
      let previous = 0
      for (const page of sorted) {
        if (page - previous > 1) {
          result.push('ellipsis')
        }
        result.push(page)
        previous = page
      }
      return result
    }
    if (current >= total - 3) {
      for (let page = total - 4; page <= total - 1; page += 1) pages.add(page)
      const sorted = Array.from(pages).sort((left, right) => left - right)
      const result: (number | 'ellipsis')[] = []
      let previous = 0
      for (const page of sorted) {
        if (page - previous > 1) {
          result.push('ellipsis')
        }
        result.push(page)
        previous = page
      }
      return result
    }
    return [1, 'ellipsis', current - 1, current, current + 1, 'ellipsis', total]
  })

  // Control de peticiones: una nueva cancela la anterior y las respuestas
  // viejas se descartan aunque lleguen tarde.
  let requestSerial = 0
  let activeController: AbortController | null = null
  // Último texto realmente buscado (evita repetir la misma consulta).
  let lastQuery = ''

  // Ejecuta la búsqueda de la página actual contra Modrinth.
  async function load(): Promise<void> {
    const serial = ++requestSerial
    activeController?.abort()
    const controller = new AbortController()
    activeController = controller
    loading.value = true
    error.value = ''

    try {
      const options = {
        query: normalizedQuery.value,
        categories: selectedCategories.value,
        loader: selectedLoader.value,
        gameVersion: gameVersion.value,
        sort: sort.value,
        limit: pageSizeNumber.value,
        offset: (currentPage.value - 1) * pageSizeNumber.value,
      }
      lastQuery = options.query
      const result = await searchModrinth(options, controller.signal)
      if (serial !== requestSerial) return

      items.value = result.items
      totalCount.value = result.total

      // Si el total cambió y la página quedó fuera de rango, vuelve a la última.
      const lastPage = Math.max(1, Math.ceil(result.total / pageSizeNumber.value))
      if (currentPage.value > lastPage) {
        currentPage.value = lastPage
      }
    } catch (cause) {
      if (serial !== requestSerial) return
      if ((cause as { name?: string } | null)?.name === 'AbortError') return
      error.value = `No se pudo cargar el catálogo de ${providerLabel}. Revisa tu conexión e inténtalo de nuevo.`
      items.value = []
      totalCount.value = 0
    } finally {
      if (serial === requestSerial) {
        loading.value = false
      }
    }
  }

  // Vuelve a la primera página y busca (o busca directamente si ya está en ella).
  function reloadFromFirstPage(): void {
    scrollContentTop()
    if (currentPage.value !== 1) {
      currentPage.value = 1
      return
    }
    void load()
  }

  // El buscador espera un instante para agrupar pulsaciones.
  let searchTimer: number | null = null
  watch(query, () => {
    if (searchTimer !== null) {
      window.clearTimeout(searchTimer)
    }
    searchTimer = window.setTimeout(() => {
      searchTimer = null
      // Sin cambios reales (mismo texto normalizado) no se repite la petición.
      if (normalizedQuery.value === lastQuery) return
      reloadFromFirstPage()
    }, SEARCH_DEBOUNCE_MS)
  })

  // Cambiar categorías, loader, versión, orden, tamaño de página o proveedor
  // reinicia el listado.
  watch([selectedCategories, selectedLoader, sort, pageSize, provider, gameVersion], () => {
    reloadFromFirstPage()
  })

  // Cambiar de página dispara una petición nueva y vuelve arriba.
  watch(currentPage, (next, previous) => {
    if (next !== previous) {
      scrollContentTop()
      void load()
    }
  })

  // Carga inicial al abrir el panel.
  const eventStoppers: (() => void)[] = []
  onMounted(() => {
    void load()

    // Catálogo de versiones de Minecraft del manifiesto (una sola vez).
    void loadMinecraftVersions().then((versions) => {
      minecraftVersions.value = versions
    })

    const parse = (raw: unknown): Record<string, unknown> | null => {
      if (typeof raw === 'string') {
        try {
          const parsed = JSON.parse(raw) as unknown
          return typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)
            ? (parsed as Record<string, unknown>)
            : null
        } catch {
          return null
        }
      }
      if (typeof raw === 'object' && raw !== null && !Array.isArray(raw)) {
        return raw as Record<string, unknown>
      }
      return null
    }

    try {
      const listen = (name: string): void => {
        Events.On(name, (event: unknown) => {
          const data = (event as { data?: unknown })?.data
          const record = parse(data)
          const title = typeof record?.title === 'string' ? record.title : ''
          if (name === 'modcontent_installed') {
            notify({
              type: 'success',
              title: 'Contenido instalado',
              message:
                title !== ''
                  ? `«${title}» terminó de instalarse.`
                  : 'El contenido se instaló correctamente.',
            })
          } else if (name === 'modcontent_error') {
            notify({
              type: 'danger',
              title: 'Error al instalar',
              message:
                typeof record?.error === 'string'
                  ? record.error
                  : 'No se pudo instalar el contenido.',
            })
          }
        })
        eventStoppers.push(() => {})
      }
      listen('modcontent_installed')
      listen('modcontent_error')
    } catch {
      // Sin runtime (navegador de desarrollo) los eventos no están disponibles.
    }
  })

  // Al cerrar el panel se cancela lo que quede en vuelo.
  onUnmounted(() => {
    if (searchTimer !== null) {
      window.clearTimeout(searchTimer)
      searchTimer = null
    }
    activeController?.abort()
    for (const stop of eventStoppers) {
      try {
        stop()
      } catch {
        // Sin runtime no hay nada que soltar.
      }
    }
  })

  // Mod abierto en la subpantalla de detalles (null = listado visible).
  const selectedMod = ref<ModItem | null>(null)

  function openDetail(mod: ModItem): void {
    selectedMod.value = mod
  }

  // Abre la ficha de un mod a partir de su identificador de proyecto.
  function openDetailById(projectId: string): void {
    const clean = projectId.trim()
    if (clean === '') return
    selectedMod.value = {
      id: clean,
      provider: 'modrinth',
      slug: '',
      title: 'Mod en Modrinth',
      author: '',
      summary: '',
      category: 'mods',
      loader: 'Vainilla',
      downloads: 0,
      likes: 0,
      version: '—',
      iconUrl: '',
    }
  }

  function closeDetail(): void {
    selectedMod.value = null
  }

  // Limpia el buscador y todos los filtros.
  function clearFilters(): void {
    query.value = ''
    selectedCategories.value = []
    sort.value = 'relevance'
    selectedLoader.value = 'all'
    gameVersion.value = 'all'
    scrollContentTop()
  }

  // Cambia el proveedor del catálogo. CurseForge está desactivado, así que
  // solo Modrinth es elegible; su botón queda visible en "Próximamente".
  function setProvider(value: string): void {
    if (value !== 'modrinth') return
    provider.value = 'modrinth'
  }

  // Fija la versión de Minecraft del filtro.
  function setGameVersion(value: string): void {
    gameVersion.value = value.trim() === '' ? 'all' : value
  }

  // Muestra u oculta snapshots; si la versión elegida deja de estar en la
  // lista (era un snapshot) vuelve a "todas" para no dejar un filtro invisible.
  function setShowSnapshots(value: boolean): void {
    showSnapshots.value = value
    if (value || gameVersion.value === 'all') return
    const stillListed = minecraftVersions.value.some(
      (entry) => entry.id === gameVersion.value && entry.type === 'release',
    )
    if (!stillListed) gameVersion.value = 'all'
  }

  // Activa o desactiva una categoría en la selección.
  function toggleCategory(value: ModCategory): void {
    const index = selectedCategories.value.indexOf(value)
    if (index >= 0) {
      selectedCategories.value = selectedCategories.value.filter((entry) => entry !== value)
    } else {
      selectedCategories.value = [...selectedCategories.value, value]
    }
  }

  // Cambia la densidad del listado (solo valen las conocidas).
  function setLayout(value: string): void {
    if (value === 'grid' || value === 'rows') {
      layout.value = value
    }
  }

  // Fija el orden desde el selector (solo valen los conocidos).
  function setSort(value: string): void {
    if (value === 'downloads' || value === 'likes' || value === 'relevance') {
      sort.value = value
    }
  }

  // Fija cuántos mods se piden por página desde el selector.
  function setPageSize(value: string): void {
    if (pageSizeOptions.some((option) => option.value === value)) {
      pageSize.value = value
    }
  }

  // Reintenta la búsqueda actual tras un error de red.
  function retry(): void {
    void load()
  }

  // Cierra el panel (o la subpantalla de detalle si está abierta).
  function requestClose(): void {
    if (selectedMod.value !== null) {
      selectedMod.value = null
      return
    }
    emitClose()
  }

  // Fija una página válida dentro del total conocido.
  function setPage(page: number): void {
    if (!Number.isFinite(page)) return
    currentPage.value = Math.min(Math.max(1, Math.round(page)), totalPages.value)
  }

  function prevPage(): void {
    setPage(currentPage.value - 1)
  }

  function nextPage(): void {
    setPage(currentPage.value + 1)
  }

  // Escape cierra el panel (pila global).
  useEscape(requestClose)

  return {
    query,
    selectedCategories,
    sort,
    selectedLoader,
    layout,
    pageSize,
    provider,
    providerLabel,
    gameVersion,
    showSnapshots,
    setShowSnapshots,
    minecraftVersions,
    loaderChoices,
    pageSizeOptions,
    gameVersionOptions,
    currentPage,
    totalPages,
    pagedMods,
    pageNumbers,
    rangeLabel,
    setPage,
    prevPage,
    nextPage,
    setContentElement,
    hasActiveFilters,
    activeFilterCount,
    activeFiltersLabel,
    MOD_CATEGORY_OPTIONS,
    MOD_SORT_OPTIONS,
    MOD_PROVIDERS,
    MOD_PAGE_SIZE_OPTIONS,
    totalCount,
    resultLabel,
    loading,
    error,
    retry,
    selectedMod,
    openDetail,
    openDetailById,
    closeDetail,
    clearFilters,
    toggleCategory,
    setLayout,
    setSort,
    setPageSize,
    setProvider,
    setGameVersion,
    requestClose,
  }
}
