// Filtros del panel de noticias (solo estado y derivados, sin red).
// Recibe las noticias visibles y un toque que avisa al panel (para volver a
// la primera página). El panel compone este estado con las fuentes.
import { computed, ref } from 'vue'
import type { ComputedRef, Ref } from 'vue'
import type { UiSelectOption } from '@/Common/Components/Ui/UiSelect/UiSelect'
import type { NewsCardItem, NewsSort } from './Types'
import { gameLabel, patchTypeLabel } from './NewsSources'

// Opciones del desplegable de orden.
const SORT_OPTIONS: UiSelectOption[] = [
  { value: 'recent', label: 'Más recientes' },
  { value: 'az', label: 'A–Z' },
  { value: 'za', label: 'Z–A' },
]

// Crea el estado de filtros para unas noticias dadas.
export function useNewsFilters(entries: ComputedRef<NewsCardItem[]> | Ref<NewsCardItem[]>, onTouch: () => void) {
  // Buscador (titular, resumen, edición y versión).
  const query = ref<string>('')
  // Orden elegido.
  const sort = ref<NewsSort>('recent')
  // Juegos, ediciones y tipos elegidos (vacío = sin filtrar).
  const selectedGames = ref<Set<string>>(new Set())
  const selectedEditions = ref<Set<string>>(new Set())
  const selectedPatchTypes = ref<Set<string>>(new Set())

  // Juegos presentes (para los filtros, con etiqueta visible).
  const availableGames = computed<string[]>(() => {
    const seen = new Set<string>()
    for (const entry of entries.value) {
      for (const game of entry.games) {
        seen.add(game)
      }
    }
    return [...seen].sort((a, b) => gameLabel(a).localeCompare(gameLabel(b), 'es'))
  })

  // Ediciones presentes.
  const availableEditions = computed<string[]>(() => {
    const seen = new Set<string>()
    for (const entry of entries.value) {
      if (entry.category.trim() !== '') {
        seen.add(entry.category)
      }
    }
    return [...seen].sort((a, b) => a.localeCompare(b, 'es'))
  })

  // Tipos de parche presentes (solo la fuente de parches los trae).
  const availablePatchTypes = computed<string[]>(() => {
    const seen = new Set<string>()
    for (const entry of entries.value) {
      if (entry.patchType !== undefined && entry.patchType !== '') {
        seen.add(entry.patchType)
      }
    }
    return [...seen].sort((a, b) => patchTypeLabel(a).localeCompare(patchTypeLabel(b), 'es'))
  })

  // Noticias tras buscador y filtros (sin ordenar).
  const filtered = computed<NewsCardItem[]>(() => {
    const term = query.value.trim().toLowerCase()
    return entries.value.filter((entry) => {
      if (selectedGames.value.size > 0 && !entry.games.some((game) => selectedGames.value.has(game))) {
        return false
      }
      if (selectedEditions.value.size > 0 && !selectedEditions.value.has(entry.category)) {
        return false
      }
      if (
        selectedPatchTypes.value.size > 0 &&
        (entry.patchType === undefined || !selectedPatchTypes.value.has(entry.patchType))
      ) {
        return false
      }
      if (term === '') {
        return true
      }
      return (
        entry.title.toLowerCase().includes(term) ||
        entry.text.toLowerCase().includes(term) ||
        entry.category.toLowerCase().includes(term) ||
        entry.badge.toLowerCase().includes(term)
      )
    })
  })

  // Noticias ordenadas (lo que pintan héroe y rejilla).
  const sorted = computed<NewsCardItem[]>(() => {
    const list = [...filtered.value]
    if (sort.value === 'az') {
      list.sort((a, b) => a.title.localeCompare(b.title, 'es'))
    } else if (sort.value === 'za') {
      list.sort((a, b) => b.title.localeCompare(a.title, 'es'))
    } else {
      list.sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title, 'es'))
    }
    return list
  })

  // Cuántos filtros hay activos (insignia del botón).
  const activeFilterCount = computed<number>(
    () => selectedGames.value.size + selectedEditions.value.size + selectedPatchTypes.value.size,
  )

  // Escribe el buscador (filtrado en vivo).
  function setQuery(value: string): void {
    query.value = value
    onTouch()
  }

  // Elige el orden (solo valen los de la lista).
  function setSort(value: string): void {
    if (value === 'az' || value === 'za' || value === 'recent') {
      sort.value = value
      onTouch()
    }
  }

  // Marca o desmarca un juego del filtro.
  function toggleGame(game: string): void {
    const next = new Set(selectedGames.value)
    if (next.has(game)) {
      next.delete(game)
    } else {
      next.add(game)
    }
    selectedGames.value = next
    onTouch()
  }

  // Marca o desmarca una edición del filtro.
  function toggleEdition(edition: string): void {
    const next = new Set(selectedEditions.value)
    if (next.has(edition)) {
      next.delete(edition)
    } else {
      next.add(edition)
    }
    selectedEditions.value = next
    onTouch()
  }

  // Marca o desmarca un tipo de parche.
  function togglePatchType(type: string): void {
    const next = new Set(selectedPatchTypes.value)
    if (next.has(type)) {
      next.delete(type)
    } else {
      next.add(type)
    }
    selectedPatchTypes.value = next
    onTouch()
  }

  // Fija un juego del filtro (lo usan los switches del drawer).
  function setGameFilter(game: string, value: boolean): void {
    const next = new Set(selectedGames.value)
    if (value) {
      next.add(game)
    } else {
      next.delete(game)
    }
    selectedGames.value = next
    onTouch()
  }

  // Fija una edición del filtro (lo usan los switches del drawer).
  function setEditionFilter(edition: string, value: boolean): void {
    const next = new Set(selectedEditions.value)
    if (value) {
      next.add(edition)
    } else {
      next.delete(edition)
    }
    selectedEditions.value = next
    onTouch()
  }

  // Fija un tipo de parche (lo usan los switches del drawer).
  function setPatchTypeFilter(type: string, value: boolean): void {
    const next = new Set(selectedPatchTypes.value)
    if (value) {
      next.add(type)
    } else {
      next.delete(type)
    }
    selectedPatchTypes.value = next
    onTouch()
  }

  // Limpia buscador y filtros de golpe.
  function clearFilters(): void {
    query.value = ''
    selectedGames.value = new Set()
    selectedEditions.value = new Set()
    selectedPatchTypes.value = new Set()
    onTouch()
  }

  return {
    query,
    sort,
    sortOptions: SORT_OPTIONS,
    selectedGames,
    selectedEditions,
    selectedPatchTypes,
    availableGames,
    availableEditions,
    availablePatchTypes,
    filtered,
    sorted,
    activeFilterCount,
    setQuery,
    setSort,
    toggleGame,
    toggleEdition,
    togglePatchType,
    setGameFilter,
    setEditionFilter,
    setPatchTypeFilter,
    clearFilters,
  }
}
