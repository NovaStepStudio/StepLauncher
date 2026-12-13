// Lógica del panel de descargas (catálogo oficial, descarga REAL).
// Las versiones de Minecraft y modloaders se cargan de sus fuentes oficiales
// (módulo Versions) y la descarga usa el backend Go (cola global, ver-):
// arranca con StartFullDownload (usa la config real: reintentos, Java,
// verificación), se sigue por sondeo de GetDownloadStatus + eventos
// download_* y se controla con Pause/Resume/Cancel. Sin backend (navegador)
// cae a la simulación local con la misma forma: UNA descarga por secciones
// (cliente, librerías, nativos, recursos, java) con progreso, velocidad,
// archivos activos y cola de mensajes.
// Los modloaders tienen paso extra: tras la versión base se instala el
// loader con InstallModLoader y se sigue por eventos modloader_* de su
// sesión (la UI lo muestra como fase propia).
// Tocar una versión la abre directo (su configurar o su descarga): la fila
// entera es el botón, sin flechas obligatorias. Cada vista muestra el estado
// propio de la versión (nada se queda colgado de otra).
// Todo cambio es explícito (sin watchers) y los temporizadores se limpian
// al desmontar. Jugar sigue en memoria sin backend.
import { computed, ref } from 'vue'
import { useEscape } from '@/Common/Composables/Escape'
import { refreshMenuAvailability } from '@/Common/Composables/MenuAvailability'
import { notify } from '@/Common/Components/Ui/Index'
import { isAndroid } from '@/Common/Composables/Platform'
// Directo a la tienda (no al barrel): el diálogo importa este dominio y el
// barrel lo reexportaría de vuelta en círculo.
import { openCrashFromEvent } from '@/Crash/Store'
import { getGameLogsSettings } from '@/Common/NativeWails/Index'
import { openLogsPanel } from '@/Logs/Store'
import {
  addGameInstanceVersion,
  cancelDownload as cancelBackendDownload,
  getDownloadError as getBackendDownloadError,
  getDownloadStatus as getBackendDownloadStatus,
  getModLoaderVersions as getBackendModLoaderVersions,
  inspectVersion as inspectBackendVersion,
  installModLoader as installBackendModLoader,
  installGameInstanceLoader as installInstanceLoader,
  isBackendUp,
  listDownloadedVersions as listBackendDownloadedVersions,
  onBackendEvent,
  pauseDownload as pauseBackendDownload,
  resolveModLoaderVersion as resolveBackendModLoaderVersion,
  resumeDownload as resumeBackendDownload,
  startFullDownload as startBackendFullDownload,
  launchVersion as launchBackendVersion,
  type BackendDownloadEvent,
  type DownloadProgress as BackendProgress,
  type InspectResult as BackendInspectResult,
} from '@/Common/NativeWails/Index'
import vanillaIcon from '../../assets/icons/minecraft.webp'
import forgeIcon from '../../assets/icons/forge.webp'
import fabricIcon from '../../assets/icons/fabric.webp'
import neoforgeIcon from '../../assets/icons/neoforge.webp'
import quiltIcon from '../../assets/icons/quilt.webp'
import legacyfabricIcon from '../../assets/icons/legacyfabric.webp'
import {
  FALLBACK_LOADER_VERSIONS,
  FALLBACK_VERSIONS,
  loadLoaderVersions,
  loadManifestVersions,
  loadVersionDetail,
  type CatalogStatus,
  type VersionDetail,
} from './Versions'
import type {
  DownloadsView,
  DownloadVersion,
  LoaderAvailability,
  MockDownload,
  MockDownloadState,
  MockFileProgress,
  MockLoaderInstall,
  MockSectionProgress,
  ModLoaderOption,
  PlayState,
} from './Types'

// Secciones en el orden del backend (claves de DownloadFilter/CurrentSection).
// En Android el juego usa StepRuntime: el runtime oficial de Mojang no se
// descarga y, por tanto, la sección «Java» no se ofrece ni se pinta.
const SECTION_KEYS = isAndroid
  ? ['client', 'libraries', 'natives', 'assets']
  : ['client', 'libraries', 'natives', 'assets', 'java']

// Sondeo de la descarga real (cada segundo).
const POLL_INTERVAL_MS = 1000
const POLL_INTERVAL_SECONDS = 1

// Etiqueta visible de cada sección.
const SECTION_LABELS: Record<string, string> = {
  client: 'Cliente',
  libraries: 'Librerías',
  natives: 'Nativos',
  assets: 'Recursos',
  java: 'Java',
}

// Etiqueta visible de cada estado.
const STATE_LABELS: Record<MockDownloadState, string> = {
  pending: 'En espera',
  downloading: 'Descargando',
  paused: 'En pausa',
  cancelled: 'Cancelada',
  completed: 'Completada',
  error: 'Error',
  verifying: 'Verificando',
  redownloading: 'Reintentando',
}

// Archivos de mentira por sección (para la simulación).
const SECTION_FILES: Record<string, string[]> = {
  client: ['client.jar'],
  libraries: ['guava-32.1.2.jar', 'gson-2.10.1.jar', 'log4j-api-2.22.jar', 'brigadier-1.2.jar'],
  natives: ['lwjgl-natives.jar', 'glfw-natives.jar', 'openal-natives.jar'],
  assets: ['sounds/mob/creeper1.ogg', 'textures/block/stone.png', 'lang/es_es.json'],
  java: ['bin/java', 'lib/modules', 'lib/server/libjvm.so'],
}



// Número estable desde un texto (para totales de mentira).
function hashOf(text: string): number {
  let hash = 0
  for (let i = 0; i < text.length; i++) {
    hash = (hash * 31 + text.charCodeAt(i)) >>> 0
  }
  return hash
}

// Etiqueta visible de un estado.
export function stateLabel(state: MockDownloadState): string {
  return STATE_LABELS[state]
}

// Etiqueta visible de una sección.
export function sectionLabel(key: string): string {
  return SECTION_LABELS[key] ?? key
}

// Etiqueta visible de un tipo de versión.
export function typeLabel(type: string): string {
  if (type === 'release') {
    return 'Estable'
  }
  if (type === 'snapshot') {
    return 'Preliminar'
  }
  return 'Antigua'
}

// Meta visible de una fila (tipo + fecha si la hay; las instaladas fuera
// del manifiesto no traen fecha y enseñan solo el tipo).
export function versionMeta(entry: DownloadVersion): string {
  const label = typeLabel(entry.type)
  return entry.time !== '' ? `${label} · ${entry.time}` : label
}

// Megas con un decimal y coma española.
export function formatMb(value: number): string {
  return `${value.toFixed(1).replace('.', ',')} MB`
}

// Megas desde bytes (para los metadatos reales del backend).
export function formatBytesMb(bytes: number): string {
  return formatMb(bytes / 1024 / 1024)
}

// Porcentaje visible (nunca 100 % antes de terminar: 1534/1535 archivos
// es 99,9 % pero redondea a 100 y el anillo miente mientras queda un Java
// al 58 %. En terminada sí es 100).
export function displayPercent(state: MockDownloadState, percent: number): number {
  if (state === 'completed') {
    return 100
  }
  if (!Number.isFinite(percent) || percent < 0) {
    return 0
  }
  return Math.min(99, Math.floor(percent))
}

// Tiempo restante estimado (el backend no lo da: se calcula).
export function etaText(download: MockDownload): string {
  const remainingMb = Math.max(0, download.mbTotal - download.mbDownloaded)
  const mbPerSecond = download.speedMbps / 8
  if (mbPerSecond <= 0.01 || download.state !== 'downloading') {
    return '—'
  }
  const seconds = Math.round(remainingMb / mbPerSecond)
  if (seconds < 60) {
    return `quedan ~${seconds} s`
  }
  return `quedan ~${Math.floor(seconds / 60)} min`
}

// Modloaders elegibles (mismos que el backend: Forge, Fabric, NeoForge,
// Quilt y LegacyFabric para versiones antiguas, más Vainilla).
export const LOADER_OPTIONS: ModLoaderOption[] = [
  { id: 'vanilla', label: 'Vainilla', icon: vanillaIcon },
  { id: 'forge', label: 'Forge', icon: forgeIcon },
  { id: 'fabric', label: 'Fabric', icon: fabricIcon },
  { id: 'neoforge', label: 'NeoForge', icon: neoforgeIcon },
  { id: 'quilt', label: 'Quilt', icon: quiltIcon },
  { id: 'legacyfabric', label: 'LegacyFabric', icon: legacyfabricIcon },
]



// Tamaño estimado de la descarga (versión + modloader si hay).
export function estimateMb(versionId: string, loaderId: string): number {
  const base = 280 + (hashOf(versionId) % 320)
  return loaderId === 'vanilla' ? base : base + 40 + (hashOf(loaderId) % 80)
}

// Archivos estimados de la descarga (misma base que la simulación:
// la vista de configurar y la descarga usan el mismo número).
export function estimateFiles(versionId: string, loaderId: string): number {
  const base = 120 + (hashOf(versionId) % 400)
  return loaderId === 'vanilla' ? base : base + 20 + (hashOf(loaderId) % 60)
}

// Estado compartido del dominio (vive en el módulo, no en el panel): así
// la descarga sobrevive a cerrar el panel y el widget del menú la ve en
// vivo. El panel y el widget leen y escriben lo mismo.
// Versiones del manifiesto oficial (se cargan al abrir).
const versions = ref<DownloadVersion[]>([])
// Estado de la carga del manifiesto (listas fijas si falla la red).
const manifestStatus = ref<CatalogStatus>('loading')
const manifestError = ref<string>('')
// Versión marcada (un clic solo marca, no navega).
const selectedId = ref<string | null>(null)
// Vista visible: explorador, configurar o descarga dedicada.
const mode = ref<DownloadsView>('browser')
// La descarga en curso (una sola a la vez).
const download = ref<MockDownload | null>(null)
// Modloader elegido (vanilla = sin modloader).
const selectedLoader = ref<string>('vanilla')
// Versión del modloader (vacío = la última).
const loaderVersion = ref<string>('')
// Versiones oficiales del modloader para la versión marcada.
const loaderVersions = ref<string[]>([])
// Estado de la carga de versiones del modloader.
const loaderStatus = ref<CatalogStatus>('idle')
const loaderError = ref<string>('')
// Ficha de la versión marcada (Java que pide su JSON oficial).
const versionDetail = ref<VersionDetail | null>(null)
const versionDetailLoading = ref<boolean>(false)
// Plan real de la versión marcada (archivos y bytes del backend;
// nulo = sin dato y la UI usa las cifras estimadas).
const versionInspect = ref<BackendInspectResult | null>(null)
const versionInspectLoading = ref<boolean>(false)
// Botón Jugar: estado y versión lanzada.
const playState = ref<PlayState>('idle')
const playId = ref<string | null>(null)
// Detalle en vivo del arranque (fase de game_prepare): el Jugar lo enseña
// mientras abre para que se vea que descarga/verifica en vez de colgarse.
const playDetail = ref<string>('')
// Bloqueo tras lanzar (un minuto de respaldo: el juego tarda en abrir y
// otro clic lanzaría un segundo Minecraft encima; la salida o el crash
// liberan antes por evento).
const playLocked = ref<boolean>(false)
// Cuánto dura el bloqueo del Jugar tras un lanzamiento (60 segundos).
const PLAY_LOCK_MS = 60000
let playUnlockTimer = 0
// Sentido de la última navegación (adelante o atrás): decide desde qué
// lado entra la vista. El sello crece en cada navegación y garantiza que
// la vista se re-monte y su transición corra aunque se vuelva a la misma.
const navDirection = ref<'forward' | 'back'>('forward')
const navToken = ref<number>(0)
// Verifica la integridad al terminar (solo simulación: la descarga real
// usa la config del backend vía StartFullDownload). Apagada, la simulada
// pasa directo a completada.
const verifyAfterDownload = ref<boolean>(true)

let timer = 0
// Sondeo de la descarga real (cada segundo) + guardia de reentrada.
let pollTimer = 0
let polling = false
// Eventos del backend escuchados una sola vez (viven lo que la app).
let backendEventsArmed = false
// Modloader pendiente elegido al arrancar (se instala tras la base).
let pendingLoaderId = 'vanilla'
let pendingLoaderVersion = ''
// Instancia destino pendiente (vacío = descarga global; con nombre = la
// versión se añade a esa instancia). La fija el panel que se abre para una
// instancia y se limpia al cerrarse.
let pendingInstanceTarget = ''

// Fija la instancia destino de la próxima descarga (o la limpia con '').
export function setDownloadTarget(instanceName: string): void {
  pendingInstanceTarget = instanceName.trim()
}

// Limpia la instancia destino (vuelve a descarga global).
export function clearDownloadTarget(): void {
  pendingInstanceTarget = ''
}
// Compatibilidad por modloader con el Minecraft marcado + cuántas
// versiones trae cada uno (para las tarjetas). Vanilla siempre vale.
export const loaderAvailability = ref<Record<string, LoaderAvailability>>({})
export const loaderVersionCounts = ref<Record<string, number>>({})
// Minecraft para el que vale la comprobación (no repetirla sin cambiar).
let availabilityMcVersion = ''
// Sellos para ignorar respuestas viejas si el usuario cambia rápido.
let manifestToken = 0
let loaderToken = 0
let detailToken = 0
let inspectToken = 0
// Vuelo del manifiesto en curso (los montajes lo comparten, no lo duplican).
let manifestInflight: Promise<void> | null = null

// Versión marcada (o nulo).
const selected = computed<DownloadVersion | null>(
  () => versions.value.find((entry) => entry.id === selectedId.value) ?? null,
)

// Versiones de un modloader (backend primero, metas directas después).
// Vacío = sin soporte real; nulo = sin dato (falló la red).
async function fetchLoaderVersions(loaderId: string, mcVersion: string): Promise<string[] | null> {
  const backend = await getBackendModLoaderVersions(loaderId, mcVersion)
  if (backend.length > 0) {
    return backend
  }
  try {
    return await loadLoaderVersions(loaderId, mcVersion)
  } catch {
    return null
  }
}

// Carga las versiones oficiales del modloader para la versión marcada.
async function refreshLoaderVersions(): Promise<void> {
  const mcVersion = selected.value?.id ?? ''
  if (selectedLoader.value === 'vanilla' || mcVersion === '') {
    loaderToken += 1
    loaderVersions.value = []
    loaderStatus.value = 'idle'
    loaderError.value = ''
    return
  }
  const token = (loaderToken += 1)
  const loaderId = selectedLoader.value
  loaderStatus.value = 'loading'
  loaderError.value = ''
  const fetched = await fetchLoaderVersions(loaderId, mcVersion)
  if (token !== loaderToken) {
    return
  }
  if (fetched === null) {
    loaderVersions.value = [...(FALLBACK_LOADER_VERSIONS[loaderId] ?? [])]
    loaderError.value = 'Sin conexión'
    loaderStatus.value = 'error'
    return
  }
  loaderVersions.value = fetched
  // La elegida puede no existir para ese Minecraft: se resetea.
  if (loaderVersion.value !== '' && !fetched.includes(loaderVersion.value)) {
    loaderVersion.value = ''
  }
  loaderStatus.value = 'ready'
}

// Comprueba qué modloaders traen versiones para el Minecraft marcado.
// Sin dato no se deshabilita nada; sin versiones, esa tarjeta se apaga.
export async function checkLoaderAvailability(): Promise<void> {
  const mcVersion = selected.value?.id ?? ''
  if (mcVersion === '' || mcVersion === availabilityMcVersion) {
    return
  }
  availabilityMcVersion = mcVersion
  const ids = LOADER_OPTIONS.filter((entry) => entry.id !== 'vanilla').map((entry) => entry.id)
  const checking: Record<string, LoaderAvailability> = {}
  for (const id of ids) {
    checking[id] = 'checking'
  }
  loaderAvailability.value = checking
  const counts: Record<string, number> = {}
  // Se recoge todo primero: si al menos un modloader respondió (la red va y
  // el Minecraft existe), el que falló no tiene soporte y es 'empty' (sin
  // versión compatible: tarjeta apagada); si ninguno respondió, no hay dato
  // y quedan en 'unknown' (se sigue pudiendo intentar con el respaldo).
  const fetched = await Promise.all(ids.map((id) => fetchLoaderVersions(id, mcVersion)))
  const anyAnswered = fetched.some((found) => found !== null)
  ids.forEach((id, index) => {
    const found = fetched[index] ?? null
    counts[id] = found?.length ?? 0
    const state: LoaderAvailability =
      found === null ? (anyAnswered ? 'empty' : 'unknown') : found.length > 0 ? 'ok' : 'empty'
    loaderAvailability.value = { ...loaderAvailability.value, [id]: state }
  })
  loaderVersionCounts.value = counts
  // La elegida puede haberse quedado sin versiones: se vuelve a Vanilla
  // en silencio (sin avisos de falta de soporte).
  if (selectedLoader.value !== 'vanilla' && loaderAvailability.value[selectedLoader.value] === 'empty') {
    selectedLoader.value = 'vanilla'
    loaderVersion.value = ''
    void refreshLoaderVersions()
  }
}

// Lanza una versión instalada (el backend resuelve cuenta y config;
// sin backend solo avisa en memoria). Mientras abre o en el minuto
// posterior se ignoran más clics: un segundo Minecraft encima no ayuda.
export async function playVersion(id: string): Promise<void> {
  if (playState.value === 'launching' || playLocked.value) {
    return
  }
  playId.value = id
  playState.value = 'launching'
  playDetail.value = ''
  const launched = await launchBackendVersion(id)
  if (launched.resp === null) {
    // Sin backend (navegador) se avisa y se vuelve a Jugar a los 4 s; con
    // backend el fallo es real (Java, JavaAgent, verificación…): se enseña
    // el motivo del motor y se libera el botón al instante en vez de dejar
    // el «Iniciando…» colgado.
    const online = await isBackendUp()
    if (!online) {
      playState.value = 'no-account'
      notify({ type: 'danger', title: 'Sin backend', message: 'El lanzamiento está desactivado (sin comunicación con Wails).' })
      const finished = playId.value
      window.setTimeout(() => {
        if (playId.value === finished && !playLocked.value) {
          playState.value = 'idle'
          playId.value = null
          playDetail.value = ''
        }
      }, 4000)
      return
    }
    playState.value = 'idle'
    playId.value = null
    playDetail.value = ''
    notify({ type: 'danger', title: 'No se pudo iniciar', message: launched.error ?? 'Revisa la configuración e inténtalo de nuevo.' })
    return
  }
  playState.value = 'launched'
  playDetail.value = ''
  playLocked.value = true
  notify({ type: 'success', title: 'Minecraft abierto', message: `Jugando ${id}.` })
  if (playUnlockTimer !== 0) {
    window.clearTimeout(playUnlockTimer)
    playUnlockTimer = 0
  }
  const finished = playId.value
  playUnlockTimer = window.setTimeout(() => {
    playUnlockTimer = 0
    if (playId.value === finished) {
      playLocked.value = false
      playState.value = 'idle'
      playId.value = null
      playDetail.value = ''
    }
  }, PLAY_LOCK_MS)
}

// Libera el botón Jugar (cancela el bloqueo y vuelve a Jugar).
function unlockPlay(): void {
  if (playUnlockTimer !== 0) {
    window.clearTimeout(playUnlockTimer)
    playUnlockTimer = 0
  }
  playLocked.value = false
  playState.value = 'idle'
  playId.value = null
  playDetail.value = ''
}

// Versión del evento de juego (vacía si no trae).
function gameEventVersion(event: BackendDownloadEvent): string {
  const version = event.data['version']
  return typeof version === 'string' ? version : ''
}

// Comprueba si el evento es de la versión en juego (sin versión = vale).
function isCurrentGameEvent(event: BackendDownloadEvent): boolean {
  const version = gameEventVersion(event)
  return version === '' || playId.value === null || version === playId.value
}

// Fase del arranque (game_prepare): compone el texto del Jugar en vivo para
// avisar que descarga/verifica. Con mensaje se usa tal cual; las librerías
// traen el archivo en `label`; al terminar la fase se limpia el detalle.
// El fin del juego (salida, crash o parada) libera el botón al instante,
// venga del arranque o de la partida: el temporizador queda de respaldo.

// Nombre del registro de la partida que se ha caído (vacío si no se sabe).
function crashLogName(data: Record<string, unknown>): string {
  const path = typeof data['minecraftLogPath'] === 'string' ? (data['minecraftLogPath'] as string) : ''
  if (path === '') {
    return ''
  }
  const parts = path.split(/[\\/]/).filter((part) => part !== '')
  return parts.length > 0 ? (parts[parts.length - 1] as string) : ''
}

// Si el panel de registros debe abrirse solo cuando el juego se cae.
async function shouldOpenLogsOnCrash(): Promise<boolean> {
  const settings = await getGameLogsSettings()
  return settings?.openOnCrash === true
}

// Al caerse un juego: si el usuario dejó el panel de registros abierto al
// caer, se abre ese (con el log de la partida); si no, el diálogo con la
// causa explicada.
async function openLogsOnCrash(logName: string, data: Record<string, unknown>): Promise<void> {
  const wantsLogs = await shouldOpenLogsOnCrash()
  if (wantsLogs && logName !== '') {
    openLogsPanel(logName)
    return
  }
  // El diálogo enseña el motivo en español (sustituye al aviso).
  openCrashFromEvent(data)
}

function handleGameEvent(event: BackendDownloadEvent): void {
  // Fin del juego: libera el botón venga del arranque o de la partida.
  if (event.type === 'game_exited' || event.type === 'game_crashed' || event.type === 'game_stopped') {
    if ((playState.value === 'launching' || playState.value === 'launched') && isCurrentGameEvent(event)) {
      if (event.type === 'game_crashed') {
        // Con "Abrir al caerse" activo manda el panel de registros (enseña
        // el log de la partida); si no, el diálogo con la causa.
        const logName = crashLogName(event.data)
        void openLogsOnCrash(logName, event.data)
      } else {
        notify({ type: 'info', title: 'Minecraft cerrado', message: 'Ya puedes lanzar otra partida.' })
      }
      unlockPlay()
    }
    return
  }
  if (playState.value !== 'launching') {
    return
  }
  if (event.type !== 'game_prepare') {
    if (
      event.type === 'game_started' ||
      event.type === 'game_exited' ||
      event.type === 'game_crashed' ||
      event.type === 'game_stopped'
    ) {
      playDetail.value = ''
    }
    return
  }
  const data = event.data
  const version = typeof data['version'] === 'string' ? (data['version'] as string) : ''
  if (version !== '' && playId.value !== null && version !== playId.value) {
    return
  }
  if (data['finished'] === true) {
    playDetail.value = ''
    return
  }
  const message = typeof data['message'] === 'string' ? (data['message'] as string) : ''
  const label = typeof data['label'] === 'string' ? (data['label'] as string) : ''
  const current = typeof data['current'] === 'number' ? (data['current'] as number) : 0
  const total = typeof data['total'] === 'number' ? (data['total'] as number) : 0
  const counter = total > 1 && current > 0 ? ` (${current}/${total})` : ''
  if (message !== '') {
    playDetail.value = `${message}${counter}`
  } else if (label !== '') {
    playDetail.value = `Descargando ${label}…${counter}`
  }
}

// Etiqueta del botón Jugar según su estado.
export function playLabel(id: string): string {
  if (playId.value === id && playState.value === 'launching') {
    return playDetail.value !== '' ? playDetail.value : 'Iniciando…'
  }
  if (playId.value === id && playState.value === 'launched') {
    return 'En juego'
  }
  if (playId.value === id && playState.value === 'no-account') {
    return 'Sin cuenta'
  }
  return 'Jugar'
}

// Jugar ocupado ahora mismo (abriendo o en el minuto posterior).
export function usePlayStatus() {
  const busy = computed<boolean>(() => playState.value === 'launching' || playLocked.value)
  return { playBusy: busy }
}

// Crea el cableado del panel. Recibe el cierre ya cableado desde el .vue
// (sin cierre no registra Escape: es el modo ligero del widget).
// El estado es compartido (ver arriba) para sobrevivir al cierre.
export function useDownloads(emitClose?: () => void) {
  // Versión marcada (o nulo): vive en el módulo (ver arriba).

  // Marca qué versiones ya están instaladas según el backend (sin
  // backend no se sabe: se dejan como están). Las instaladas que no están
  // en el manifiesto (directorios de modloaders como 26.3-forge-66.0.9) se
  // suman como entradas propias con su tipo real: si no, el selector nunca
  // las enseña aunque estén jugables en disco.
  async function refreshInstalled(): Promise<void> {
    const installed = await listBackendDownloadedVersions()
    // El botón Versión del menú depende de esta lista.
    void refreshMenuAvailability()
    if (installed.length === 0) {
      return
    }
    const known = new Map(installed.map((entry) => [entry.id, entry.type ?? '']))
    for (const entry of versions.value) {
      entry.installed = known.has(entry.id)
    }
    const present = new Set(versions.value.map((entry) => entry.id))
    for (const entry of installed) {
      if (!present.has(entry.id)) {
        versions.value.push({
          id: entry.id,
          type: entry.type !== '' ? entry.type : 'release',
          url: '',
          time: '',
          installed: true,
        })
        present.add(entry.id)
      }
    }
  }

  // Carga el manifiesto oficial (con respaldo fijo). La lista solo se
  // reasigna vacía: con versiones ya cargadas solo se refrescan las
  // instaladas (mutación) para que la selección del Dock no parpadee.
  // Si ya hay una carga en curso se espera a la misma en vez de duplicarla.
  async function loadManifest(force = false): Promise<void> {
    if (versions.value.length > 0 && !force) {
      manifestError.value = ''
      manifestStatus.value = 'ready'
      await refreshInstalled()
      return
    }
    if (manifestInflight !== null && !force) {
      await manifestInflight
      return
    }
    const flight = fetchManifest()
    manifestInflight = flight
    try {
      await flight
    } finally {
      if (manifestInflight === flight) {
        manifestInflight = null
      }
    }
  }

  // Descarga el manifiesto y marca instaladas (una sola vez por tanda).
  async function fetchManifest(): Promise<void> {
    const token = (manifestToken += 1)
    manifestStatus.value = 'loading'
    manifestError.value = ''
    try {
      const official = await loadManifestVersions()
      if (token !== manifestToken) {
        return
      }
      versions.value = official
      // La marcada puede haber desaparecido: se conserva si sigue existiendo.
      if (selectedId.value !== null && !official.some((entry) => entry.id === selectedId.value)) {
        selectedId.value = null
      }
      manifestStatus.value = 'ready'
    } catch (error) {
      if (token !== manifestToken) {
        return
      }
      versions.value = FALLBACK_VERSIONS.map((entry) => ({ ...entry }))
      manifestError.value = error instanceof Error ? error.message : 'Sin conexión'
      manifestStatus.value = 'error'
    }
    if (token === manifestToken) {
      await refreshInstalled()
    }
  }

  // Etiqueta del modloader para mostrar ("Forge 47.2.0" o "Vainilla").
  function loaderLabel(): string {
    const option = LOADER_OPTIONS.find((entry) => entry.id === selectedLoader.value)
    const name = option?.label ?? 'Vainilla'
    if (selectedLoader.value === 'vanilla' || loaderVersion.value === '') {
      return name
    }
    return `${name} ${loaderVersion.value}`
  }

  // Elige el modloader (resetea su versión a la última y recarga).
  function selectLoader(id: string): void {
    selectedLoader.value = id
    loaderVersion.value = ''
    void refreshLoaderVersions()
  }

  // Cambia de vista marcando sentido y sellando la navegación.
  function navigateTo(view: DownloadsView, direction: 'forward' | 'back'): void {
    mode.value = view
    navDirection.value = direction
    navToken.value += 1
  }

  // Abre la versión marcada. Solo se salta a la descarga si ESA versión tiene
  // una descarga aún viva (en curso o en pausa); si ya terminó (o falló), se
  // entra en su configuración para poder elegir otro modloader y reinstalar
  // sin recargar la interfaz.
  function openVersion(id: string): void {
    selectedId.value = id
    const active = download.value
    const ongoing =
      active !== null && active.version === id && !isTerminalState(active.state)
    navigateTo(ongoing ? 'download' : 'setup', 'forward')
    if (mode.value === 'setup') {
      void refreshLoaderVersions()
      void refreshVersionDetail()
      void refreshInspect()
      void checkLoaderAvailability()
    }
  }

  // Plan real de la versión marcada (metadatos del backend sin descargar).
  // Sin backend o sin red queda nulo y la UI usa las cifras estimadas.
  async function refreshInspect(): Promise<void> {
    const token = (inspectToken += 1)
    const entry = selected.value
    if (entry === null) {
      versionInspect.value = null
      versionInspectLoading.value = false
      return
    }
    versionInspectLoading.value = true
    try {
      const result = await inspectBackendVersion(entry.id)
      if (token !== inspectToken) {
        return
      }
      versionInspect.value = result
    } catch {
      if (token !== inspectToken) {
        return
      }
      versionInspect.value = null
    } finally {
      if (token === inspectToken) {
        versionInspectLoading.value = false
      }
    }
  }

  // Carga la ficha de la versión marcada (Java oficial que pide).
  // Si falla no pasa nada: la ficha se oculta sin romper el configurar.
  async function refreshVersionDetail(): Promise<void> {
    const token = (detailToken += 1)
    const entry = selected.value
    if (entry === null || entry.url === '') {
      versionDetail.value = null
      versionDetailLoading.value = false
      return
    }
    versionDetailLoading.value = true
    try {
      const detail = await loadVersionDetail(entry.url)
      if (token !== detailToken) {
        return
      }
      versionDetail.value = detail
    } catch {
      if (token !== detailToken) {
        return
      }
      versionDetail.value = null
    } finally {
      if (token === detailToken) {
        versionDetailLoading.value = false
      }
    }
  }

  // Reintenta la carga del manifiesto oficial (forzada).
  function retryManifest(): void {
    void loadManifest(true)
  }

  // Reintenta la carga de versiones del modloader.
  function retryLoaders(): void {
    void refreshLoaderVersions()
  }

  // Salta a la descarga en curso.
  function viewDownload(): void {
    if (download.value !== null) {
      selectedId.value = download.value.version
      navigateTo('download', 'forward')
    }
  }

  // Vuelve al explorador (la descarga sigue viva).
  function goBrowser(): void {
    navigateTo('browser', 'back')
  }

  // Vuelve a la pantalla de configuración de la versión desde una descarga
  // ya terminada: ahí se elige otro modloader (p. ej. pasar de Vanilla a
  // Forge) y se ven los requisitos antes de reinstalar.
  function goSetup(): void {
    if (selected.value === null && download.value !== null) {
      selectedId.value = download.value.version
    }
    navigateTo('setup', 'back')
    void refreshLoaderVersions()
    void refreshVersionDetail()
    void refreshInspect()
    void checkLoaderAvailability()
  }

  // Añade una línea a la cola (máximo 60).
  function pushLog(target: MockDownload, message: string): void {
    target.log.push(message)
    if (target.log.length > 60) {
      target.log.splice(0, target.log.length - 60)
    }
  }

  // Añade una línea cruda del instalador a su registro (máximo 40).
  function pushLoaderLine(install: MockLoaderInstall, line: string): void {
    install.log.push(line)
    if (install.log.length > 40) {
      install.log.splice(0, install.log.length - 40)
    }
  }

  // Titular cuidado para una línea del instalador: las fases propias van en
  // español y la salida cruda del jar oficial no se planta en la UI (esa va
  // al registro técnico).
  function friendlyLoaderMessage(raw: string): string {
    if (raw.startsWith('Library ')) {
      return 'Descargando librerías del perfil…'
    }
    if (raw.startsWith('Downloading ')) {
      return 'Descargando archivos del instalador…'
    }
    if (raw.startsWith('Extracting ')) {
      return 'Extrayendo instalador…'
    }
    if (raw.startsWith('Ejecutando el instalador oficial')) {
      return 'Ejecutando instalador oficial…'
    }
    if (raw.startsWith('El instalador oficial no pudo')) {
      return raw
    }
    if (raw === '') {
      return 'Ejecutando instalador oficial…'
    }
    return 'Ejecutando instalador oficial…'
  }

  // Estado del backend → estado de la UI (los textos son idénticos).
  function toMockState(state: string): MockDownloadState {
    if (
      state === 'pending' ||
      state === 'downloading' ||
      state === 'paused' ||
      state === 'cancelled' ||
      state === 'completed' ||
      state === 'error' ||
      state === 'verifying' ||
      state === 'redownloading'
    ) {
      return state
    }
    return 'downloading'
  }

  // Estados que ya no avanzan solos.
  function isTerminalState(state: MockDownloadState): boolean {
    return state === 'completed' || state === 'cancelled' || state === 'error'
  }

  // Vuelca el progreso real del backend sobre la descarga visible.
  function applyBackendProgress(target: MockDownload, progress: BackendProgress): void {
    target.percent = progress.percent
    target.mbDownloaded = progress.mbDownloaded
    target.mbTotal = progress.mbTotal
    target.speedMbps = progress.speedMbps
    target.state = toMockState(progress.state)
    target.currentSection = progress.currentSection
    target.sectionsCompleted = (progress.sectionsCompleted ?? []).filter(
      (section) => !(isAndroid && section.toLowerCase() === 'java'),
    )
    target.filesDownloaded = progress.filesDownloaded
    target.filesTotal = progress.filesTotal
    target.filesExisting = progress.filesExisting
    target.currentFile = progress.currentFile
    target.queuedCount = progress.queuedCount
    target.sections = (progress.sections ?? [])
      .filter((section) => !(isAndroid && section.name.toLowerCase() === 'java'))
      .map(
        (section): MockSectionProgress => ({
          name: section.name,
          doneFiles: section.doneFiles,
          totalFiles: section.totalFiles,
          mbDownloaded: section.mbDownloaded,
          mbTotal: section.mbTotal,
        }),
      )
    target.activeFiles = (progress.activeFiles ?? []).map((file): MockFileProgress => ({
      name: file.name,
      section: file.section,
      percent: file.percent,
    }))
    target.log = (progress.log ?? []).slice(-60)
    target.ticks += 1
  }

  // Marca la versión como instalada en el explorador.
  function markInstalled(versionId: string): void {
    const entry = versions.value.find((item) => item.id === versionId)
    if (entry !== undefined) {
      entry.installed = true
    }
    // Un modloader instala un id nuevo (1.21.1-forge-52.0.1) que no está en el
    // manifiesto oficial: marcarlo no basta porque no existe en `versions`.
    // Se relee la lista real del backend para que el selector lo enseñe en
    // cuanto termina la descarga, sin esperar a reabrir el panel.
    void refreshInstalled()
  }

  // Sondea el estado real (cada segundo) hasta el final del flujo
  // (versión + modloader si lo hay).
  async function pollBackend(): Promise<void> {
    const target = download.value
    if (target === null || target.backendId === null || polling) {
      return
    }
    polling = true
    try {
      const progress = await getBackendDownloadStatus(target.backendId)
      if (progress === null) {
        // El backend purga los terminales a los 30 s: si ya era terminal
        // se para; si no, se perdió el estado en curso.
        if (isTerminalState(target.state)) {
          stopPoll()
        } else {
          target.state = 'error'
          target.errorMessage = 'Se perdió el estado de la descarga.'
          pushLog(target, target.errorMessage)
          stopPoll()
        }
        return
      }
      applyBackendProgress(target, progress)
      target.elapsedSeconds += POLL_INTERVAL_SECONDS
      if (target.state === 'completed') {
        await onVersionCompleted(target)
      } else if (target.state === 'error') {
        target.errorMessage = await getBackendDownloadError(target.backendId)
        if (target.errorMessage !== '') {
          pushLog(target, target.errorMessage)
        }
        stopPoll()
      } else if (isTerminalState(target.state)) {
        stopPoll()
      }
    } finally {
      polling = false
    }
  }

  // Arranca el sondeo si no corre.
  function ensurePoll(): void {
    if (pollTimer === 0) {
      pollTimer = window.setInterval(() => {
        void pollBackend()
      }, POLL_INTERVAL_MS)
    }
  }

  // Para el sondeo.
  function stopPoll(): void {
    if (pollTimer !== 0) {
      window.clearInterval(pollTimer)
      pollTimer = 0
    }
    polling = false
  }

  // La versión base terminó: con modloader se marca el paso extra como
  // pendiente ANTES de resolver nada (la UI ya enseña fase modloader y no
  // se cuela la pantalla de finalizado en medio); sin modloader se marca
  // como instalada y cierra el flujo.
  async function onVersionCompleted(target: MockDownload): Promise<void> {
    const forInstance = target.instanceName !== ''
    if (target.loaderInstall !== null) {
      if (target.loaderInstall.done) {
        if (forInstance) {
          pushLog(target, `Versión ${target.version} añadida a ${target.instanceName}.`)
          notify({ type: 'success', title: 'Versión añadida', message: `${target.version} en ${target.instanceName}.` })
        } else {
          markInstalled(target.version)
          pushLog(target, `Versión ${target.version} lista para jugar.`)
        }
        stopPoll()
      }
      return
    }
    if (pendingLoaderId === 'vanilla') {
      if (forInstance) {
        pushLog(target, `Versión ${target.version} añadida a ${target.instanceName}.`)
        notify({ type: 'success', title: 'Versión añadida', message: `${target.version} en ${target.instanceName}.` })
      } else {
        markInstalled(target.version)
        pushLog(target, `Versión ${target.version} lista para jugar.`)
      }
      stopPoll()
      return
    }
    if (target.loaderPending) {
      return
    }
    target.loaderPending = true
    pushLog(target, `Base lista. Preparando ${target.loader}…`)
    await beginLoaderInstall(target)
  }

  // Arranca el paso extra del modloader tras la versión base (en la
  // instancia destino si la descarga es para una, si no en el juego global).
  async function beginLoaderInstall(target: MockDownload): Promise<void> {
    let loaderVersion = pendingLoaderVersion
    if (loaderVersion === '') {
      loaderVersion = await resolveBackendModLoaderVersion(pendingLoaderId, target.version)
    }
    if (loaderVersion === '') {
      target.loaderPending = false
      pushLog(target, 'No se pudo resolver la versión del modloader: queda la base.')
      if (target.instanceName !== '') {
        notify({ type: 'success', title: 'Versión añadida', message: `${target.version} en ${target.instanceName}.` })
      } else {
        markInstalled(target.version)
      }
      stopPoll()
      return
    }
    const option = LOADER_OPTIONS.find((entry) => entry.id === pendingLoaderId)
    const label = `${option?.label ?? pendingLoaderId} ${loaderVersion}`
    const forInstance = target.instanceName !== ''
    const sessionId = forInstance
      ? (await installInstanceLoader(target.instanceName, pendingLoaderId, loaderVersion, target.version)).sessionId
      : await installBackendModLoader(pendingLoaderId, loaderVersion, target.version)
    if (sessionId === null || sessionId === '') {
      target.loaderPending = false
      pushLog(target, 'No se pudo arrancar el instalador del modloader: queda la base.')
      if (forInstance) {
        notify({ type: 'success', title: 'Versión añadida', message: `${target.version} en ${target.instanceName}.` })
      } else {
        markInstalled(target.version)
      }
      stopPoll()
      return
    }
    target.loader = label
    target.loaderPending = false
    target.loaderInstall = {
      sessionId,
      loaderId: pendingLoaderId,
      loaderLabel: label,
      loaderVersion,
      message: 'Preparando instalador…',
      log: [],
      progress: 0,
      total: 0,
      done: false,
      error: '',
    } satisfies MockLoaderInstall
    pushLog(target, `Instalando ${label}…`)
  }

  // Eventos del backend: progreso de la descarga, pasos del instalador y
  // fases del arranque del juego (estas últimas alimentan el botón Jugar).
  function handleBackendEvent(event: BackendDownloadEvent): void {
    // Fases del arranque: van al Jugar en vivo, con o sin panel abierto.
    if (event.type.startsWith('game_')) {
      handleGameEvent(event)
      return
    }
    const target = download.value
    if (target === null) {
      return
    }
    if (event.type.startsWith('download_')) {
      if (target.backendId === null || event.id !== target.backendId) {
        return
      }
      // Fallo directo (sin progreso): se marca para no dejarla colgada.
      if (event.type === 'download_error') {
        const reason = event.data['error']
        target.state = 'error'
        target.errorMessage = typeof reason === 'string' && reason !== '' ? reason : 'La descarga falló.'
        pushLog(target, target.errorMessage)
        stopPoll()
        return
      }
      const progress = event.data as unknown as BackendProgress | null
      if (progress !== null && typeof progress === 'object' && typeof progress.percent === 'number') {
        applyBackendProgress(target, progress)
        if (target.state === 'completed') {
          void onVersionCompleted(target)
        } else if (isTerminalState(target.state)) {
          stopPoll()
        }
      }
      return
    }
    if (!event.type.startsWith('modloader_')) {
      return
    }
    const install = target.loaderInstall
    if (install === null || event.id !== install.sessionId) {
      return
    }
    const data = event.data
    if (event.type === 'modloader_resolving') {
      install.message = 'Resolviendo versión…'
      install.progress = 0
      install.total = 0
      pushLoaderLine(install, 'Resolviendo versión…')
    } else if (event.type === 'modloader_downloading') {
      const name = typeof data['message'] === 'string' ? (data['message'] as string) : ''
      install.message = name !== '' ? `Descargando ${name}` : 'Descargando archivos…'
      pushLoaderLine(install, install.message)
      if (typeof data['progress'] === 'number') {
        install.progress = data['progress'] as number
      }
      if (typeof data['total'] === 'number') {
        install.total = data['total'] as number
      }
    } else if (event.type === 'modloader_installing') {
      // El backend reenvía cruda cada línea del instalador oficial: el
      // titular se cuida (fase en español) y la línea va al registro.
      const raw = typeof data['message'] === 'string' ? (data['message'] as string) : ''
      install.message = friendlyLoaderMessage(raw)
      install.progress = 0
      install.total = 0
      if (raw !== '') {
        pushLoaderLine(install, raw)
      }
    }
    if (event.type === 'modloader_installed') {
      install.done = true
      install.progress = install.total
      markInstalled(target.version)
      pushLog(target, `${install.loaderLabel} instalado. Versión lista para jugar.`)
      notify({ type: 'success', title: 'Modloader instalado', message: install.loaderLabel })
      stopPoll()
    } else if (event.type === 'modloader_error') {
      const reason = typeof data['error'] === 'string' ? (data['error'] as string) : 'Error desconocido'
      install.error = reason
      pushLog(target, `El modloader falló (${reason}): queda la base instalada.`)
      notify({ type: 'danger', title: 'El modloader falló', message: reason })
      markInstalled(target.version)
      stopPoll()
    }
  }

  // Avanza la descarga un paso (cada 200 ms); se para sola al terminar.
  function tick(): void {
    const target = download.value
    if (target === null || (target.state !== 'downloading' && target.state !== 'verifying')) {
      stopTimer()
      return
    }
    // La verificación corre en su propio paso (tarda un rato a propósito).
    if (target.state === 'verifying') {
      tickVerify(target)
      return
    }
    target.ticks += 1
    target.elapsedSeconds += 0.2
    target.percent = Math.min(100, target.percent + 0.5 + Math.random())
    target.mbDownloaded = (target.mbTotal * target.percent) / 100
    target.speedMbps = 6 + Math.random() * 22
    target.filesDownloaded = Math.floor((target.filesTotal * target.percent) / 100)

    // Sección en curso según el tramo (5 secciones de 20 puntos).
    const sectionAt = Math.min(SECTION_KEYS.length - 1, Math.floor(target.percent / 20))
    const currentKey = SECTION_KEYS[sectionAt]!
    if (currentKey !== target.currentSection) {
      target.currentSection = currentKey
      pushLog(target, `Sección ${sectionLabel(currentKey)} en curso…`)
    }

    // Progreso por sección.
    target.sections = SECTION_KEYS.map((key, index): MockSectionProgress => {
      const totalFiles = 20 + (hashOf(target.version + key) % 80)
      const done =
        index < sectionAt
          ? totalFiles
          : index > sectionAt
            ? 0
            : Math.floor(totalFiles * ((target.percent - index * 20) / 20))
      const sectionMb = target.mbTotal / SECTION_KEYS.length
      return {
        name: key,
        doneFiles: done,
        totalFiles,
        mbDownloaded:
          index < sectionAt ? sectionMb : index > sectionAt ? 0 : sectionMb * ((target.percent - index * 20) / 20),
        mbTotal: sectionMb,
      }
    })
    target.sectionsCompleted = SECTION_KEYS.slice(0, sectionAt)

    // Archivos activos (rotan con los pasos).
    const names = SECTION_FILES[currentKey] ?? []
    target.activeFiles = [0, 1, 2].map((slot): MockFileProgress => {
      const name = names[(target.ticks + slot) % Math.max(1, names.length)] ?? currentKey
      return {
        name,
        section: currentKey,
        percent: Math.min(99, 20 + ((target.ticks * 13 + slot * 29) % 80)),
      }
    })
    target.currentFile = target.activeFiles[0]?.name ?? ''
    target.queuedCount = Math.max(0, target.filesTotal - target.filesDownloaded)

    // Alguna línea de vez en cuando (como el log[] de Go).
    if (target.ticks % 6 === 0 && target.currentFile !== '') {
      pushLog(target, `Bajando ${target.currentFile}…`)
    }

    // Al 100 % pasa a verificar (si la opción sigue activa) o se completa.
    if (target.percent >= 100) {
      if (verifyAfterDownload.value) {
        target.state = 'verifying'
        target.verifyPercent = 0
        target.verifiedFiles = 0
        target.verifyCurrent = ''
        target.speedMbps = 0
        pushLog(target, 'Descarga completa. Verificando archivos…')
        return
      }
      completeDownload(target)
      return
    }
  }

  // Avanza la verificación de integridad un paso (cada 200 ms): recorre
  // los archivos comprobando su hash hasta marcarlos todos como buenos.
  function tickVerify(target: MockDownload): void {
    target.ticks += 1
    target.elapsedSeconds += 0.2
    target.verifyPercent = Math.min(100, target.verifyPercent + 2 + Math.random() * 3)
    target.verifiedFiles = Math.floor((target.filesDownloaded * target.verifyPercent) / 100)
    const names = SECTION_FILES[target.currentSection] ?? []
    target.verifyCurrent = names[target.verifiedFiles % Math.max(1, names.length)] ?? target.currentSection
    if (target.ticks % 12 === 0) {
      pushLog(target, `Verificados ${target.verifiedFiles} de ${target.filesDownloaded} archivos…`)
    }
    if (target.verifyPercent >= 100) {
      target.verifiedFiles = target.filesDownloaded
      completeDownload(target)
    }
  }

  // Marca la descarga como completada y su versión como instalada.
  function completeDownload(target: MockDownload): void {
    target.state = 'completed'
    target.speedMbps = 0
    markInstalled(target.version)
    pushLog(target, `Versión ${target.version} lista para jugar.`)
    stopTimer()
  }

  // Arranca el temporizador si no corre.
  function ensureTimer(): void {
    if (timer === 0) {
      timer = window.setInterval(tick, 200)
    }
  }

  // Para el temporizador.
  function stopTimer(): void {
    if (timer !== 0) {
      window.clearInterval(timer)
      timer = 0
    }
  }

  // Empieza a bajar la versión marcada con su modloader (descarga real
  // con respaldo simulado; a una instancia si hay destino fijado). Solo una
  // a la vez: si había otra real en curso, se cancela en el backend antes
  // de sustituirla.
  async function startDownload(): Promise<void> {
    const entry = selected.value
    if (entry === null) {
      return
    }
    const previous = download.value
    if (previous !== null && previous.backendId !== null) {
      stopPoll()
      void cancelBackendDownload(previous.backendId)
    }
    stopTimer()
    const loader = loaderLabel()
    pendingLoaderId = selectedLoader.value
    pendingLoaderVersion = loaderVersion.value
    const instanceName = pendingInstanceTarget
    download.value = {
      id: `dl-${Date.now()}-${entry.id}`,
      version: entry.id,
      loader,
      ticks: 0,
      elapsedSeconds: 0,
      state: 'downloading',
      percent: 0,
      mbDownloaded: 0,
      mbTotal: estimateMb(entry.id, selectedLoader.value),
      speedMbps: 0,
      currentSection: SECTION_KEYS[0]!,
      sectionsCompleted: [],
      sectionsTotal: SECTION_KEYS.length,
      filesDownloaded: 0,
      filesTotal: estimateFiles(entry.id, selectedLoader.value),
      filesExisting: 0,
      currentFile: '',
      queuedCount: 0,
      sections: [],
      activeFiles: [],
      log: [
        instanceName !== ''
          ? `Preparando ${entry.id} con ${loader} para ${instanceName}…`
          : `Preparando descarga de ${entry.id} con ${loader}…`,
      ],
      backendId: null,
      instanceName,
      loaderInstall: null,
      loaderPending: false,
      errorMessage: '',
      verifyPercent: 0,
      verifyCurrent: '',
      verifiedFiles: 0,
      failedFiles: 0,
    }
    navigateTo('download', 'forward')
    const target = download.value
    // Destino instancia: la cola compartida la añade a la instancia (sin
    // simulación: el progreso llega por los mismos eventos download_*).
    if (instanceName !== '') {
      const asked = await addGameInstanceVersion(instanceName, entry.id)
      if (download.value !== target) {
        return
      }
      if (asked.error !== null || asked.downloadId === '') {
        target.state = 'error'
        target.errorMessage = asked.error ?? 'No se pudo añadir la versión.'
        pushLog(target, target.errorMessage)
        notify({ type: 'danger', title: 'No se pudo añadir', message: target.errorMessage })
        return
      }
      target.backendId = asked.downloadId
      pushLog(target, `Añadiendo ${entry.id} a ${instanceName}…`)
      return
    }
    // Intento real primero (usa la config del backend); sin backend cae a
    // la simulación local con la misma forma.
    const info = await startBackendFullDownload(entry.id)
    if (info === null || info.id === '' || download.value !== target) {
      ensureTimer()
      return
    }
    target.backendId = info.id
    target.state = toMockState(info.state)
    pushLog(target, `Descarga real iniciada (${info.id}).`)
    ensurePoll()
    void pollBackend()
  }

  // Pausa la descarga en curso (real o simulada).
  async function pauseDownload(): Promise<void> {
    const target = download.value
    if (target === null || target.state !== 'downloading') {
      return
    }
    if (target.backendId !== null) {
      const ok = await pauseBackendDownload(target.backendId)
      if (!ok) {
        notify({ type: 'danger', title: 'Sin respuesta', message: 'No se pudo pausar la descarga.' })
        return
      }
    }
    target.state = 'paused'
    pushLog(target, 'Descarga en pausa.')
  }

  // Reanuda la descarga en pausa (real o simulada).
  async function resumeDownload(): Promise<void> {
    const target = download.value
    if (target === null || target.state !== 'paused') {
      return
    }
    if (target.backendId !== null) {
      const ok = await resumeBackendDownload(target.backendId)
      if (!ok) {
        notify({ type: 'danger', title: 'Sin respuesta', message: 'No se pudo reanudar la descarga.' })
        return
      }
      ensurePoll()
    } else {
      ensureTimer()
    }
    target.state = 'downloading'
    pushLog(target, 'Descarga reanudada.')
  }

  // Cancela la descarga en curso (real o simulada).
  async function cancelDownload(): Promise<void> {
    const target = download.value
    if (target === null) {
      return
    }
    if (target.backendId !== null) {
      await cancelBackendDownload(target.backendId)
      stopPoll()
    } else {
      stopTimer()
    }
    target.loaderPending = false
    target.state = 'cancelled'
    pushLog(target, 'Descarga cancelada.')
  }

  // Escape cierra el panel (pila global: lo de arriba cierra primero).
  // Solo el panel lo registra; el widget no consume la tecla.
  if (emitClose !== undefined) {
    useEscape(emitClose)
  }

  // El catálogo oficial se carga al abrir (una vez por apertura).
  void loadManifest()
  // Los eventos del backend se escuchan una sola vez en la vida de la app
  // (sin runtime no hacen nada y el sondeo + la simulación cubren el flujo).
  if (!backendEventsArmed) {
    backendEventsArmed = true
    onBackendEvent(handleBackendEvent)
  }

  return {
    versions,
    manifestStatus,
    manifestError,
    retryManifest,
    selectedId,
    selected,
    mode,
    navDirection,
    navToken,
    download,
    selectedLoader,
    loaderVersion,
    loaderVersions,
    loaderStatus,
    loaderError,
    retryLoaders,
    versionDetail,
    versionDetailLoading,
    versionInspect,
    versionInspectLoading,
    refreshInspect,
    playLabel,
    selectLoader,
    loaderLabel,
    openVersion,
    viewDownload,
    goBrowser,
    goSetup,
    startDownload,
    pauseDownload,
    resumeDownload,
    cancelDownload,
    playVersion,
    verifyAfterDownload,
  }
}

// Cableado ligero para el widget del menú: la descarga en curso y sus
// controles, sin efectos de panel (sin Escape). Los ayudantes de texto
// salen directos del módulo.
export function useActiveDownload() {
  const store = useDownloads()
  return {
    download: store.download,
    viewDownload: store.viewDownload,
    pauseDownload: store.pauseDownload,
    resumeDownload: store.resumeDownload,
    cancelDownload: store.cancelDownload,
    etaText,
    formatMb,
    stateLabel,
    sectionLabel,
  }
}
