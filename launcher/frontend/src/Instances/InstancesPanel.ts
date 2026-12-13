// Lógica del panel de instancias (dominio Instances): lista, alta y detalle.
// Las instancias viven en el backend (una carpeta por instancia con sus
// versiones); aquí solo se pintan, filtran y piden sus acciones. El detalle
// lleva su propia lógica (InstanceDetail): el panel solo guarda qué
// instancia está abierta. Los textos van en la plantilla.
import { computed, onUnmounted, ref, watch } from 'vue'
import type { UiSelectOption } from '@/Common/Components/Ui/UiSelect/UiSelect'
import { notify } from '@/Common/Components/Ui/Index'
import { popEscapeHandler, pushEscapeHandler, useEscape } from '@/Common/Composables/Escape'
import { setPresenceSection } from '@/Common/Composables/RichPresence'
import { displayPercent, useDownloads } from '@/Downloads/Index'
import {
  getGameInstance,
  installedGameInstanceLoader,
  launchGameInstance,
  listGameInstances,
  listProvisioningInstances,
  loadGameInstanceAsset,
  updateGameInstanceMetadata,
  type GameInstance,
  type InstanceDetail,
  type ProvisionCard,
} from '@/Common/NativeWails/Index'
import { formatPlayTime, formatRelativeDate } from './Format'
import type { InstancesLayout, InstancesSort, InstancesView } from './Types'

// Opciones de orden de la lista.
export const INSTANCES_SORT_OPTIONS: UiSelectOption[] = [
  { value: 'name', label: 'Por nombre' },
  { value: 'recent', label: 'Última vez jugada' },
  { value: 'playtime', label: 'Más jugadas' },
]

// Crea el estado del panel. Recibe el cierre ya cableado desde el .vue.
export function useInstancesPanel(emitClose: () => void) {
  // Instancias del backend (solo lectura).
  const entries = ref<GameInstance[]>([])
  // Fichas completas por nombre (para leer la versión a jugar de cada una).
  const details = ref<Record<string, InstanceDetail>>({})
  // Creaciones por modpack en curso (solo informan).
  const provisioning = ref<ProvisionCard[]>([])
  // Estado del panel.
  const state = ref<'loading' | 'ready' | 'empty' | 'error'>('loading')
  // Error de carga (vacío = sin error).
  const errorMessage = ref<string>('')
  // Vista visible (lista, alta o detalle).
  const view = ref<InstancesView>('list')
  // Instancia abierta en el detalle (vacío = ninguna).
  const selectedName = ref<string>('')
  // Buscador (nombre, título o grupo).
  const query = ref<string>('')
  // Filtro por grupo (todos mandan por defecto).
  const groupFilter = ref<string>('all')
  // Orden de la lista.
  const sort = ref<InstancesSort>('name')
  // Densidad de la lista (tarjetas o filas).
  const layout = ref<InstancesLayout>('cards')

  // Fija el orden desde el selector (solo valen los conocidos).
  function setSort(value: string): void {
    if (value === 'name' || value === 'recent' || value === 'playtime') {
      sort.value = value
    }
  }

  // Cambia la densidad de la lista.
  function setLayout(value: string): void {
    if (value === 'cards' || value === 'rows') {
      layout.value = value
    }
  }

  // Iconos resueltos (nombre → data URL).
  const iconUrls = ref<Record<string, string>>({})
  // Fondos resueltos (nombre → data URL).
  const bannerUrls = ref<Record<string, string>>({})
  // Modloader instalado por instancia (nombre → etiqueta).
  const loaderLabels = ref<Record<string, string>>({})
  // Lanzando desde una tarjeta (nombre en curso).
  const playingName = ref<string>('')
  // Sello de la carga de arte en curso (recargar cancela la anterior).
  let artToken = 0

  // Grupos leídos de las instancias reales (sin lista fija).
  const groupOptions = computed<UiSelectOption[]>(() => {
    const seen = new Set<string>()
    for (const entry of entries.value) {
      if (entry.group.trim() !== '') {
        seen.add(entry.group.trim())
      }
    }
    const options: UiSelectOption[] = [{ value: 'all', label: 'Todos los grupos' }]
    for (const group of Array.from(seen).sort((left, right) => left.localeCompare(right, 'es'))) {
      options.push({ value: group, label: group })
    }
    return options
  })

  // Grupos con recuentos (pastillas de filtro rápido).
  const groupChips = computed<{ name: string; count: number }[]>(() => {
    const counts = new Map<string, number>()
    for (const entry of entries.value) {
      const group = entry.group.trim()
      if (group !== '') {
        counts.set(group, (counts.get(group) ?? 0) + 1)
      }
    }
    return Array.from(counts.entries())
      .sort((left, right) => left[0].localeCompare(right[0], 'es'))
      .map(([name, count]) => ({ name, count }))
  })

  // Instancias según buscador, grupo y orden (fijadas y favoritas primero).
  const sorted = computed<GameInstance[]>(() => {
    const term = query.value.trim().toLowerCase()
    const list = entries.value.filter((entry) => {
      if (groupFilter.value !== 'all' && entry.group.trim() !== groupFilter.value) {
        return false
      }
      if (term === '') {
        return true
      }
      return (
        entry.name.toLowerCase().includes(term) ||
        entry.title.toLowerCase().includes(term) ||
        entry.group.toLowerCase().includes(term) ||
        entry.tags.some((tag) => tag.toLowerCase().includes(term))
      )
    })
    list.sort((first, second) => {
      if (first.pinned !== second.pinned) {
        return first.pinned ? -1 : 1
      }
      if (first.favorite !== second.favorite) {
        return first.favorite ? -1 : 1
      }
      if (sort.value === 'recent') {
        const byDate = (second.lastPlayed === '' ? '' : second.lastPlayed).localeCompare(
          first.lastPlayed === '' ? '' : first.lastPlayed,
        )
        if (byDate !== 0) {
          return byDate
        }
      } else if (sort.value === 'playtime' && second.playTime !== first.playTime) {
        return second.playTime - first.playTime
      }
      return first.name.localeCompare(second.name, 'es')
    })
    return list
  })

  // Resumen de toda la colección (una línea de cifras).
  const summary = computed<{ label: string; value: string }[]>(() => {
    let versions = 0
    let playSeconds = 0
    let lastSeen = ''
    for (const entry of entries.value) {
      versions += entry.versions.length
      playSeconds += entry.playTime
      if (entry.lastPlayed !== '' && entry.lastPlayed > lastSeen) {
        lastSeen = entry.lastPlayed
      }
    }
    return [
      {
        label: entries.value.length === 1 ? 'Instancia' : 'Instancias',
        value: String(entries.value.length),
      },
      { label: 'Versiones', value: String(versions) },
      { label: 'Tiempo jugado', value: formatPlayTime(playSeconds) },
      { label: 'Última sesión', value: lastSeen === '' ? 'Nunca' : formatRelativeDate(lastSeen) },
    ]
  })

  // Icono resuelto de una instancia (vacío = aún cargando o sin icono).
  function iconUrlFor(entry: GameInstance): string {
    return iconUrls.value[entry.name] ?? ''
  }

  function descriptionFor(name: string): string {
    return details.value[name]?.description ?? ''
  }

  // Fondo resuelto de una instancia (vacío = aún cargando o sin fondo).
  function bannerUrlFor(entry: GameInstance): string {
    return bannerUrls.value[entry.name] ?? ''
  }

  // Modloader instalado (vacío = vainilla o aún cargando).
  function loaderLabelFor(entry: GameInstance): string {
    return loaderLabels.value[entry.name] ?? ''
  }

  // Versión configurada para jugar de una instancia (vacía = sin fijar).
  function playVersionFor(name: string): string {
    return details.value[name]?.settings.version ?? ''
  }

  // Carga el arte de la lista (icono + fondo con un solo detalle por
  // instancia, para leer su versión a jugar) y los modloaders en paralelo.
  async function ensureArtwork(): Promise<void> {
    const mine = (artToken += 1)
    const next: Record<string, InstanceDetail> = {}
    for (const entry of entries.value) {
      if (mine !== artToken) {
        return
      }
      const known = details.value[entry.name]
      if (known !== undefined && iconUrls.value[entry.name] !== undefined && bannerUrls.value[entry.name] !== undefined) {
        next[entry.name] = known
        continue
      }
      const detail = known ?? (await getGameInstance(entry.name))
      if (mine !== artToken) {
        return
      }
      if (detail !== null) {
        next[entry.name] = detail
        const icon = detail.icon.trim() !== '' ? await loadGameInstanceAsset(detail.icon) : null
        const banner = detail.banner.trim() !== '' ? await loadGameInstanceAsset(detail.banner) : null
        if (mine !== artToken) {
          return
        }
        iconUrls.value = { ...iconUrls.value, [entry.name]: icon ?? '' }
        bannerUrls.value = { ...bannerUrls.value, [entry.name]: banner ?? '' }
      }
    }
    details.value = next
    const labels = await Promise.all(
      entries.value.map(async (entry) => {
        const installed = await installedGameInstanceLoader(entry.name)
        return {
          name: entry.name,
          label: installed !== null && installed.loader !== '' ? `${installed.loader} ${installed.loaderVersion}`.trim() : '',
        }
      }),
    )
    if (mine !== artToken) {
      return
    }
    const nextLabels: Record<string, string> = { ...loaderLabels.value }
    for (const item of labels) {
      nextLabels[item.name] = item.label
    }
    loaderLabels.value = nextLabels
  }

  // Descarga compartida (para marcar la tarjeta que la recibe).
  const { download: sharedDownload } = useDownloads()

  // La tarjeta recibe la descarga en curso (no se puede jugar esa versión).
  function downloadForInstance(name: string): boolean {
    const target = sharedDownload.value
    if (target === null || target.instanceName !== name) {
      return false
    }
    if (target.loaderPending) {
      return true
    }
    const install = target.loaderInstall
    if (install !== null && !install.done && install.error === '') {
      return true
    }
    return (
      target.state === 'pending' ||
      target.state === 'downloading' ||
      target.state === 'paused' ||
      target.state === 'verifying' ||
      target.state === 'redownloading'
    )
  }

  // Progreso visible de la descarga hacia una instancia (0 = ninguna).
  function downloadPercentFor(name: string): number {
    const target = sharedDownload.value
    if (target === null || target.instanceName !== name) {
      return 0
    }
    return displayPercent(target.state, target.percent)
  }

  // Texto del botón de juego de una tarjeta.
  function playLabelFor(entry: GameInstance): string {
    if (playingName.value === entry.name) {
      return 'Abriendo…'
    }
    return downloadForInstance(entry.name) ? 'Descargando…' : 'Jugar'
  }

  // No se puede jugar ahora mismo: ya hay un Minecraft abriendo, o la versión
  // que esta instancia tiene fijada es justo la que se está descargando (si se
  // descarga otra, la fijada sigue en disco y se puede jugar).
  function playDisabledFor(entry: GameInstance): boolean {
    if (playingName.value !== '') {
      return true
    }
    const target = sharedDownload.value
    if (target === null || target.instanceName !== entry.name) {
      return false
    }
    const wanted = playVersionFor(entry.name)
    return wanted === '' || target.version === wanted
  }

  // Juega una instancia desde su tarjeta (bloqueada si se descarga).
  async function playFromCard(name: string): Promise<void> {
    if (playingName.value !== '') {
      return
    }
    if (downloadForInstance(name)) {
      notify({ type: 'danger', title: 'Descarga en curso', message: 'Espera a que termine para jugar.' })
      return
    }
    playingName.value = name
    try {
      const launched = await launchGameInstance(name)
      if (launched.resp === null) {
        notify({ type: 'danger', title: 'No se pudo iniciar', message: launched.error ?? 'Revisa el lanzamiento e inténtalo de nuevo.' })
        return
      }
      notify({ type: 'success', title: 'Minecraft abierto', message: `Jugando ${name}.` })
    } finally {
      playingName.value = ''
    }
  }

  // Marca o desmarca favorita o fijada desde su tarjeta.
  async function toggleCardFlag(entry: GameInstance, kind: 'favorite' | 'pinned'): Promise<void> {
    const current = await getGameInstance(entry.name)
    if (current === null) {
      notify({ type: 'danger', title: 'Sin backend', message: 'No se pudo leer la instancia.' })
      return
    }
    const failure = await updateGameInstanceMetadata(entry.name, {
      title: current.title,
      description: current.description,
      icon: current.icon,
      banner: current.banner,
      group: current.group,
      tags: current.tags,
      favorite: kind === 'favorite' ? !current.favorite : current.favorite,
      pinned: kind === 'pinned' ? !current.pinned : current.pinned,
    })
    if (failure !== null) {
      notify({ type: 'danger', title: 'No se pudo guardar', message: failure })
      return
    }
    await load()
  }

  // Carga las instancias del backend.
  async function load(): Promise<void> {
    if (entries.value.length === 0) {
      state.value = 'loading'
    }
    errorMessage.value = ''
    try {
      const [listed, creating] = await Promise.all([listGameInstances(), listProvisioningInstances()])
      entries.value = listed
      provisioning.value = creating
      state.value = entries.value.length === 0 ? 'empty' : 'ready'
    } catch (error) {
      state.value = 'error'
      errorMessage.value =
        error instanceof Error ? `No se pudieron cargar las instancias: ${error.message}` : 'No se pudieron cargar las instancias.'
      return
    }
    await ensureArtwork()
  }

  // Fuerza la recarga.
  function refresh(): void {
    void load()
  }

  // Reintenta la carga tras un error.
  function retry(): void {
    void load()
  }

  // Limpia el buscador y los filtros.
  function clearFilters(): void {
    query.value = ''
    groupFilter.value = 'all'
  }

  // Elige un grupo desde su pastilla.
  function pickGroup(name: string): void {
    groupFilter.value = groupFilter.value === name ? 'all' : name
  }

  // Abre el alta.
  function openCreate(): void {
    selectedName.value = ''
    view.value = 'create'
    setPresenceSection('instances')
    pushEscapeHandler(closeTop)
  }

  // Abre el detalle de una instancia.
  function openDetail(name: string): void {
    selectedName.value = name
    view.value = 'detail'
    setPresenceSection('instances', name)
    pushEscapeHandler(closeTop)
  }

  // Cierra lo de arriba (detalle o alta) y vuelve a la lista.
  function closeTop(): void {
    popEscapeHandler(closeTop)
    view.value = 'list'
    selectedName.value = ''
    setPresenceSection('instances')
    void load()
  }

  // Tras crear: vuelve a la lista recargada. Los modpacks tardan un poco más
  // en quedar registrados, así que se repite la carga unas veces para refrescar
  // la lista sin tener que cerrar y abrir el panel.
  function afterCreated(): void {
    closeTop()
    let tries = 0
    const timer = window.setInterval(() => {
      tries += 1
      void load()
      if (tries >= 6) {
        window.clearInterval(timer)
      }
    }, 1500)
  }

  // Tras borrar en el detalle: vuelve a la lista recargada.
  function afterDeleted(): void {
    closeTop()
  }

  // Subtítulo vivo del encabezado (cuenta de instancias).
  const headerSubtitle = computed<string>(() => {
    if (entries.value.length === 0) {
      return 'Aún no hay instancias creadas'
    }
    return entries.value.length === 1 ? '1 instancia guardada' : `${entries.value.length} instancias guardadas`
  })

  // Limpia la pila de Escape si el panel se desmonta con algo abierto.
  onUnmounted(() => {
    popEscapeHandler(closeTop)
  })

  // Carga inicial al abrir.
  void load()

  // Mientras haya creaciones de modpack en curso, refresca periódicamente la
  // lista para que la instancia aparezca en cuanto el backend la libere.
  let pollTimer: number | null = null
  watch(provisioning, (value) => {
    if (pollTimer !== null) {
      window.clearInterval(pollTimer)
      pollTimer = null
    }
    if (value.length > 0) {
      pollTimer = window.setInterval(() => {
        void load()
      }, 3000)
    }
  }, { immediate: true })

  onUnmounted(() => {
    if (pollTimer !== null) {
      window.clearInterval(pollTimer)
      pollTimer = null
    }
  })

  // Escape cierra el detalle/alta primero y luego el panel.
  useEscape(requestClose)

  // Cierra lo de arriba; si no hay, cierra el panel.
  function requestClose(): void {
    if (view.value !== 'list') {
      closeTop()
      return
    }
    emitClose()
  }

  return {
    entries,
    provisioning,
    state,
    errorMessage,
    view,
    selectedName,
    query,
    groupFilter,
    groupOptions,
    groupChips,
    pickGroup,
    sort,
    setSort,
    sortOptions: INSTANCES_SORT_OPTIONS,
    layout,
    setLayout,
    layoutOptions: [
      { value: 'cards', label: 'Tarjetas' },
      { value: 'rows', label: 'Filas' },
    ],
    sorted,
    summary,
    iconUrlFor,
    descriptionFor,
    bannerUrlFor,
    loaderLabelFor,
    playVersionFor,
    playingName,
    playFromCard,
    playLabelFor,
    playDisabledFor,
    downloadForInstance,
    downloadPercentFor,
    toggleCardFlag,
    formatPlayTime,
    headerSubtitle,
    refresh,
    retry,
    clearFilters,
    openCreate,
    openDetail,
    afterCreated,
    afterDeleted,
    backToList: closeTop,
    requestClose,
  }
}