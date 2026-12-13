// Lógica del detalle de una instancia: carga la ficha y la compone con sus
// pestañas (Jugar, Versiones, Contenido, Capturas, Lanzamiento y Mantenimiento).
// Cada bloque es una pieza por sí mismo: el héroe con el editor de datos
// (InstanceHero), la versión a jugar y el reparto de disco (InstanceOverview),
// las versiones (InstanceVersions), el contenido instalado (InstanceMods),
// el lanzamiento (InstanceLaunch) y el mantenimiento (InstanceMore). Aquí
// solo quedan lo que comparten: la ficha, el arte, las versiones, la
// descarga en curso y el botón de jugar.
// OJO: aquí NO se elige modloader. Eso vive en el panel de Descargas, que es
// donde se añade o cambia una versión (antes estaba duplicado y salía dos
// veces en la misma pantalla).
// Capturas: la galería paginada es la misma del dominio Screenshots, así que
// una instancia con 200 capturas no deja de cargar ni rompe el panel.
// Todo pasa por el puente NativeWails. Los textos van en las plantillas.
import { computed, onUnmounted, ref } from 'vue'
import { notify } from '@/Common/Components/Ui/Index'
import { useDownloads } from '@/Downloads/Index'
import {
  getGameInstance,
  installedGameInstanceLoader,
  launchGameInstance,
  listGameInstanceMods,
  listGameInstanceShots,
  listGameInstanceVersions,
  loadGameInstanceAsset,
  onBackendEvent,
  openGameInstanceFolder,
  removeGameInstanceVersion,
  updateGameInstanceConfig,
  type BackendDownloadEvent,
  type InstalledInstanceLoader,
  type InstanceConfigDraft,
  type InstanceDetail,
  type InstanceLaunchSettings,
} from '@/Common/NativeWails/Index'
import type { ScreenshotItem } from '@/Screenshots/Types'
import type { InstanceDetailTab, InstanceLaunchFields } from '../../Types'

// Props del detalle.
export interface InstanceDetailProps {
  // Nombre de la instancia abierta.
  name: string
}

// Pestañas del detalle con su rótulo y su icono (el orden manda).
const TAB_META: { id: InstanceDetailTab; label: string }[] = [
  { id: 'play', label: 'Jugar' },
  { id: 'versions', label: 'Versiones' },
  { id: 'mods', label: 'Contenido' },
  { id: 'shots', label: 'Capturas' },
  { id: 'settings', label: 'Configuración' },
]

// Pestañas con contador (el número lo pone el detalle al pintar).
export type InstanceDetailTabMeta = { id: InstanceDetailTab; label: string; count: number }

// Crea el estado del detalle.
export function useInstanceDetail(props: InstanceDetailProps) {
  // Ficha de la instancia (nula = cargando o ilegible).
  const detail = ref<InstanceDetail | null>(null)
  // Pestaña visible (jugar manda por defecto).
  const tab = ref<InstanceDetailTab>('play')
  // Carga inicial en curso.
  const loading = ref<boolean>(true)
  // Error de carga (vacío = sin error).
  const loadError = ref<string>('')
  // Icono y fondo resueltos (vacío = sin imagen).
  const iconUrl = ref<string>('')
  const bannerUrl = ref<string>('')
  // Versiones dentro de la instancia (unión disco + metadatos).
  const versions = ref<string[]>([])
  // Versión a jugar (la config de la instancia la decide).
  const playVersion = ref<string>('')
  const savingPlayVersion = ref<boolean>(false)
  // Modloader instalado (nulo = vainilla).
  const loader = ref<InstalledInstanceLoader | null>(null)
  // Lanzando el juego.
  const launching = ref<boolean>(false)
  // Capturas y contenido instalado (solo recuentos para el héroe y el resumen).
  const shots = ref<ScreenshotItem[]>([])
  const shotsLoading = ref<boolean>(false)
  const modsCount = ref<number>(0)
  // Panel compartido de descargas para añadir versiones (destino: esta
  // instancia). El progreso vive en el dominio Downloads.
  const downloadsOpen = ref<boolean>(false)
  const {
    download: sharedDownload,
    pauseDownload: pauseShared,
    resumeDownload: resumeShared,
    cancelDownload: cancelShared,
  } = useDownloads()
  // Guardando el lanzamiento.
  const savingConfig = ref<boolean>(false)
  const configError = ref<string>('')
  // Quita la última versión marcada para borrar (vacío = ninguna).
  const armedRemoveVersion = ref<string>('')

  // Descarga compartida dirigida a esta instancia (nula = ninguna).
  const instanceDownload = computed(() => {
    const target = sharedDownload.value
    return target !== null && target.instanceName === props.name ? target : null
  })

  // Jugar bloqueado: lanzando o con la versión elegida descargándose.
  const playBlocked = computed<boolean>(() => {
    if (launching.value) {
      return true
    }
    const target = instanceDownload.value
    const wanted = playVersion.value.trim()
    if (target === null || wanted === '') {
      return false
    }
    return target.version === wanted && isVersionBusy(wanted)
  })

  // Aviso bajo el Jugar cuando su versión aún se descarga.
  const busyHint = computed<string>(() => {
    const wanted = playVersion.value.trim()
    return wanted !== '' && isVersionBusy(wanted)
      ? `${wanted} aún se está descargando: espera a que termine para jugarla.`
      : ''
  })

  // Texto del botón Jugar.
  const playLabel = computed<string>(() => {
    if (launching.value) {
      return 'Abriendo…'
    }
    if (busyHint.value !== '') {
      return 'Descargando…'
    }
    return 'Jugar'
  })

  // Etiqueta del modloader instalado.
  const loaderLabel = computed<string>(() =>
    loader.value !== null && loader.value.loader !== ''
      ? `${loader.value.loader} ${loader.value.loaderVersion}`.trim()
      : 'Vainilla',
  )

  // Pestañas con sus recuentos (los números no dependen del backend extra).
  const tabs = computed<InstanceDetailTabMeta[]>(() =>
    TAB_META.map((meta) => {
      if (meta.id === 'versions') {
        return { ...meta, count: versions.value.length }
      }
      if (meta.id === 'mods') {
        return { ...meta, count: modsCount.value }
      }
      if (meta.id === 'shots') {
        return { ...meta, count: shots.value.length }
      }
      return { ...meta, count: 0 }
    }),
  )

  // Posición de la pestaña activa (para el indicador que se desliza).
  const tabIndex = computed<number>(() => tabs.value.findIndex((meta) => meta.id === tab.value))
  // Cuántas pestañas hay (el indicador se reparte entre ellas).
  const tabCount = computed<number>(() => tabs.value.length)

  // La descarga a esta instancia sigue en curso (incluye su modloader).
  const downloadActive = computed<boolean>(() => {
    const target = instanceDownload.value
    if (target === null) {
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
  })

  // Una versión está ocupada si es la que se descarga ahora mismo.
  function isVersionBusy(version: string): boolean {
    const target = instanceDownload.value
    return downloadActive.value && target !== null && target.version === version
  }

  // Cambia de pestaña.
  function selectTab(next: InstanceDetailTab): void {
    tab.value = next
  }

  // Carga la ficha, sus versiones, su modloader, su arte, sus capturas y el
  // recuento de contenido instalado.
  async function load(): Promise<void> {
    loadError.value = ''
    try {
      const [found, listed, installed] = await Promise.all([
        getGameInstance(props.name),
        listGameInstanceVersions(props.name),
        installedGameInstanceLoader(props.name),
      ])
      if (found === null) {
        detail.value = null
        loadError.value = 'No se pudo leer esta instancia.'
        loading.value = false
        return
      }
      detail.value = found
      const union = new Set<string>([...found.versions, ...listed])
      versions.value = Array.from(union).sort((left, right) => left.localeCompare(right))
      playVersion.value = found.settings.version
      loader.value = installed
      await Promise.all([refreshImages(found), refreshShots(), refreshModsCount()])
    } catch {
      loadError.value = 'No se pudo leer esta instancia.'
    } finally {
      loading.value = false
    }
  }

  // Recarga el icono y el fondo.
  async function refreshImages(current: InstanceDetail): Promise<void> {
    const [icon, banner] = await Promise.all([
      current.icon.trim() !== '' ? loadGameInstanceAsset(current.icon) : Promise.resolve(null),
      current.banner.trim() !== '' ? loadGameInstanceAsset(current.banner) : Promise.resolve(null),
    ])
    iconUrl.value = icon ?? ''
    bannerUrl.value = banner ?? ''
  }

  // Recarga las capturas de la instancia (la galería carga sus miniaturas).
  async function refreshShots(): Promise<void> {
    shotsLoading.value = true
    try {
      shots.value = await listGameInstanceShots(props.name)
    } finally {
      shotsLoading.value = false
    }
  }

  // Recuento de contenido instalado (mods, paquetes, shaders…).
  async function refreshModsCount(): Promise<void> {
    modsCount.value = (await listGameInstanceMods(props.name)).length
  }

  // Reintenta la carga tras un error.
  function retry(): void {
    loading.value = true
    void load()
  }

  // El héroe escribió algo (nombre, descripción, icono…): recarga la ficha.
  function reload(): void {
    void load()
  }

  // Guarda la versión a jugar al toque (es parte de la config).
  async function savePlayVersion(value: string): Promise<void> {
    const current = detail.value
    if (current === null || savingPlayVersion.value) {
      return
    }
    const before = playVersion.value
    playVersion.value = value
    savingPlayVersion.value = true
    try {
      const failure = await updateGameInstanceConfig(props.name, {
        ...toConfigDraft(current.settings),
        version: value.trim(),
      })
      if (failure !== null) {
        notify({ type: 'danger', title: 'No se pudo guardar', message: failure })
        playVersion.value = before
        return
      }
      await load()
    } finally {
      savingPlayVersion.value = false
    }
  }

  // Config guardada → borrador (el backend solo pisa lo informado).
  function toConfigDraft(settings: InstanceLaunchSettings): InstanceConfigDraft {
    return {
      version: settings.version,
      javaExec: settings.javaExec,
      minRam: settings.minRam,
      maxRam: settings.maxRam,
      useOfficialJava: settings.useOfficialJava,
      fullscreen: settings.fullscreen,
      customResolution: settings.customResolution,
      resWidth: settings.resWidth,
      resHeight: settings.resHeight,
      javaArgs: settings.javaArgs.length > 0 ? [...settings.javaArgs] : null,
      gameArgs: settings.gameArgs.length > 0 ? [...settings.gameArgs] : null,
      serverAddress: settings.serverAddress,
      serverPort: settings.serverPort,
      detailedLogs: settings.detailedLogs,
      backupSchedule: settings.backupSchedule,
      backupInterval: settings.backupInterval,
    }
  }

  // Guarda los ajustes de lanzamiento de esta instancia.
  async function saveLaunch(fields: InstanceLaunchFields): Promise<void> {
    const current = detail.value
    if (current === null || savingConfig.value) {
      return
    }
    configError.value = ''
    savingConfig.value = true
    try {
      const failure = await updateGameInstanceConfig(props.name, {
        ...toConfigDraft(current.settings),
        ...fields,
        version: playVersion.value.trim(),
      })
      if (failure !== null) {
        configError.value = failure
        return
      }
      notify({ type: 'success', title: 'Lanzamiento guardado', message: current.title.trim() !== '' ? current.title : current.name })
      await load()
    } finally {
      savingConfig.value = false
    }
  }

  // Restablece el lanzamiento para que vuelva a mandar lo global.
  async function resetLaunch(): Promise<void> {
    await saveLaunch({
      javaExec: '',
      minRam: null,
      maxRam: null,
      useOfficialJava: null,
      fullscreen: null,
      customResolution: null,
      resWidth: null,
      resHeight: null,
      javaArgs: null,
      gameArgs: null,
      serverAddress: '',
      serverPort: null,
      detailedLogs: null,
    })
  }

  // Juega la instancia con su versión fijada (la que se descarga no vale).
  async function play(): Promise<void> {
    if (launching.value) {
      return
    }
    if (playVersion.value.trim() === '') {
      notify({ type: 'danger', title: 'Sin versión a jugar', message: 'Elige una en la pestaña Versiones.' })
      return
    }
    if (isVersionBusy(playVersion.value.trim())) {
      notify({ type: 'danger', title: 'Descarga en curso', message: 'Esa versión aún se descarga: espera a que termine.' })
      return
    }
    launching.value = true
    try {
      const launched = await launchGameInstance(props.name)
      if (launched.resp === null) {
        notify({ type: 'danger', title: 'No se pudo iniciar', message: launched.error ?? 'Revisa el lanzamiento e inténtalo de nuevo.' })
        return
      }
      notify({ type: 'success', title: 'Minecraft abierto', message: props.name })
    } finally {
      launching.value = false
    }
  }

  // Juega una versión concreta de la lista (la fija y arranca).
  async function playSpecificVersion(version: string): Promise<void> {
    if (playVersion.value !== version) {
      await savePlayVersion(version)
      if (playVersion.value !== version) {
        return
      }
    }
    await play()
  }

  // Abre la carpeta en el explorador.
  async function openFolder(): Promise<void> {
    const ok = await openGameInstanceFolder(props.name)
    if (!ok) {
      notify({ type: 'danger', title: 'Sin backend', message: 'No se pudo abrir la carpeta.' })
    }
  }

  // Abre el panel compartido de descargas para añadir versiones (con sus
  // modloaders). Se cierra solo con Escape y avisa con @close.
  function openDownloads(): void {
    downloadsOpen.value = true
  }

  // Cierra el panel de descargas y recarga por si añadió algo.
  function closeDownloads(): void {
    if (downloadsOpen.value) {
      downloadsOpen.value = false
      void load()
    }
  }

  // Quita una versión en dos toques (la primera arma, la segunda borra).
  async function removeVersion(version: string): Promise<void> {
    if (armedRemoveVersion.value !== version) {
      armedRemoveVersion.value = version
      return
    }
    armedRemoveVersion.value = ''
    const ok = await removeGameInstanceVersion(props.name, version)
    if (!ok) {
      notify({ type: 'danger', title: 'Sin backend', message: 'No se pudo quitar la versión.' })
      return
    }
    await load()
  }

  // Texto del evento (vacío si no es texto).
  function cleanEventText(value: unknown): string {
    return typeof value === 'string' ? value : ''
  }

  // Atiende los eventos de la descarga compartida dirigida a esta instancia:
  // cuando termina (o falla, o instala su modloader) recarga para pintar el
  // resultado. El progreso en vivo lo pinta el dominio Downloads.
  function handleDownloadEvent(event: BackendDownloadEvent): void {
    const shared = instanceDownload.value
    if (shared === null) {
      return
    }
    const installSession = shared.loaderInstall?.sessionId ?? ''
    if (event.type === 'modloader_installed' && installSession !== '' && event.id === installSession) {
      void load()
      return
    }
    if (shared.backendId !== null && event.id === shared.backendId) {
      const state = cleanEventText(event.data['state'])
      if (event.type === 'download_error' || state === 'completed' || state === 'cancelled' || state === 'error') {
        void load()
      }
    }
  }

  // Eventos del backend (los escucha mientras el detalle esté vivo).
  let stopBackendEvents: (() => void) | null = null
  onUnmounted(() => {
    stopBackendEvents?.()
    stopBackendEvents = null
  })

  // Carga inicial al abrir (más los eventos de descarga en vivo).
  loading.value = true
  void load()
  stopBackendEvents = onBackendEvent(handleDownloadEvent)

  return {
    detail,
    tab,
    tabs,
    tabIndex,
    tabCount,
    selectTab,
    loading,
    loadError,
    retry,
    reload,
    iconUrl,
    bannerUrl,
    versions,
    playVersion,
    savingPlayVersion,
    savePlayVersion,
    loader,
    loaderLabel,
    launching,
    playLabel,
    playBlocked,
    busyHint,
    play,
    playSpecificVersion,
    openFolder,
    shots,
    shotsLoading,
    refreshShots,
    modsCount,
    refreshModsCount,
    downloadsOpen,
    openDownloads,
    closeDownloads,
    instanceDownload,
    downloadActive,
    isVersionBusy,
    pauseShared,
    resumeShared,
    cancelShared,
    armedRemoveVersion,
    removeVersion,
    savingConfig,
    configError,
    saveLaunch,
    resetLaunch,
  }
}