// Lógica de la pestaña "Mods" del detalle de una instancia.
// Es su propio bloque: lee los mods instalados de la carpeta, los enciende
// o apaga, los enseña en el explorador y los borra en dos toques. Solo
// necesita el nombre de la instancia, así que no depende del padre (que
// mientras tanto puede recargar la ficha sin tocar esto).
import { computed, onMounted, ref, watch } from 'vue'
import { notify } from '@/Common/Components/Ui/Index'
import {
  CONTENT_KIND_LABELS,
  deleteGameInstanceMod,
  getContentIconData,
  listGameInstanceMods,
  revealGameInstanceMod,
  setGameInstanceModEnabled,
  type InstalledInstanceMod,
} from '@/Common/NativeWails/Index'
import { formatBytesMb } from '@/Common/Format'

// Props de la pestaña.
export interface InstanceModsProps {
  // Instancia abierta.
  name: string
  // Modloader instalado (nulo = vainilla).
  hasLoader: boolean
}

// Crea el estado de la pestaña.
export function useInstanceMods(props: InstanceModsProps) {
  // Mods instalados en la instancia.
  const mods = ref<InstalledInstanceMod[]>([])
  // Leyendo la carpeta de la instancia.
  const loading = ref<boolean>(false)
  // Iconos extraídos (clave tipo:nombre -> url relativa).
  const iconByMod = ref<Record<string, string>>({})
  // Búsqueda y paginación del listado de contenido.
  const query = ref<string>('')
  const selectedKinds = ref<string[]>([])
  const pageSize = ref<string>('25')
  const currentPage = ref<number>(1)
  const PAGE_SIZE_OPTIONS = ['10', '25', '50', '100']

  // Kinds disponibles para filtrar (solo los que existen).
  const KIND_OPTIONS = computed<string[]>(() => {
    const set = new Set<string>()
    for (const mod of mods.value) set.add(mod.kind)
    return [...set].sort()
  })
  // Mod marcado para borrar (pide el segundo toque).
  const armedRemove = ref<string>('')
  // Aviso de que no hay nada instalado.
  const errorMessage = ref<string>('')
  // Clave estable de un contenido (tipo + nombre).
  function keyOf(mod: InstalledInstanceMod): string {
    return `${mod.kind}:${mod.name}`
  }

  // Título legible del tipo de contenido (las etiquetas son del puente).
  function kindLabel(kind: string): string {
    return CONTENT_KIND_LABELS[kind] ?? kind
  }

  // Tamaño legible de un contenido.
  function sizeLabel(mod: InstalledInstanceMod): string {
    return formatBytesMb(mod.size)
  }

  // Normaliza el texto de búsqueda.
  const normalizedQuery = computed<string>(() => query.value.trim().toLowerCase())

  // Modos filtrados por buscador.
  const filteredMods = computed<InstalledInstanceMod[]>(() => {
    const q = normalizedQuery.value
    return mods.value.filter((mod) => {
      if (selectedKinds.value.length > 0 && !selectedKinds.value.includes(mod.kind)) {
        return false
      }
      if (q === '') return true
      const title = (mod.modrinthTitle || mod.title || mod.name).toLowerCase()
      const kind = (CONTENT_KIND_LABELS[mod.kind] ?? mod.kind).toLowerCase()
      return title.includes(q) || mod.name.toLowerCase().includes(q) || kind.includes(q)
    })
  })

  const pageSizeNumber = computed<number>(() => {
    const parsed = Number(pageSize.value)
    if (!Number.isFinite(parsed)) return 25
    return Math.max(1, Math.round(parsed))
  })

  const totalPages = computed<number>(() => {
    if (filteredMods.value.length === 0) return 1
    return Math.max(1, Math.ceil(filteredMods.value.length / pageSizeNumber.value))
  })

  const currentPageClamped = computed<number>(() => Math.min(Math.max(1, currentPage.value), totalPages.value))

  const pagedMods = computed<InstalledInstanceMod[]>(() => {
    const start = (currentPageClamped.value - 1) * pageSizeNumber.value
    return filteredMods.value.slice(start, start + pageSizeNumber.value)
  })

  // Lista separada por tipo para los elementos de la página actual.
  const groups = computed<{ kind: string; label: string; items: InstalledInstanceMod[] }[]>(() => {
    const buckets = new Map<string, InstalledInstanceMod[]>()
    for (const mod of pagedMods.value) {
      const list = buckets.get(mod.kind)
      if (list === undefined) {
        buckets.set(mod.kind, [mod])
      } else {
        list.push(mod)
      }
    }
    return Array.from(buckets.entries())
      .sort((left, right) => left[0].localeCompare(right[0]))
      .map(([kind, items]) => ({ kind, label: kindLabel(kind), items }))
  })

  // Total de contenidos instalados (sin filtrar).
  const total = computed<number>(() => mods.value.length)

  // Icono resuelto para un contenido ("" si no hay).
  function iconFor(mod: InstalledInstanceMod): string {
    return iconByMod.value[`${mod.kind}:${mod.name}`] ?? ''
  }

  // Resuelve los iconos con el backend.
  async function loadIcons(list: InstalledInstanceMod[]): Promise<void> {
    const entries = await Promise.all(
      list.map(async (mod) => {
        try {
          const url = await getContentIconData('instance', props.name, mod.kind, mod.name)
          return [`${mod.kind}:${mod.name}`, url] as const
        } catch {
          return [`${mod.kind}:${mod.name}`, ''] as const
        }
      }),
    )
    const next = { ...iconByMod.value }
    for (const [key, value] of entries) {
      if (value !== '') next[key] = value
    }
    iconByMod.value = next
  }

  // Hay alguno apagado (aviso útil).
  const disabledCount = computed<number>(() => mods.value.filter((mod) => !mod.enabled).length)

  // Cambio de página si the user lo pide.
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

  // Relee los contenidos instalados.
  async function refresh(): Promise<void> {
    loading.value = true
    errorMessage.value = ''
    try {
      mods.value = await listGameInstanceMods(props.name)
      currentPage.value = 1
      iconByMod.value = {}
      void loadIcons(mods.value)
    } finally {
      loading.value = false
    }
  }

  // Enciende o apaga un contenido al toque.
  async function toggle(mod: InstalledInstanceMod): Promise<void> {
    const ok = await setGameInstanceModEnabled(props.name, mod.kind, mod.name, !mod.enabled)
    if (!ok) {
      notify({ type: 'danger', title: 'Sin backend', message: 'No se pudo cambiar ese contenido.' })
      return
    }
    await refresh()
  }

  // Borra un contenido en dos toques (el primero arma, el segundo borra).
  async function remove(mod: InstalledInstanceMod): Promise<void> {
    const key = keyOf(mod)
    if (armedRemove.value !== key) {
      armedRemove.value = key
      return
    }
    armedRemove.value = ''
    const ok = await deleteGameInstanceMod(props.name, mod.kind, mod.name)
    if (!ok) {
      notify({ type: 'danger', title: 'Sin backend', message: 'No se pudo borrar ese contenido.' })
      return
    }
    notify({ type: 'success', title: 'Borrado', message: mod.title })
    await refresh()
  }

  // Enseña un contenido en el explorador.
  function reveal(mod: InstalledInstanceMod): void {
    void revealGameInstanceMod(props.name, mod.kind, mod.name)
  }

  // ¿Hay modloader instalado? (vivo: puede llegar después de abrir la pestaña).
  const hasLoader = computed<boolean>(() => props.hasLoader)

  // Recarga al abrir la pestaña.
  onMounted(() => {
    void refresh()
  })

  // Reset de página al cambiar filtros.
  watch([query, pageSize, selectedKinds], () => {
    currentPage.value = 1
  })

  // Activa/desactiva un filtro de tipo.
  function toggleKind(kind: string): void {
    if (selectedKinds.value.includes(kind)) {
      selectedKinds.value = selectedKinds.value.filter((item) => item !== kind)
    } else {
      selectedKinds.value = [...selectedKinds.value, kind]
    }
  }

  // Etiqueta legible del tipo de kind.
  function kindLabelForChip(kind: string): string {
    return kind === 'mod' ? 'Mods' : kind === 'resourcepack' ? 'Texturas' : kind === 'shader' ? 'Shaders' : kind
  }

  return {
    mods,
    loading,
    armedRemove,
    errorMessage,
    groups,
    filteredCount: filteredMods.value.length,
    total,
    disabledCount,
    hasLoader,
    keyOf,
    sizeLabel,
    iconFor,
    PAGE_SIZE_OPTIONS,
    KIND_OPTIONS,
    kindLabelForChip,
    selectedKinds,
    toggleKind,
    query,
    pageSize,
    currentPage: currentPageClamped,
    totalPages,
    setPage,
    prevPage,
    nextPage,
    refresh,
    toggle,
    remove,
    reveal,
  }
}