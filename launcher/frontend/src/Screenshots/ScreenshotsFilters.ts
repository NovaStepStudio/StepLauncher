// Filtros del panel de capturas (solo estado y derivados, sin red).
// Recibe las capturas visibles y un toque que avisa al panel (para volver a
// la primera página y precargar sus miniaturas). El panel compone este estado
// con la carga del backend.
import { computed, ref } from 'vue'
import type { ComputedRef, Ref } from 'vue'
import type { UiSelectOption } from '@/Common/Components/Ui/UiSelect/UiSelect'
import type { ScreenshotItem, ScreenshotsSort } from './Types'

// Miniaturas por página (el usuario elige cuántas cargar por tanda: las
// imágenes pesan MB y una pantalla 1080p pide más que el mínimo).
export const SHOTS_PAGE_SIZE_OPTIONS: UiSelectOption[] = [
  { value: '8', label: '8 por página' },
  { value: '12', label: '12 por página' },
  { value: '16', label: '16 por página' },
  { value: '24', label: '24 por página' },
]
const DEFAULT_SHOTS_PAGE_SIZE = 8

// Opciones del desplegable de orden.
export const SHOTS_SORT_OPTIONS: UiSelectOption[] = [
  { value: 'recent', label: 'Más recientes' },
  { value: 'oldest', label: 'Más antiguas' },
  { value: 'name', label: 'Nombre A–Z' },
]

// Crea el estado de filtros para unas capturas dadas.
// initialPageSize permite que cadareuse el tamaño de página que le convenga
// (la pantalla de Capturas usa el de por defecto; un panel incrustado puede
// pedir otro sin inventar un segundo filtro).
export function useScreenshotsFilters(
  entries: ComputedRef<ScreenshotItem[]> | Ref<ScreenshotItem[]>,
  onTouch: () => void,
  initialPageSize: number = DEFAULT_SHOTS_PAGE_SIZE,
) {
  // Buscador (nombre del archivo).
  const query = ref<string>('')
  // Orden elegido.
  const sort = ref<ScreenshotsSort>('recent')
  // Página actual de la rejilla.
  const page = ref<number>(1)
  // Miniaturas por página (se elige en la barra, vuelve a la primera página).
  const pageSize = ref<number>(
    SHOTS_PAGE_SIZE_OPTIONS.some((option) => option.value === String(initialPageSize))
      ? initialPageSize
      : DEFAULT_SHOTS_PAGE_SIZE,
  )
  // Valor para el selector (el UiSelect trabaja con texto).
  const pageSizeValue = computed<string>(() => String(pageSize.value))

  // Capturas tras el buscador (sin ordenar).
  const filtered = computed<ScreenshotItem[]>(() => {
    const term = query.value.trim().toLowerCase()
    if (term === '') {
      return entries.value.slice()
    }
    return entries.value.filter((entry) => entry.name.toLowerCase().includes(term))
  })

  // Capturas ordenadas (lo que pintan la rejilla y el visor).
  const sorted = computed<ScreenshotItem[]>(() => {
    const list = filtered.value.slice()
    if (sort.value === 'name') {
      list.sort((a, b) => a.name.localeCompare(b.name, 'es'))
    } else if (sort.value === 'oldest') {
      list.sort((a, b) => a.time.localeCompare(b.time) || a.name.localeCompare(b.name, 'es'))
    } else {
      list.sort((a, b) => b.time.localeCompare(a.time) || a.name.localeCompare(b.name, 'es'))
    }
    return list
  })

  // Cuántas páginas trae la rejilla (mínimo una para no romper el paginador).
  const totalPages = computed<number>(() =>
    Math.max(1, Math.ceil(sorted.value.length / pageSize.value)),
  )

  // Página válida (si el filtro encoge, se vuelve a la última que existe).
  const safePage = computed<number>(() => Math.min(Math.max(1, page.value), totalPages.value))

  // Miniaturas de la página actual.
  const paged = computed<ScreenshotItem[]>(() => {
    const start = (safePage.value - 1) * pageSize.value
    return sorted.value.slice(start, start + pageSize.value)
  })

  // Elige cuántas miniaturas trae cada página (solo valen las de la lista;
  // vuelve a la primera página).
  function setPageSize(value: string): void {
    const parsed = Number.parseInt(value, 10)
    if (SHOTS_PAGE_SIZE_OPTIONS.some((option) => option.value === String(parsed))) {
      pageSize.value = parsed
      page.value = 1
      onTouch()
    }
  }

  // Escribe el buscador (filtrado en vivo, vuelve a la primera página).
  function setQuery(value: string): void {
    query.value = value
    page.value = 1
    onTouch()
  }

  // Elige el orden (solo valen los de la lista, vuelve a la primera página).
  function setSort(value: string): void {
    if (value === 'recent' || value === 'oldest' || value === 'name') {
      sort.value = value
      page.value = 1
      onTouch()
    }
  }

  // Limpia el buscador (vuelve a la primera página).
  function clearFilters(): void {
    query.value = ''
    page.value = 1
    onTouch()
  }

  // Va a una página de la rejilla (recortada a las que existen).
  function goPage(target: number): void {
    page.value = Math.min(Math.max(1, Math.round(target)), totalPages.value)
    onTouch()
  }

  // Avanza una página de la rejilla.
  function nextPage(): void {
    goPage(safePage.value + 1)
  }

  // Retrocede una página de la rejilla.
  function prevPage(): void {
    goPage(safePage.value - 1)
  }

  // Lleva la rejilla a la página donde vive una captura (al cerrar el visor).
  function goPageOfItem(id: string): void {
    const at = sorted.value.findIndex((entry) => entry.id === id)
    if (at !== -1) {
      goPage(Math.floor(at / pageSize.value) + 1)
    }
  }

  return {
    query,
    sort,
    filtered,
    sorted,
    paged,
    page: safePage,
    totalPages,
    pageSizeValue,
    pageSizeOptions: SHOTS_PAGE_SIZE_OPTIONS,
    setPageSize,
    setQuery,
    setSort,
    clearFilters,
    goPage,
    nextPage,
    prevPage,
    goPageOfItem,
  }
}
