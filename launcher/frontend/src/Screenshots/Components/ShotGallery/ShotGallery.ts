// Lógica de la galería de capturas reutilizable (filtros + paginador + visor).
// Es el MISMO bloque que usan la pantalla de Capturas del juego y la pestaña
// de Capturas de cada instancia: quien la monta solo le pasa la lista que ya
// tiene (el juego entero o una instancia) y los textos del vacío. Por eso la
// paginación, la carga escalonada de miniaturas y el visor viven aquí una
// sola vez: no se duplican ni se rompen entre paneles.
// No pinta cabecera de pantalla completa ni barra de salida: eso es del
// anfitrión. Identificadores en inglés; comentarios y textos en español.
import { computed, onUnmounted, ref, watch } from 'vue'
import { popEscapeHandler, pushEscapeHandler } from '@/Common/Composables/Escape'
import { displayShotDate, formatShotSize, loadShotImage } from '../../Shots'
import { SHOTS_SORT_OPTIONS, useScreenshotsFilters } from '../../ScreenshotsFilters'
import type { ScreenshotItem } from '../../Types'

// Miniaturas por página al montar (el usuario puede cambiarlas en la barra).
const DEFAULT_PAGE_SIZE = 8

// Props de la galería (lista ya resuelta + textos del estado vacío).
export interface ShotGalleryProps {
  // Capturas a paginar (el anfitrión decide cuáles son).
  items: ScreenshotItem[]
  // Título de la cabecera (vacío = galería sin cabecera).
  title?: string
  // Subtítulo a la izquierda de la barra (vacío = solo filtros).
  subtitle?: string
  // Textos del estado vacío.
  emptyTitle: string
  emptyHint: string
  // Modo incrustado: más compacto, pensado para vivir dentro de un panel.
  embedded?: boolean
  // Muestra buscador, orden y tamaño de página.
  filters?: boolean
  // Miniaturas por página al empezar.
  pageSize?: number
  // Texto del buscador (vacío = el de por defecto).
  searchPlaceholder?: string
  // Sala de la galería (vacío = la de por defecto, por accesibilidad).
  label?: string
  // Imágenes resueltas por el anfitrión (id → URL de <img>). Los anfitriones
  // con contenido de ejemplo (sin archivos en disco) las traen así; quien las
  // informa evita la lectura del backend para esos ítems.
  staticImages?: Record<string, string>
  // Versión a tamaño completo de las imágenes estáticas (id → URL) para el
  // visor. Si falta, el visor usa la misma miniatura.
  staticFullImages?: Record<string, string>
  // Muestra la fecha y el tamaño de cada captura (false = solo el nombre).
  showMeta?: boolean
  // Permite colocar la imagen como fondo del launcher (false = se oculta).
  allowBackground?: boolean
}

// Crea el estado de la galería.
export function useShotGallery(props: ShotGalleryProps) {
  // Lista viva del anfitrión (puede llegar por bloques).
  const items = computed<ScreenshotItem[]>(() => props.items)
  // Miniaturas resueltas de la página en curso (id → data URL).
  const thumbUrls = ref<Record<string, string>>({})
  // Índice del visor dentro de lo filtrado (nulo = visor cerrado).
  const viewerIndex = ref<number | null>(null)
  // Sello de la precarga en curso (cambiar de página cancela la anterior).
  let loadToken = 0

  // Filtros compartidos con el panel de capturas: buscar, ordenar y paginar.
  const filters = useScreenshotsFilters(
    items,
    () => {
      void ensurePageImages()
    },
    props.pageSize ?? DEFAULT_PAGE_SIZE,
  )

  // Precarga las miniaturas de la página en curso, una por vez (las imágenes
  // pesan MB: pedirlas todas a la vez atascaría la rejilla).
  async function ensurePageImages(): Promise<void> {
    const mine = (loadToken += 1)
    for (const item of filters.paged.value) {
      if (mine !== loadToken) {
        return
      }
      // Con imagen estática no se pedida nada al backend.
      if (props.staticImages?.[item.id] !== undefined) {
        continue
      }
      if (thumbUrls.value[item.id] !== undefined) {
        continue
      }
      const url = await loadShotImage(item.path)
      if (mine !== loadToken) {
        return
      }
      if (url !== null) {
        thumbUrls.value = { ...thumbUrls.value, [item.id]: url }
      }
    }
  }

  // Miniatura resuelta de una captura (vacío = aún cargando, pinta esqueleto).
  // La estática del anfitrión manda: es la imagen que él ya tiene resuelta.
  function thumbUrlFor(item: ScreenshotItem): string {
    const staticImage = props.staticImages?.[item.id]
    if (staticImage !== undefined) {
      return staticImage
    }
    return thumbUrls.value[item.id] ?? ''
  }

  // Lista visible de la rejilla (la página en curso de lo filtrado).
  const paged = filters.paged
  // Todo lo filtrado (lo que navega el visor).
  const sorted = filters.sorted
  // Queda alguna captura tras filtrar (vacío = no hay nada que pintar).
  const hasShots = computed<boolean>(() => sorted.value.length > 0)
  // Cabecera visible (con título o subtítulo).
  const hasHeader = computed<boolean>(
    () => props.title !== undefined && props.title !== '' || props.subtitle !== undefined && props.subtitle !== '',
  )

  // Precarga las vecinas del visor (anterior y siguiente ya listas al navegar).
  function preloadNeighbors(at: number): void {
    for (const next of [at - 1, at + 1]) {
      const item = sorted.value[next]
      if (item === undefined) continue
      // Las imágenes del anfitrión ya están resueltas: no hay backend que leer.
      if (props.staticImages?.[item.id] !== undefined) continue
      void loadShotImage(item.path)
    }
  }

  // Abre el visor en una captura (navega sobre todo lo filtrado).
  function openShot(item: ScreenshotItem): void {
    const at = sorted.value.findIndex((entry) => entry.id === item.id)
    if (at === -1) {
      return
    }
    viewerIndex.value = at
    pushEscapeHandler(closeViewer)
    preloadNeighbors(at)
  }

  // Cierra el visor (la rejilla salta a la página donde quedó la captura).
  function closeViewer(): void {
    popEscapeHandler(closeViewer)
    const at = viewerIndex.value
    viewerIndex.value = null
    if (at !== null) {
      const item = sorted.value[at]
      if (item !== undefined) {
        filters.goPageOfItem(item.id)
      }
    }
    void ensurePageImages()
  }

  // Mueve el visor a otro índice (recortado a los que existen).
  function navigateViewer(next: number): void {
    if (sorted.value.length === 0) {
      return
    }
    const at = Math.min(Math.max(0, next), sorted.value.length - 1)
    viewerIndex.value = at
    preloadNeighbors(at)
  }

  // Sube la rejilla al cambiar de página (el anfitrión aporta el ancla).
  function scrollTop(element: HTMLElement | null): void {
    element?.scrollIntoView({ block: 'start' })
  }

  // Avanza una página y sube la rejilla.
  function nextPage(element: HTMLElement | null): void {
    filters.nextPage()
    scrollTop(element)
  }

  // Retrocede una página y sube la rejilla.
  function prevPage(element: HTMLElement | null): void {
    filters.prevPage()
    scrollTop(element)
  }

  // Al cambiar la lista del anfitrión, vuelve a la primera página y precarga.
  watch(
    () => props.items,
    () => {
      filters.goPage(1)
      void ensurePageImages()
    },
  )

  // Precarga la primera página al montar.
  void ensurePageImages()

  // Si el anfitrión se desmonta con el visor abierto, la pila de Escape no
  // debe quedar colgando.
  onUnmounted(() => {
    popEscapeHandler(closeViewer)
  })

  return {
    query: filters.query,
    sort: filters.sort,
    sorted,
    paged,
    hasShots,
    hasHeader,
    page: filters.page,
    totalPages: filters.totalPages,
    pageSizeValue: filters.pageSizeValue,
    pageSizeOptions: filters.pageSizeOptions,
    sortOptions: SHOTS_SORT_OPTIONS,
    setPageSize: filters.setPageSize,
    setQuery: filters.setQuery,
    setSort: filters.setSort,
    clearFilters: filters.clearFilters,
    thumbUrlFor,
    viewerIndex,
    openShot,
    closeViewer,
    navigateViewer,
    nextPage,
    prevPage,
    displayShotDate,
    formatShotSize,
  }
}