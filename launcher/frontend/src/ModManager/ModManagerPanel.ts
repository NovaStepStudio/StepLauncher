// Lógica del panel de gestión de mods instalados.
// Permite listar, activar/apagar, enseñar en el explorador y borrar los mods
// instalados en el juego global o en cualquiera de las instancias. No toca el
// navegador de Modrinth (Mods): aquí solo se gestiona lo ya instalado.
import { computed, onMounted, ref, watch } from 'vue'
import { notify } from '@/Common/Components/Ui/Index'
import { useEscape } from '@/Common/Composables/Escape'
import { refreshMenuAvailability } from '@/Common/Composables/MenuAvailability'
import { CONTENT_KIND_LABELS, openExternalLink } from '@/Common/NativeWails/Index'
import type { InstalledContent } from '@/Common/NativeWails/Index'
import type { ScreenshotItem } from '@/Screenshots/Types'
import type { ModProject, ModVersion } from '@/Mods/Index'
import { fetchModrinthProject, fetchModrinthVersions, modrinthLoaderLabel, modrinthProjectUrl, renderModrinthMarkdown } from '@/Mods/Index'
import { resolveModrinthUrl } from '@/Mods/Markdown'
import {
  copyInstalledContent,
  deleteInstalledContent,
  getContentIconData,
  listGameInstances,
  listInstalledContent,
  moveInstalledContent,
  revealInstalledContent,
  setInstalledContentEnabled,
} from '@/Common/NativeWails/Index'
import type { GameInstance } from '@/Common/NativeWails/Index'
import { formatBytesMb } from '@/Common/Format'


// Destino genérico del listado.
interface TargetOption {
  value: string
  label: string
}

// Crea el estado del panel. Recibe el cierre ya cableado desde el .vue.
export function useModManagerPanel(emitClose: () => void) {
  // Instancias disponibles para el selector.
  const instances = ref<GameInstance[]>([])
  const loadingInstances = ref<boolean>(false)

  // Destino elegido: 'global' o el nombre de una instancia.
  const target = ref<string>('global')
  // Contenido instalado (todos los kinds) del destino actual.
  const items = ref<InstalledContent[]>([])
  const loading = ref<boolean>(false)
  const errorMessage = ref<string>('')

  // Búsqueda y paginación.
  const query = ref<string>('')
  const pageSize = ref<string>('25')
  const currentPage = ref<number>(1)

  // Iconos extraídos (clave kind:name -> data URL).
  const iconByMod = ref<Record<string, string>>({})
  // Mod marcado para borrar (pide segundo toque).
  const armedRemove = ref<string>('')
  // Mod en modo mover (muestra la barra de destino).
  const movingKey = ref<string>('')
  // Destino para mover el mod seleccionado.
  const moveTarget = ref<string>('')

  // Opciones del selector de destino.
  const targetOptions = computed<TargetOption[]>(() => {
    const out: TargetOption[] = [{ value: 'global', label: 'Juego global' }]
    for (const instance of [...instances.value].sort((left, right) =>
      (left.title || left.name).localeCompare(right.title || right.name, 'es'),
    )) {
      out.push({ value: instance.name, label: instance.title !== '' ? instance.title : instance.name })
    }
    return out
  })

  // Opciones de destino para mover, excluyendo el actual.
  const moveOptions = computed<TargetOption[]>(() =>
    targetOptions.value.filter((option) => option.value !== target.value),
  )

  // Destino actual descompuesto para el puente nativo.
  function destinationOf(): { destination: 'global' | 'instance'; instance: string } {
    if (target.value === 'global') {
      return { destination: 'global', instance: '' }
    }
    return { destination: 'instance', instance: target.value }
  }

  // Solo se gestionan mods (no shaders ni paquetes de recursos).
  const mods = computed<InstalledContent[]>(() =>
    items.value.filter((entry) => entry.kind === 'mod'),
  )

  // Filtrado por búsqueda.
  const normalizedQuery = computed<string>(() => query.value.trim().toLowerCase())
  const filteredMods = computed<InstalledContent[]>(() => {
    const q = normalizedQuery.value
    return mods.value.filter((mod) => {
      if (q === '') return true
      const title = (mod.modrinthTitle || mod.title || mod.name).toLowerCase()
      return title.includes(q) || mod.name.toLowerCase().includes(q)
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

  const pagedMods = computed<InstalledContent[]>(() => {
    const start = (currentPageClamped.value - 1) * pageSizeNumber.value
    return filteredMods.value.slice(start, start + pageSizeNumber.value)
  })

  const total = computed<number>(() => mods.value.length)
  const disabledCount = computed<number>(() => mods.value.filter((mod) => !mod.enabled).length)

  // Texto del tipo de contenido.
  function kindLabel(kind: string): string {
    return CONTENT_KIND_LABELS[kind] ?? kind
  }

  function sizeLabel(mod: InstalledContent): string {
    return formatBytesMb(mod.size)
  }

  function keyOf(mod: InstalledContent): string {
    return `${mod.kind}:${mod.name}:${target.value}`
  }

  function iconFor(mod: InstalledContent): string {
    return iconByMod.value[`${mod.kind}:${mod.name}`] ?? ''
  }

  async function loadIcons(list: InstalledContent[]): Promise<void> {
    const { destination, instance } = destinationOf()
    const entries = await Promise.all(
      list.map(async (mod) => {
        try {
          const url = await getContentIconData(destination, instance, mod.kind, mod.name)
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

  async function loadInstances(): Promise<void> {
    loadingInstances.value = true
    try {
      instances.value = await listGameInstances()
    } finally {
      loadingInstances.value = false
    }
  }

  async function refresh(): Promise<void> {
    const { destination, instance } = destinationOf()
    loading.value = true
    errorMessage.value = ''
    try {
      items.value = await listInstalledContent(destination, instance)
      currentPage.value = 1
      armedRemove.value = ''
      iconByMod.value = {}
      void loadIcons(pagedMods.value)
    } catch {
      errorMessage.value = 'No se pudo leer el contenido instalado.'
      items.value = []
    } finally {
      loading.value = false
      // El botón Mods instalados del menú depende de esta lista.
      void refreshMenuAvailability()
    }
  }

  async function toggle(mod: InstalledContent): Promise<void> {
    const { destination, instance } = destinationOf()
    const ok = await setInstalledContentEnabled(destination, instance, mod.kind, mod.name, !mod.enabled)
    if (!ok) {
      notify({ type: 'danger', title: 'Sin backend', message: 'No se pudo cambiar ese mod.' })
      return
    }
    // Refleja el cambio de inmediato para no esperar al recargado.
    mod.enabled = !mod.enabled
    const key = keyOf(mod as InstalledContent)
    await refresh()
    if (selectedMod.value !== null && keyOf(selectedMod.value) === key) {
      const updated = mods.value.find((entry) => keyOf(entry) === key)
      if (updated !== undefined) selectedMod.value = updated
    }
  }

  async function remove(mod: InstalledContent): Promise<void> {
    const key = keyOf(mod)
    if (armedRemove.value !== key) {
      armedRemove.value = key
      return
    }
    const { destination, instance } = destinationOf()
    armedRemove.value = ''
    const ok = await deleteInstalledContent(destination, instance, mod.kind, mod.name)
    if (!ok) {
      notify({ type: 'danger', title: 'Sin backend', message: 'No se pudo borrar ese mod.' })
      return
    }
    notify({ type: 'success', title: 'Borrado', message: mod.title })
    await refresh()
  }

  function startMove(mod: InstalledContent): void {
    movingKey.value = keyOf(mod)
    moveTarget.value = moveOptions.value.length > 0 ? moveOptions.value[0].value : ''
  }

  function cancelMove(): void {
    movingKey.value = ''
    moveTarget.value = ''
  }

  async function moveRow(mod: InstalledContent): Promise<void> {
    if (moveTarget.value === '') return
    const { destination: srcDestination, instance: srcInstance } = destinationOf()
    const dstDestination = moveTarget.value === 'global' ? 'global' : 'instance'
    const dstInstance = moveTarget.value === 'global' ? '' : moveTarget.value
    const ok = await moveInstalledContent(srcDestination, srcInstance, mod.kind, mod.name, dstDestination, dstInstance)
    if (!ok) {
      notify({ type: 'danger', title: 'Sin backend', message: 'No se pudo mover ese mod.' })
      return
    }
    notify({ type: 'success', title: 'Movido', message: mod.title })
    cancelMove()
    await refresh()
  }

  async function duplicateRow(mod: InstalledContent): Promise<void> {
    const { destination, instance } = destinationOf()
    const ok = await copyInstalledContent(destination, instance, mod.kind, mod.name, destination, instance)
    if (!ok) {
      notify({ type: 'danger', title: 'Sin backend', message: 'No se pudo duplicar ese mod.' })
      return
    }
    notify({ type: 'success', title: 'Duplicado', message: mod.title })
    await refresh()
  }

  function reveal(mod: InstalledContent): void {
    const { destination, instance } = destinationOf()
    void revealInstalledContent(destination, instance, mod.kind, mod.name)
  }

  function prevPage(): void {
    currentPage.value = Math.max(1, currentPage.value - 1)
  }

  function nextPage(): void {
    currentPage.value = Math.min(totalPages.value, currentPage.value + 1)
  }

  function clearSearch(): void {
    query.value = ''
  }

  // Mod abierto en la subpantalla de detalles (null = listado visible).
  const selectedMod = ref<InstalledContent | null>(null)

  // Título legible del mod abierto (solo datos guardados localmente).
  const detailTitle = computed<string>(() => {
    const mod = selectedMod.value
    if (mod === null) return ''
    return mod.modrinthTitle || mod.title || mod.name
  })

  // Subtítulo con el archivo físico y su tamaño.
  const detailSubtitle = computed<string>(() => {
    const mod = selectedMod.value
    if (mod === null) return ''
    return `${mod.name} · ${sizeLabel(mod)}`
  })

  // Descripción guardada (texto plano), si existe.
  const detailDescription = computed<string>(() => selectedMod.value?.description ?? '')

  // Indica si se puede abrir la ficha pública del proyecto en Modrinth.
  const canOpenModrinth = computed<boolean>(() => {
    const mod = selectedMod.value
    return mod !== null && (mod.slug !== '' || mod.projectId !== '')
  })

  // Versiones de Minecraft objetivo del archivo instalado (versión remota que
  // coincide exactamente con modrinthVersion). Evita datos globales del proyecto.
  const downloadedGameVersions = computed<string[]>(() => {
    const mod = selectedMod.value
    if (mod === null || mod.modrinthVersion === '') return []
    const found = remoteVersions.value.find((version) =>
      version.versionNumber === mod.modrinthVersion || version.name === mod.modrinthVersion,
    )
    return found?.gameVersions ?? []
  })

  // Ficha lateral con solo los datos del mod descargado.
  const detailFacts = computed<{ label: string; value: string }[]>(() => {
    const mod = selectedMod.value
    if (mod === null) return []
    const out: { label: string; value: string }[] = []
    out.push({ label: 'Archivo', value: mod.name })
    if (mod.size > 0) out.push({ label: 'Tamaño', value: sizeLabel(mod) })
    if (mod.modrinthVersion !== '') out.push({ label: 'Versión del mod', value: mod.modrinthVersion })
    const allVersions = downloadedGameVersions.value
    if (allVersions.length > 0) {
      const visible = allVersions.slice(-6)
      const extra = allVersions.length - visible.length
      out.push({
        label: 'Minecraft',
        value: extra > 0 ? `${visible.join(', ')} +${extra} más` : visible.join(', '),
      })
    }
    if (mod.modrinthLoader !== '') out.push({ label: 'Loader', value: modrinthLoaderLabel(mod.modrinthLoader) })
    if (mod.categories.length > 0) out.push({ label: 'Categorías', value: mod.categories.join(', ') })
    if (mod.projectId !== '') out.push({ label: 'Project ID', value: mod.projectId })
    if (mod.slug !== '') out.push({ label: 'Slug', value: mod.slug })
    out.push({ label: 'Estado', value: mod.enabled ? 'Activo' : 'Apagado' })
    return out
  })

  // Pestaña activa dentro del detalle instalado.
  const detailTab = ref<'description' | 'gallery'>('description')

  // Ficha remota de Modrinth cargada con el id/slug guardado localmente.
  const remoteProject = ref<ModProject | null>(null)
  const remoteVersions = ref<ModVersion[]>([])
  const remoteLoading = ref<boolean>(false)
  const remoteError = ref<string>('')

  // HTML de la descripción con Markdown renderizado (body → summary → descripción local).
  const detailMarkdownHtml = computed<string>(() => {
    const project = remoteProject.value
    const body = project?.body.trim() ?? ''
    const fallback = project !== null && project.summary !== '' ? project.summary : (selectedMod.value?.description ?? '')
    return renderModrinthMarkdown(body !== '' ? body : fallback)
  })

  // Galería remota normalizada para el visor compartido.
  const detailGalleryItems = computed<ScreenshotItem[]>(() =>
    (remoteProject.value?.gallery ?? []).map((image, index) => ({
      id: image.id,
      name: image.title !== '' ? image.title : `Vista ${index + 1}`,
      path: '',
      size: 0,
      time: image.created,
    })),
  )
  const detailGalleryThumbs = computed<Record<string, string>>(() => {
    const map: Record<string, string> = {}
    for (const image of remoteProject.value?.gallery ?? []) {
      map[image.id] = image.thumbnailUrl
    }
    return map
  })
  const detailGalleryFulls = computed<Record<string, string>>(() => {
    const map: Record<string, string> = {}
    for (const image of remoteProject.value?.gallery ?? []) {
      map[image.id] = image.fullUrl
    }
    return map
  })

  // Enlaces externos disponibles en la ficha remota.
  const remoteLinks = computed<{ label: string; url: string }[]>(() => {
    const project = remoteProject.value
    if (project === null) return []
    const out: { label: string; url: string }[] = []
    const add = (label: string, url: string): void => {
      const clean = url.trim()
      if (clean === '') return
      if (out.some((link) => link.url === clean)) return
      out.push({ label, url: clean })
    }
    add('Código fuente', project.sourceUrl)
    add('Incidencias', project.issuesUrl)
    add('Wiki', project.wikiUrl)
    add('Discord', project.discordUrl)
    add('Licencia', project.licenseUrl)
    for (const donation of project.donationUrls) {
      add(donation.platform, donation.url)
    }
    return out
  })

  // Abre cualquier enlace en el navegador del sistema.
  function openExternalUrl(url: string): void {
    void openExternalLink(url)
  }

  // Intercepta los enlaces del Markdown y los abre fuera del WebView.
  function onMarkdownClick(event: MouseEvent): void {
    const target = event.target
    if (!(target instanceof Element)) return
    const anchor = target.closest('a')
    if (!(anchor instanceof HTMLAnchorElement)) return
    const url = resolveModrinthUrl(anchor.getAttribute('href') ?? '')
    if (url === '') return
    event.preventDefault()
    void openExternalLink(url)
  }

  function selectDetailTab(tab: 'description' | 'gallery'): void {
    detailTab.value = tab
  }

  // Carga la ficha remota a partir del id/slug guardados localmente.
  let remoteSerial = 0
  async function loadRemote(mod: InstalledContent): Promise<void> {
    if (!(mod.slug !== '' || mod.projectId !== '')) return
    const id = mod.slug !== '' ? mod.slug : mod.projectId
    const serial = ++remoteSerial
    remoteLoading.value = true
    remoteError.value = ''
    remoteProject.value = null
    remoteVersions.value = []
    try {
      const project = await fetchModrinthProject(id)
      if (serial !== remoteSerial) return
      remoteProject.value = project
      const versions = await fetchModrinthVersions(id).catch(() => [])
      if (serial !== remoteSerial) return
      remoteVersions.value = versions
    } catch {
      if (serial !== remoteSerial) return
      remoteError.value = 'No se pudo cargar la ficha remota desde Modrinth.'
    } finally {
      if (serial === remoteSerial) {
        remoteLoading.value = false
      }
    }
  }

  // Al cambiar el mod abierto se reinicia la ficha remota y la pestaña.
  watch(selectedMod, (mod) => {
    detailTab.value = 'description'
    remoteProject.value = null
    remoteError.value = ''
    remoteLoading.value = false
    remoteSerial += 1
    if (mod !== null) void loadRemote(mod)
  })

  // Abre la ficha pública del proyecto en el navegador del sistema.
  function openModrinth(): void {
    const mod = selectedMod.value
    if (mod === null) return
    const url = modrinthProjectUrl({ id: mod.projectId, slug: mod.slug, category: 'mods' })
    void openExternalLink(url)
  }

  // Escape cierra el panel (pila global).
  useEscape(() => {
    if (selectedMod.value !== null) {
      selectedMod.value = null
      return
    }
    emitClose()
  })

  // Carga de iconos solo para la página visible, para evitar base64 masivo.
  watch(currentPageClamped, (next, previous) => {
    if (next !== previous) {
      void loadIcons(pagedMods.value)
    }
  })

  // Carga inicial.
  onMounted(() => {
    void loadInstances().then(() => refresh())
  })

  // Recarga al cambiar de destino o filtros.
  watch(target, () => {
    void refresh()
  })
  watch([query, pageSize], () => {
    currentPage.value = 1
  })
  // Asegura que la página actual no salga del rango tras filtrar.
  watch(totalPages, (next) => {
    if (currentPage.value > next) currentPage.value = next
  })

  // No mantengo un mod abierto: por ahora el listado basta. (selectedMod se
  // deja por compatibilidad con el cableado.)
  function openDetail(mod: InstalledContent): void {
    selectedMod.value = mod
    if (iconFor(mod) === '') {
      void loadIcons([mod])
    }
  }
  function closeDetail(): void {
    selectedMod.value = null
  }

  return {
    instances,
    loadingInstances,
    target,
    targetOptions,
    mods,
    items,
    loading,
    errorMessage,
    query,
    pageSize,
    currentPage: currentPageClamped,
    totalPages,
    pagedMods,
    total,
    disabledCount,
    armedRemove,
    kindLabel,
    sizeLabel,
    detailTitle,
    detailSubtitle,
    detailDescription,
    detailFacts,
    detailTab,
    selectDetailTab,
    detailMarkdownHtml,
    detailGalleryItems,
    detailGalleryThumbs,
    detailGalleryFulls,
    remoteProject,
    remoteLoading,
    remoteError,
    remoteLinks,
    openExternalUrl,
    onMarkdownClick,
    canOpenModrinth,
    openModrinth,
    keyOf,
    iconFor,
    prevPage,
    nextPage,
    clearSearch,
    refresh,
    toggle,
    remove,
    duplicateRow,
    reveal,
    movingKey,
    moveTarget,
    moveOptions,
    moveRow,
    startMove,
    cancelMove,
    openDetail,
    closeDetail,
    selectedMod,
  }
}
