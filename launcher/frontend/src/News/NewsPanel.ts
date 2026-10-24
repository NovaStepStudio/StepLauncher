// Lógica del panel de noticias (dominio News): fuentes, carga, paginación y UI.
// Fuentes combinables con switches (noticias, parches de Java y versiones del
// launcher, todas activas por defecto). Filtros en NewsFilters.ts; red y
// normalización en NewsSources.ts. El .vue solo cablea estos retornos.
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { openExternalLink, readMojangImageAsDataUrl } from '@/Common/NativeWails/Index'
import type { UiSelectOption } from '@/Common/Components/Ui/UiSelect/UiSelect'
import { popEscapeHandler, pushEscapeHandler, useEscape } from '@/Common/Composables/Escape'
import { setPresenceSection } from '@/Common/Composables/RichPresence'
import { isNewsVisible, newsVisible } from '@/Widgets/NewsVisibility'
import type { JavaPatchEntry, MojangNewsEntry } from '@/Widgets/Types'
import type { NewsCardItem, NewsFeedId } from './Types'
import { useNewsFilters } from './NewsFilters'

// Inyectado por vite (ver vite.config.ts): true solo en modo desarrollo.
declare const __STEP_DEVELOPMENT__: boolean | undefined
import {
  displayDate,
  fetchNewsFeed,
  fetchPatchDoc,
  fetchPatchFeed,
  fetchReleaseDoc,
  fetchReleaseFeed,
  gameLabel,
  patchTypeLabel,
} from './NewsSources'

// Tarjetas por página: pares hasta 50 (límite que pide el drawer) y
// valor por defecto (el héroe no pagina).
const PAGE_SIZE_OPTIONS: UiSelectOption[] = [
  { value: '12', label: '12 por página' },
  { value: '24', label: '24 por página' },
  { value: '36', label: '36 por página' },
  { value: '50', label: '50 por página' },
]
const DEFAULT_PAGE_SIZE = 12

// Crea el estado del panel. Recibe el cierre ya cableado desde el .vue.
export function useNewsPanel(emitClose: () => void) {
  // Fuentes visibles (todas activas por defecto).
  const enabledFeeds = ref<Set<NewsFeedId>>(new Set(['news', 'patch', 'releases']))
  // Modo desarrollo (localhost + Vue DevTools): lo inyecta vite con
  // __STEP_DEVELOPMENT__. Solo es una etiqueta informativa.
  const development = typeof __STEP_DEVELOPMENT__ !== 'undefined' && __STEP_DEVELOPMENT__
  // Caché en memoria por fuente (cada una carga una sola vez).
  const newsEntries = ref<NewsCardItem[]>([])
  const patchEntries = ref<NewsCardItem[]>([])
  const releaseEntries = ref<NewsCardItem[]>([])
  // Noticias visibles (unión de las fuentes activadas).
  const entries = computed<NewsCardItem[]>(() => [
    ...(enabledFeeds.value.has('news') ? newsEntries.value : []),
    ...(enabledFeeds.value.has('patch') ? patchEntries.value : []),
    ...(enabledFeeds.value.has('releases') ? releaseEntries.value : []),
  ])
  // Estado del panel.
  const state = ref<'loading' | 'ready' | 'empty' | 'error'>('loading')
  // Mensaje de error visible (solo en estado error).
  const errorMessage = ref<string>('')
  // Página actual de la rejilla (el héroe siempre muestra lo primero).
  const page = ref<number>(1)
  // Tarjetas por página (se elige en Filtros > Contenido).
  const pageSize = ref<number>(DEFAULT_PAGE_SIZE)
  // Valor para el selector (el UiSelect trabaja con texto).
  const pageSizeValue = computed<string>(() => String(pageSize.value))
  // Filtros desplegados o recogidos.
  const filtersOpen = ref<boolean>(false)
  // Documento abierto en el lector (parche o versión) y HTML ya bajado.
  const openReader = ref<NewsCardItem | null>(null)
  const readerDocs = ref<Record<string, string>>({})
  const readerLoading = ref<Record<string, boolean>>({})

  // Filtros (vuelven a la primera página con cada cambio).
  const filters = useNewsFilters(entries, () => {
    page.value = 1
  })
  const { sorted, activeFilterCount } = filters

  // Héroe: las 4 primeras con imagen (los artículos de Mojang y las versiones
  // del launcher que traigan banner; las que no, van en fila de lista).
  const heroImaged = computed<NewsCardItem[]>(() =>
    sorted.value.filter((item) => item.bannerUrl !== '').slice(0, 4),
  )
  // Destacada del héroe (primera con imagen).
  const heroMain = computed<NewsCardItem | null>(() => heroImaged.value[0] ?? null)
  // Ancha del héroe (segunda, como la oficial).
  const heroWide = computed<NewsCardItem | null>(() => heroImaged.value[1] ?? null)
  // Pequeñas del héroe (tercera y cuarta, como la oficial).
  const heroSmall = computed<NewsCardItem[]>(() => heroImaged.value.slice(2, 4))
  // Rejilla bajo el héroe (todo lo demás, incluidas las versiones en fila).
  const gridItems = computed<NewsCardItem[]>(() => {
    const heroIds = new Set(heroImaged.value.map((item) => item.id))
    return sorted.value.filter((item) => !heroIds.has(item.id))
  })

  // Cuántas páginas trae la rejilla (mínimo una para no romper el paginador).
  const totalPages = computed<number>(() => Math.max(1, Math.ceil(gridItems.value.length / pageSize.value)))

  // Página válida (si el filtro encoge, se vuelve a la última que existe).
  const safePage = computed<number>(() => Math.min(Math.max(1, page.value), totalPages.value))

  // Tarjetas de la página actual (una sola rejilla: el flujo denso del
  // scss rellena con las tarjetas siguientes cada hueco que deja una fila
  // de versión, así ninguna tarjeta queda sola con vacío al lado).
  const pagedGrid = computed<NewsCardItem[]>(() => {
    const start = (safePage.value - 1) * pageSize.value
    return gridItems.value.slice(start, start + pageSize.value)
  })

  // Elige cuántas tarjetas trae cada página (solo valen las de la lista;
  // vuelve a la primera página).
  function setPageSize(value: string): void {
    const parsed = Number.parseInt(value, 10)
    if (PAGE_SIZE_OPTIONS.some((option) => option.value === String(parsed))) {
      pageSize.value = parsed
      page.value = 1
    }
  }

  // Título de la barra según las fuentes activas.
  const subtitle = computed<string>(() => {
    const active = enabledFeeds.value
    if (active.size === 3) {
      return 'Noticias y novedades'
    }
    if (active.size === 2) {
      if (!active.has('news')) {
        return 'Parches y versiones'
      }
      if (!active.has('patch')) {
        return 'Noticias y versiones'
      }
      return 'Noticias y parches'
    }
    if (active.has('patch')) {
      return 'Parches de Minecraft: Java Edition'
    }
    if (active.has('releases')) {
      return 'Versiones del launcher'
    }
    return 'Últimas noticias'
  })

  // Sincroniza el estado con lo cargado (listo si hay algo, vacío si no).
  function syncState(): void {
    state.value = entries.value.length === 0 ? 'empty' : 'ready'
  }

  // Sustituye cada arte remoto de noticias por su cacheado del backend.
  async function upgradeNewsImages(raw: MojangNewsEntry[], items: NewsCardItem[]): Promise<void> {
    const byId = new Map(items.map((item) => [item.id, item]))
    await Promise.all(
      raw.map(async (entry) => {
        const key = entry.id !== '' ? entry.id : `${entry.title} — ${entry.date}`
        const item = byId.get(key)
        if (item === undefined) {
          return
        }
        try {
          const localBanner = entry.localNewsImage ?? ''
          const localCard = entry.localPlayImage ?? ''
          if (localBanner !== '') {
            const dataUrl = await readMojangImageAsDataUrl(localBanner)
            if (dataUrl !== null) {
              item.bannerUrl = dataUrl
            }
          }
          if (localCard !== '') {
            const dataUrl = await readMojangImageAsDataUrl(localCard)
            if (dataUrl !== null) {
              item.cardUrl = dataUrl
            }
          }
        } catch {
          // Valen las remotas.
        }
      }),
    )
  }

  // Sustituye el arte remoto de parches por su cacheado del backend.
  async function upgradePatchImages(raw: JavaPatchEntry[], items: NewsCardItem[]): Promise<void> {
    const byId = new Map(items.map((item) => [item.id, item]))
    await Promise.all(
      raw.map(async (entry) => {
        const local = entry.localImage ?? ''
        if (local === '') {
          return
        }
        const key = entry.id !== '' ? entry.id : `${entry.title} — ${entry.date}`
        const item = byId.get(key)
        if (item === undefined) {
          return
        }
        try {
          const dataUrl = await readMojangImageAsDataUrl(local)
          if (dataUrl !== null) {
            item.bannerUrl = dataUrl
            item.cardUrl = dataUrl
          }
        } catch {
          // Vale la remota.
        }
      }),
    )
  }

  // Carga una fuente (force = refresco: salta su caché).
  async function loadSingle(which: NewsFeedId, force: boolean): Promise<void> {
    if (which === 'news' && (force || newsEntries.value.length === 0)) {
      const { items, raw } = await fetchNewsFeed(force)
      newsEntries.value = items
      void upgradeNewsImages(raw, items)
    } else if (which === 'patch' && (force || patchEntries.value.length === 0)) {
      const { items, raw } = await fetchPatchFeed(force)
      patchEntries.value = items
      void upgradePatchImages(raw, items)
    } else if (which === 'releases' && (force || releaseEntries.value.length === 0)) {
      releaseEntries.value = await fetchReleaseFeed()
    }
  }

  // Carga las fuentes activas (force = refresco).
  // Con las noticias desactivadas no se pide nada: ni backend ni red.
  async function load(force = false): Promise<void> {
    if (!isNewsVisible()) {
      newsEntries.value = []
      patchEntries.value = []
      releaseEntries.value = []
      openReader.value = null
      state.value = 'empty'
      return
    }
    if (entries.value.length === 0) {
      state.value = 'loading'
    }
    errorMessage.value = ''
    const jobs = [...enabledFeeds.value].map((which) => loadSingle(which, force))
    const results = await Promise.allSettled(jobs)
    if (entries.value.length > 0) {
      state.value = 'ready'
      return
    }
    const failure = results.find((result) => result.status === 'rejected')
    if (failure !== undefined && failure.status === 'rejected') {
      state.value = 'error'
      const reason = failure.reason as unknown
      errorMessage.value =
        reason instanceof Error
          ? `No se pudieron cargar las noticias: ${reason.message}`
          : 'No se pudieron cargar las noticias.'
      return
    }
    state.value = 'empty'
  }

  // Fuerza la recarga (salta la caché del backend y del navegador).
  function refresh(): void {
    void load(true)
  }

  // Reintenta la carga tras un error.
  function retry(): void {
    void load(false)
  }

  // Activa o apaga una fuente (la última activa no se puede apagar).
  function setFeedEnabled(which: NewsFeedId, value: boolean): void {
    if (value) {
      if (enabledFeeds.value.has(which)) {
        return
      }
      const next = new Set(enabledFeeds.value)
      next.add(which)
      enabledFeeds.value = next
      page.value = 1
      if (entries.value.length === 0) {
        state.value = 'loading'
        errorMessage.value = ''
      }
      void loadSingle(which, false).then(() => {
        if (state.value === 'loading') {
          syncState()
        }
      })
      return
    }
    if (!enabledFeeds.value.has(which) || enabledFeeds.value.size <= 1) {
      return
    }
    const next = new Set(enabledFeeds.value)
    next.delete(which)
    enabledFeeds.value = next
    page.value = 1
  }

  // Pliega o despliega el panel de filtros (Escape lo cierra primero).
  function toggleFilters(): void {
    if (filtersOpen.value) {
      closeFilters()
      return
    }
    filtersOpen.value = true
    pushEscapeHandler(closeFilters)
  }

  // Cierra el panel de filtros.
  function closeFilters(): void {
    popEscapeHandler(closeFilters)
    filtersOpen.value = false
  }

  // Limpia la pila de Escape si el panel se desmonta abierto.
  onUnmounted(() => {
    popEscapeHandler(closeFilters)
    popEscapeHandler(closeReader)
  })

  // Abre un enlace en el navegador del usuario (nunca dentro de Wails).
  function openLink(url: string): void {
    void openExternalLink(url)
  }

  // Dice si la tarjeta es un parche de Java (abre notas internas en vez de web).
  function isPatchItem(item: NewsCardItem): boolean {
    return item.patchType !== undefined
  }

  // Abre un artículo: las noticias con "Leer más" van al navegador, los parches
  // abren sus notas internas y las versiones del launcher su changelog en el
  // lector (sin esto el clic no hacía nada: no hay enlace externo al que ir).
  function openArticleItem(item: NewsCardItem): void {
    if (isPatchItem(item)) {
      openPatchItem(item)
      return
    }
    if (item.kind === 'release') {
      openReleaseItem(item)
      return
    }
    setPresenceSection('news', item.title)
    openLink(item.readMoreLink)
  }

  // Rol accesible de la tarjeta (parches y versiones actúan como botón).
  function articleRole(item: NewsCardItem): string | undefined {
    return isPatchItem(item) || item.kind === 'release' ? 'button' : undefined
  }

  // Tabulación de la tarjeta (los <a> sin href no son enfocables por defecto).
  function articleTabIndex(item: NewsCardItem): number | undefined {
    return isPatchItem(item) || item.kind === 'release' ? 0 : undefined
  }

  // Etiqueta accesible de la tarjeta (anuncia que abren notas).
  function articleLabel(item: NewsCardItem): string | undefined {
    if (isPatchItem(item)) {
      return `Leer notas de ${item.title}`
    }
    if (item.kind === 'release') {
      return `Leer notas de la versión ${item.badge}`
    }
    return undefined
  }

  // Guarda un documento en la caché del lector.
  function storeDoc(id: string, html: string): void {
    readerDocs.value = { ...readerDocs.value, [id]: html }
  }

  // Marca un documento como bajando o listo.
  function markDocLoading(id: string, value: boolean): void {
    readerLoading.value = { ...readerLoading.value, [id]: value }
  }

  // Abre un parche en el lector (baja sus notas de su contentPath la primera vez).
  function openPatchItem(item: NewsCardItem): void {
    openReader.value = item
    setPresenceSection('news', item.title)
    pushEscapeHandler(closeReader)
    if (readerDocs.value[item.id] !== undefined || readerLoading.value[item.id] === true) {
      return
    }
    markDocLoading(item.id, true)
    fetchPatchDoc(item)
      .then((html) => {
        storeDoc(item.id, html)
      })
      .catch(() => {
        storeDoc(item.id, '<p>No se pudieron cargar las notas.</p>')
      })
      .finally(() => {
        markDocLoading(item.id, false)
      })
  }

  // Abre una versión en el lector (baja su changelog la primera vez: el
  // Markdown de la versión, ya renderizado y listo para v-html).
  function openReleaseItem(item: NewsCardItem): void {
    openReader.value = item
    setPresenceSection('news', item.title)
    pushEscapeHandler(closeReader)
    if (readerDocs.value[item.id] !== undefined || readerLoading.value[item.id] === true) {
      return
    }
    markDocLoading(item.id, true)
    fetchReleaseDoc(item)
      .then((html) => {
        storeDoc(item.id, html)
      })
      .catch(() => {
        storeDoc(item.id, '<p>No se pudieron cargar las notas.</p>')
      })
      .finally(() => {
        markDocLoading(item.id, false)
      })
  }

  // Cierra el lector.
  function closeReader(): void {
    popEscapeHandler(closeReader)
    openReader.value = null
    setPresenceSection('news')
  }
  function scrollGridTop(): void {
    if (typeof document === 'undefined') {
      return
    }
    document.getElementById('news-grid-top')?.scrollIntoView({ block: 'start' })
  }

  // Va a una página de la rejilla (recortada a las que existen).
  function goPage(target: number): void {
    page.value = Math.min(Math.max(1, Math.round(target)), totalPages.value)
    scrollGridTop()
  }

  // Avanza una página de la rejilla.
  function nextPage(): void {
    goPage(safePage.value + 1)
  }

  // Retrocede una página de la rejilla.
  function prevPage(): void {
    goPage(safePage.value - 1)
  }

  onMounted(() => {
    void load(false)
  })

  // Escape cierra el panel (pila global: lo de arriba cierra primero).
  useEscape(emitClose)

  return {
    entries,
    state,
    errorMessage,
    enabledFeeds,
    subtitle,
    filtersOpen,
    openReader,
    readerDocs,
    readerLoading,
    ...filters,
    heroMain,
    heroWide,
    heroSmall,
    gridItems,
    pagedGrid,
    page: safePage,
    totalPages,
    pageSizeValue,
    pageSizeOptions: PAGE_SIZE_OPTIONS,
    setPageSize,
    activeFilterCount,
    newsVisible,
    displayDate,
    gameLabel,
    patchTypeLabel,
    development,
    refresh,
    retry,
    setFeedEnabled,
    toggleFilters,
    closeFilters,
    openPatchItem,
    openReleaseItem,
    closeReader,
    openLink,
    openArticleItem,
    isPatchItem,
    articleRole,
    articleTabIndex,
    articleLabel,
    goPage,
    nextPage,
    prevPage,
  }
}
