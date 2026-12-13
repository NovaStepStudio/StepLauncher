// Puente del panel de ajustes con el backend (launcher_config.json).
// Lee la config real al abrir y guarda cada cambio al toque; sin backend
// valen los defectos en memoria. La apariencia vive en su propio sistema;
// el fondo personalizado sí se persiste aquí (personalization.background).
import { ref } from 'vue'
import { isAndroid } from '@/Common/Composables/Platform'
import type { Config } from '@/Common/NativeWails/Index'
import type { GoogleFontFamily } from '@/Common/NativeWails/Index'
import type { GPUInfo } from '@/Common/NativeWails/Index'
import type { JavaInstallation } from '@/Common/NativeWails/Index'
import {
  applyDownloadPreset,
  clearAllCache,
  deleteCacheCategory,
  detectGPUs,
  detectJavaInstallations,
  getConfig,
  getDirectorySettings,
  getHideLauncher,
  GetLauncherFullscreen,
  getMinecraftConfig,
  getPersonalization,
  getSkipVerify,
  getUiScale,
  javaModeToBackend,
  javaModeToUI,
  pickBackgroundFile,
  setAuthVerify,
  setCacheTTLs,
  setConcurrentDownloads,
  setDownloadJavaRuntime,
  setGameLogsSettings,
  setHideLauncher,
  setMaxMbps,
  setMaxRAM,
  setMaxRetries,
  setMaxStallRetries,
  setMinMbps,
  pickJavaAgentFile,
  setProxyAll,
  setSeparateGameDir,
  setSkipVerify,
  setStallTimeoutSeconds,
  setTrayOnClose,
  setNotifyInstall,
  setNotifyLaunch,
  setUiScale,
  setVerifyBeforeLaunch,
  setVerifyIntegrity,
  totalRamGB,
  updateMinecraftConfig,
  updatePersonalization,
  listBackgroundTracks,
  pickMusicTrackFile,
  addBackgroundTrack,
  removeBackgroundTrack,
  GetRichPresenceConfig,
  GetStartWithSystem,
  SetRichPresenceEnabled,
  SetStartWithSystem,
  deleteFontFile,
  importFontFile,
  importGoogleFont,
  listFontSlots,
  pickFontFile,
  searchGoogleFonts,
  updateFontSlot,
} from '@/Common/NativeWails/Index'
import type { BackgroundPick } from '@/Common/NativeWails/Index'
import type { UiSelectOption } from '@/Common/Components/Ui/UiSelect/UiSelect'
import { commitAppearance, setCustomFontSlots, useAppearance } from '@/Common/Composables/Appearance'
import { setLauncherFullscreen, syncLauncherFullscreen } from '@/Common/Composables/Window'
import { refreshBackground } from '@/Common/Composables/Background'
import { refreshBackgroundMusic, startBackgroundMusic } from '@/Common/Composables/BackgroundMusic'

// Sombra propia de una tipografía (nulo = sin sombra).
export interface FontSlot {
  type: string
  name: string
  path: string
  sizePx?: number
  shadow?: { color: string; blur: number; offsetX: number; offsetY: number } | null
}

// Foto plana con las claves del panel (las mismas de SettingsModal).
export interface BackendSnapshot {
  switches: Record<string, boolean>
  numbers: Record<string, number>
  texts: Record<string, string>
  lists: Record<string, string[]>
  totalRamGB: number
  javaOptions: string[]
  gpuDevices: GPUInfo[]
  // Vino de launcher_config.json (false = defectos sin backend).
  fromBackend: boolean
}

// Biblioteca de tipografías importadas (reactiva, la comparte el panel).
export const customFonts = ref<FontSlot[]>([])

// Recarga la biblioteca de fuentes (registros del backend + @font-face).
export async function loadCustomFonts(): Promise<FontSlot[]> {
  const slots = await listFontSlots()
  const mapped: FontSlot[] = slots
    .filter((slot) => typeof slot.name === 'string' && slot.name.trim() !== '')
    .map((slot) => ({
      type: slot.type === 'primary' ? 'primary' : 'secundary',
      name: slot.name.trim(),
      path: slot.path,
      sizePx: slot.sizePx ?? 0,
      shadow: slot.shadow ?? null,
    }))
  customFonts.value = mapped
  setCustomFontSlots(mapped)
  return mapped
}

// Nombre base de una ruta (para mostrar rutas relativas).
export function baseFileName(path: string): string {
  const clean = path.replace(/\\/g, '/')
  const index = clean.lastIndexOf('/')
  return index >= 0 ? clean.slice(index + 1) : clean
}

// Javas descargados por el launcher (reactivo: lo comparten el panel, el
// gestor de Java y el widget de descargas). El estado vive en Common para que
// el widget siga viéndolo con el sub-panel cerrado.
import { javaInstalls, loadJavaInstalls } from '@/Common/Composables/JavaDownloads'

export { javaInstalls as managedJavaInstalls }

// Recarga los Javas descargados (vacío sin backend).
export { loadJavaInstalls as loadManagedJava }

// Opciones del selector de Javas descargados: cada instalación con su
// proveedor, versión y plataforma. El valor guardado se conserva aunque ya
// no exista, para no perder la elección si la instalación se borró.
export function managedJavaOptions(
  installs: JavaInstallation[],
  current: string,
): UiSelectOption[] {
  const options: UiSelectOption[] = []
  const seen = new Set<string>()
  for (const installation of installs) {
    const path = installation.javaPath.trim()
    if (path === '' || seen.has(path)) {
      continue
    }
    seen.add(path)
    options.push({
      value: path,
      label: `${installation.providerLabel} ${installation.version} (${installation.os} ${installation.arch})`,
    })
  }
  const kept = current.trim()
  if (kept !== '' && !seen.has(kept)) {
    options.push({ value: kept, label: `${baseFileName(kept)} (no encontrado)` })
  }
  return options
}

// Usa un Java descargado: modo managed + ruta del binario en una sola guarda.
export function useManagedJava(path: string): Promise<boolean> {
  invalidateBackendCache()
  return updateMinecraftConfig({ javaMode: 'managed', javaManagedPath: path.trim() })
}

// Opciones del Java del sistema: la detección trae "ruta (versión)" y el
// valor es la ruta (corte por el último " ("; la versión no lleva
// paréntesis). El actual se conserva aunque ya no se detecte.
export function javaInstallOptions(entries: string[], current: string): UiSelectOption[] {
  const options: UiSelectOption[] = [{ value: '', label: 'Automático (PATH)' }]
  const seen = new Set<string>([''])
  const push = (value: string, label: string): void => {
    if (!seen.has(value)) {
      seen.add(value)
      options.push({ value, label })
    }
  }
  for (const entry of entries) {
    const text = entry.trim()
    if (text === '') {
      continue
    }
    const cut = text.lastIndexOf(' (')
    if (cut > 0 && text.endsWith(')')) {
      push(text.slice(0, cut), text)
    } else {
      push(text, text)
    }
  }
  const kept = current.trim()
  if (kept !== '' && !seen.has(kept)) {
    push(kept, kept)
  }
  return options
}

// Opciones del selector de GPU: la automática primero y luego cada GPU
// detectada (la predeterminada se marca). El valor guardado se conserva
// aunque ya no se detecte, para no perder la elección del usuario.
export function gpuDeviceOptions(devices: GPUInfo[], current: string): UiSelectOption[] {
  const options: UiSelectOption[] = [
    { value: 'auto', label: 'Automática (la del sistema)' },
    { value: 'off', label: 'Desactivada (no fijar GPU)' },
  ]
  const seen = new Set<string>(['auto', 'off'])
  for (const device of devices) {
    const id = device.id.trim()
    if (id === '' || seen.has(id)) {
      continue
    }
    seen.add(id)
    const label = device.isDefault ? `${device.name} (predeterminada)` : device.name
    options.push({ value: id, label })
  }
  const kept = current.trim()
  if (kept !== '' && !seen.has(kept)) {
    options.push({ value: kept, label: kept })
  }
  return options
}

// Foto cacheada (los ajustes abren al instante tras la primera carga;
// cada guardado la invalida, así que nunca enseña datos viejos).
let snapshotCache: BackendSnapshot | null = null
let snapshotInflight: Promise<BackendSnapshot> | null = null

// Carga todo lo persistido (cachea; force re-lee del backend).
export async function loadBackendSettings(force = false): Promise<BackendSnapshot> {
  if (!force && snapshotCache !== null) {
    return snapshotCache
  }
  if (!force && snapshotInflight !== null) {
    return snapshotInflight
  }
  const flight = fetchBackendSettings()
  snapshotInflight = flight
  try {
    const snapshot = await flight
    snapshotCache = snapshot
    return snapshot
  } finally {
    if (snapshotInflight === flight) {
      snapshotInflight = null
    }
  }
}

// Invalida la caché (cada guardado la llama: la próxima apertura re-lee).
export function invalidateBackendCache(): void {
  snapshotCache = null
}

// Enciende o apaga la tarjeta de cuenta (Apariencia > Menú principal). Con la
// tarjeta puesta el acceso a cuentas es la tarjeta; apagada, es el botón
// "Cuenta" del menú. Se guarda al toque como el resto de apariencia.
function setAccountCard(value: boolean): void {
  const appearance = useAppearance()
  appearance.accountCard.value = value
  commitAppearance()
}

// Modo de almacenamiento y ruta personalizada en curso (el backend los
// guarda en el bootstrap, no en la config del panel).
const currentDirMode = ref<string>('normal')
const currentCustomDir = ref<string>('')

// Convierte una duración de Go ("24h0m0s", "30m") a horas redondeadas.
// Vacío = el valor por defecto.
function durationToHours(value: string | undefined, fallbackHours: number): number {
  const raw = (value ?? '').trim()
  if (raw === '') {
    return fallbackHours
  }
  const match = /^([0-9]+(?:\.[0-9]+)?)h/.exec(raw)
  if (match) {
    return Math.max(1, Math.round(Number(match[1])))
  }
  const minutes = /^([0-9]+)m/.exec(raw)
  if (minutes) {
    return Math.max(1, Math.round(Number(minutes[1]) / 60))
  }
  return fallbackHours
}

// Convierte horas al formato de duración que entiende el backend.
function hoursToDuration(hours: number): string {
  const safe = Math.max(1, Math.round(hours))
  return `${safe}h`
}

// Guarda la caducidad de una categoría de caché. El backend aplica las
// cinco juntas, así que se leen las demás de la config actual.
async function saveCacheTTL(category: 'manifest' | 'assets' | 'versions' | 'modloader' | 'java', hours: number): Promise<void> {
  const config = await getConfig()
  const launcher = config?.launcher
  const current = {
    manifest: launcher?.cacheTTLManifest ?? hoursToDuration(24),
    assets: launcher?.cacheTTLAssets ?? hoursToDuration(48),
    versions: launcher?.cacheTTLVersions ?? hoursToDuration(24),
    modloader: launcher?.cacheTTLModloader ?? hoursToDuration(24),
    java: launcher?.cacheTTLJava ?? hoursToDuration(48),
  }
  current[category] = hoursToDuration(hours)
  await setCacheTTLs(current.manifest, current.assets, current.versions, current.modloader, current.java)
}

// La elección de carpeta se guarda en memoria hasta que el usuario pulsa
// «Mover y aplicar»: cambiar de ubicación mueve archivos y pide confirmación,
// así que no puede dispararse al tocar un desplegable o escribir una ruta.
async function saveDirectoryMode(mode: string, customPath: string): Promise<void> {
  currentDirMode.value = mode.trim() === '' ? 'normal' : mode.trim()
  currentCustomDir.value = customPath.trim()
}

// Valores en curso del panel de ubicación (los usa el botón de aplicar).
export function getStorageDraft(): { mode: string; customPath: string } {
  return { mode: currentDirMode.value, customPath: currentCustomDir.value }
}

// Sincroniza el borrador con la ruta ya aplicada (tras una mudanza).
export function setStorageDraft(mode: string, customPath: string): void {
  currentDirMode.value = mode.trim() === '' ? 'normal' : mode.trim()
  currentCustomDir.value = customPath.trim()
}

// Lee la foto completa del backend (una vez por caché; ver arriba).
async function fetchBackendSettings(): Promise<BackendSnapshot> {
  const switches: Record<string, boolean> = {}
  // Tarjeta de cuenta (vive en la apariencia; sin backend vale el defecto).
  switches['accountCard'] = useAppearance().accountCard.value
  const numbers: Record<string, number> = {}
  const texts: Record<string, string> = {}
  const lists: Record<string, string[]> = {}
  const config = await getConfigSnapshot()
  const fromBackend = config !== null
  if (config !== null) {
    const launcher = config.launcher
    const mc = config.minecraftConfig
    // Registros: retención y apertura al caerse (viven en gameLogs).
    const gameLogs = config.gameLogs
    if (gameLogs !== undefined && gameLogs !== null) {
      switches['openOnCrash'] = gameLogs.openOnCrash ?? false
      texts['logsKeepDays'] = String(gameLogs.keepDays ?? 0)
      texts['logsMaxSize'] = String(gameLogs.maxSizeMB ?? 0)
      texts['logsMaxLines'] = String(gameLogs.maxLines ?? 2000)
    }
    // Lecturas independientes en paralelo (un solo viaje al backend).
    const [richPresence, hideLauncher, startWithSystem, skipVerify, uiScale, launcherFullscreen, directory] = await Promise.all([
      GetRichPresenceConfig(),
      getHideLauncher(),
      GetStartWithSystem(),
      getSkipVerify(),
      getUiScale(),
      GetLauncherFullscreen(),
      getDirectorySettings(),
    ])
    switches['trayOnClose'] = launcher.trayOnClose ?? true
    switches['notifyInstall'] = launcher.notifyInstall ?? true
    switches['notifyLaunch'] = launcher.notifyLaunch ?? true
    switches['richPresence'] = richPresence
    switches['hideLauncher'] = hideLauncher
    switches['startWithSystem'] = startWithSystem ?? launcher.startWithSystem ?? false
    // Pantalla completa del launcher (nulo sin backend: vale el defecto).
    // OJO: la clave es 'launcherFullscreen' y no 'fullscreen' a propósito: la
    // pantalla completa del JUEGO usa esa clave y ambas comparten el mapa de
    // interruptores del panel. Con la misma clave, una pisaba a la otra y el
    // juego nunca recibía el ajuste.
    if (launcherFullscreen !== null) {
      switches['launcherFullscreen'] = launcherFullscreen
      syncLauncherFullscreen(launcherFullscreen)
    }
    switches['verifyBeforeLaunch'] = launcher.verifyBeforeLaunch ?? true
    switches['authVerify'] = mc.authVerify
    switches['offlineMode'] = mc.offlineMode
    switches['compatMode'] = mc.compatMode
    switches['downloadJava'] = launcher.downloadJavaRuntime ?? true
    switches['proxyEnabled'] = mc.proxyEnabled
    switches['skipVerify'] = skipVerify
    switches['verifyIntegrity'] = launcher.verifyIntegrity ?? false
    switches['fullscreen'] = mc.fullscreen
    switches['gpuShaderCacheDisabled'] = mc.gpuShaderCacheDisabled ?? false
    switches['gpuThreading'] = mc.gpuThreading ?? true
    switches['gpuVsyncOff'] = mc.gpuVsyncOff ?? false
    switches['detailedLogs'] = mc.detailedLogs
    switches['customAgentEnabled'] = mc.customAgentEnabled ?? false
    switches['separateGameDir'] = mc.separateGameDir ?? true
    numbers['parallel'] = launcher.concurrentDownloads
    numbers['maxMbps'] = launcher.maxMbps
    numbers['minMbps'] = launcher.minMbps
    numbers['ram'] = launcher.maxRamGB
    numbers['maxRetries'] = launcher.maxRetries
    numbers['stallTimeout'] = Math.round(launcher.stallTimeoutMs / 1000)
    numbers['maxStallRetries'] = launcher.maxStallRetries
    numbers['uiScale'] = uiScale
    // Margen de la ventana del juego en Android (0 = pantalla completa).
    numbers['gameMargin'] = Math.min(64, Math.max(0, Math.round(mc.gameMargin ?? 0)))
    // Lado del margen horizontal (both, left o right).
    texts['gameMarginSide'] =
      mc.gameMarginSide === 'left' || mc.gameMarginSide === 'right' ? mc.gameMarginSide : 'both'
    // Caducidad de la caché: el backend la guarda como duración de Go
    // ("24h0m0s") y el panel la muestra en horas.
    numbers['ttlManifest'] = durationToHours(launcher.cacheTTLManifest, 24)
    numbers['ttlAssets'] = durationToHours(launcher.cacheTTLAssets, 48)
    numbers['ttlVersions'] = durationToHours(launcher.cacheTTLVersions, 24)
    numbers['ttlModloader'] = durationToHours(launcher.cacheTTLModloader, 24)
    numbers['ttlJava'] = durationToHours(launcher.cacheTTLJava, 48)
    // Modo y ruta de almacenamiento (viven en el bootstrap del backend).
    texts['dirMode'] = directory?.mode ?? 'normal'
    texts['customDir'] = directory?.customPath ?? ''
    currentDirMode.value = directory?.mode ?? 'normal'
    currentCustomDir.value = directory?.customPath ?? ''
    // Personalización y pista de fondo en paralelo (un viaje).
    const [personalization, tracks] = await Promise.all([getPersonalization(), listBackgroundTracks()])
    // Fondo personalizado (vocabulario de la UI; el backend usa dynamic).
    const background = personalization?.background
    if (background !== undefined && background !== null) {
      texts['bgType'] = backendTypeToUI(background.type ?? 'none')
      texts['bgImage'] = background.imagePath ?? ''
      texts['bgVideo'] = background.videoPath ?? ''
      lists['bgImages'] = [...(background.dynamicImages ?? [])]
      const interval = background.dynamicInterval ?? 60
      numbers['bgDuration'] = Math.min(300, Math.max(10, Math.round(interval)))
    }
    // Música de fondo (interruptor y volumen de personalización).
    const bgMusic = personalization?.backgroundMusic
    switches['bgMusicEnabled'] = bgMusic?.enabled ?? false
    numbers['bgVolume'] = Math.min(50, Math.max(0, Math.round((bgMusic?.volume ?? 0.5) * 100)))
    // Pista de fondo registrada (máximo una).
    texts['bgTrack'] = tracks[0]?.name ?? ''
    texts['proxyHost'] = mc.proxyHost
    texts['proxyPort'] = String(mc.proxyPort)
    texts['proxyUser'] = mc.proxyUser
    texts['proxyPass'] = mc.proxyPass
    const uiJavaMode = javaModeToUI(mc.javaMode)
    // Android no ofrece el Java oficial: una config antigua se muestra como
    // automático (que usa el Java del sistema con StepRuntime).
    texts['javaMode'] = isAndroid && uiJavaMode === 'mojang' ? 'auto' : uiJavaMode
    texts['javaCustomPath'] = mc.javaCustomPath
    texts['javaSystemPath'] = mc.javaSystemPath ?? ''
    texts['javaManagedPath'] = mc.javaManagedPath ?? ''
    texts['gpuDevice'] = mc.gpuDevice || 'auto'
    texts['gpuBackend'] = mc.gpuBackend || 'auto'
    texts['androidRenderer'] = mc.androidRenderer || 'auto'
    texts['lwjglStack'] = mc.lwjglStack || 'auto'
    texts['gpuPreset'] = mc.gpuPreset || 'balanced'
    texts['winWidth'] = String(mc.windowWidth)
    texts['winHeight'] = String(mc.windowHeight)
    texts['javaArgs'] = mc.javaArgs
    texts['gameArgs'] = mc.gameArgs
    texts['customAgentPath'] = mc.customAgentPath ?? ''
    texts['customAgentArgs'] = mc.customAgentArgs ?? ''
    proxyCache.enabled = mc.proxyEnabled
    proxyCache.host = mc.proxyHost
    proxyCache.port = mc.proxyPort
    proxyCache.user = mc.proxyUser
    proxyCache.pass = mc.proxyPass
    proxyLoaded = true
  }
  const [ram, java, gpus] = await Promise.all([
    totalRamGB(),
    detectJavaInstallations(),
    detectGPUs(),
    // Deja lista la lista reactiva de Javas descargados para el selector.
    loadJavaInstalls(),
  ])
  return {
    switches,
    numbers,
    texts,
    lists,
    totalRamGB: ram,
    javaOptions: java,
    gpuDevices: gpus,
    fromBackend,
  }
}

// Foto de la config para la carga (nulo sin backend).
async function getConfigSnapshot(): Promise<Config | null> {
  return getConfig()
}

// Proxy conocido (se guarda completo de una vez).
const proxyCache = { enabled: false, host: '', port: 0, user: '', pass: '' }
let proxyLoaded = false

// Guarda el proxy con un campo cambiado (lee el actual si aún no cargó).
async function saveProxyWith(mutator: (cache: typeof proxyCache) => void): Promise<void> {
  if (!proxyLoaded) {
    const mc = await getMinecraftConfig()
    if (mc === null) {
      return
    }
    proxyCache.enabled = mc.proxyEnabled
    proxyCache.host = mc.proxyHost
    proxyCache.port = mc.proxyPort
    proxyCache.user = mc.proxyUser
    proxyCache.pass = mc.proxyPass
    proxyLoaded = true
  }
  mutator(proxyCache)
  await setProxyAll(proxyCache.enabled, proxyCache.host, proxyCache.port, proxyCache.user, proxyCache.pass)
}

// Entero saneado (nulo si no es número válido).
function parseCount(raw: string): number | null {
  const parsed = Number.parseInt(raw, 10)
  return Number.isNaN(parsed) ? null : parsed
}

// Guarda una clave al toque (e invalida la caché para re-leerla).
export function saveBackendSetting(_kind: string, key: string, value: boolean | number | string): void {
  invalidateBackendCache()
  void persistSetting(key, value)
}

// Persiste una clave según su tipo.
async function persistSetting(key: string, value: boolean | number | string): Promise<void> {
  if (typeof value === 'boolean') {
    switch (key) {
      case 'trayOnClose':
        await setTrayOnClose(value)
        return
      case 'notifyInstall':
        await setNotifyInstall(value)
        return
      case 'notifyLaunch':
        await setNotifyLaunch(value)
        return
      case 'hideLauncher':
        await setHideLauncher(value)
        return
      case 'startWithSystem':
        await SetStartWithSystem(value)
        return
      case 'launcherFullscreen':
        // Pasa por el composable de ventana: el atajo F11 comparte estado.
        await setLauncherFullscreen(value)
        return
      case 'richPresence':
        await SetRichPresenceEnabled(value)
        return
      case 'verifyBeforeLaunch':
        await setVerifyBeforeLaunch(value)
        return
      case 'authVerify':
        await setAuthVerify(value)
        return
      case 'offlineMode':
        await updateMinecraftConfig({ offlineMode: value })
        return
      case 'compatMode':
        await updateMinecraftConfig({ compatMode: value })
        return
      case 'downloadJava':
        await setDownloadJavaRuntime(value)
        return
      case 'proxyEnabled':
        await saveProxyWith((cache) => {
          cache.enabled = value
        })
        return
      case 'skipVerify':
        await setSkipVerify(value)
        return
      case 'verifyIntegrity':
        await setVerifyIntegrity(value)
        return
      case 'gpuShaderCacheDisabled':
        await updateMinecraftConfig({ gpuShaderCacheDisabled: value })
        return
      case 'gpuThreading':
        await updateMinecraftConfig({ gpuThreading: value })
        return
      case 'gpuVsyncOff':
        await updateMinecraftConfig({ gpuVsyncOff: value })
        return
      case 'fullscreen':
        // Pantalla completa del JUEGO (la del launcher va en
        // 'launcherFullscreen'): aquí es lo que llega a minecraftConfig.
        await updateMinecraftConfig({ fullscreen: value })
        return
      case 'detailedLogs':
        await updateMinecraftConfig({ detailedLogs: value })
        return
      case 'customAgentEnabled':
        await updateMinecraftConfig({ customAgentEnabled: value })
        return
      case 'separateGameDir':
        await setSeparateGameDir(value)
        return
      case 'openOnCrash':
        await setGameLogsSettings({ openOnCrash: value })
        return
      case 'bgMusicEnabled':
        await writeBackgroundMusic({ enabled: value })
        return
      case 'accountCard':
        // Vive en la apariencia: apagada, la tarjeta deja de pintarse y la
        // cuenta pasa a ser un botón del menú (y al revés).
        setAccountCard(value)
        return
      default:
        return
    }
  }
  if (typeof value === 'number') {
    switch (key) {
      case 'parallel':
        await setConcurrentDownloads(Math.round(value))
        return
      case 'maxMbps':
        await setMaxMbps(Math.round(value))
        return
      case 'minMbps':
        await setMinMbps(Math.round(value))
        return
      case 'ram':
        await setMaxRAM(Math.round(value))
        return
      case 'maxRetries':
        await setMaxRetries(Math.round(value))
        return
      case 'stallTimeout':
        await setStallTimeoutSeconds(value)
        return
      case 'maxStallRetries':
        await setMaxStallRetries(Math.round(value))
        return
      case 'uiScale':
        await setUiScale(Math.round(value))
        return
      case 'gameMargin':
        await updateMinecraftConfig({ gameMargin: Math.max(0, Math.min(64, Math.round(value))) })
        return
      case 'ttlManifest':
        await saveCacheTTL('manifest', Math.round(value))
        return
      case 'ttlAssets':
        await saveCacheTTL('assets', Math.round(value))
        return
      case 'ttlVersions':
        await saveCacheTTL('versions', Math.round(value))
        return
      case 'ttlModloader':
        await saveCacheTTL('modloader', Math.round(value))
        return
      case 'ttlJava':
        await saveCacheTTL('java', Math.round(value))
        return
      case 'bgDuration':
        await writeBackground({ dynamicInterval: Math.min(300, Math.max(3, Math.round(value))) })
        return
      case 'bgVolume':
        await writeBackgroundMusic({ volume: Math.min(1, Math.max(0, value / 100)) })
        return
      default:
        return
    }
  }
  switch (key) {
    case 'downloadPreset':
      await applyDownloadPreset(value)
      return
    case 'dirMode':
      await saveDirectoryMode(value, currentCustomDir.value)
      return
    case 'customDir':
      currentCustomDir.value = value
      await saveDirectoryMode(currentDirMode.value, value)
      return
    case 'proxyHost':
      await saveProxyWith((cache) => {
        cache.host = value
      })
      return
    case 'proxyUser':
      await saveProxyWith((cache) => {
        cache.user = value
      })
      return
    case 'proxyPass':
      await saveProxyWith((cache) => {
        cache.pass = value
      })
      return
    case 'proxyPort': {
      const port = parseCount(value)
      if (port === null) {
        return
      }
      await saveProxyWith((cache) => {
        cache.port = port
      })
      return
    }
    case 'javaMode':
      await updateMinecraftConfig({ javaMode: javaModeToBackend(value) })
      return
    case 'javaCustomPath':
      await updateMinecraftConfig({ javaCustomPath: value })
      return
    case 'javaSystemPath':
      await updateMinecraftConfig({ javaSystemPath: value })
      return
    case 'javaManagedPath':
      await updateMinecraftConfig({ javaManagedPath: value })
      return
    case 'gpuDevice':
      await updateMinecraftConfig({ gpuDevice: value })
      return
    case 'gpuBackend':
      await updateMinecraftConfig({ gpuBackend: value })
      return
    case 'androidRenderer':
      await updateMinecraftConfig({ androidRenderer: value })
      return
    case 'lwjglStack':
      await updateMinecraftConfig({ lwjglStack: value })
      return
    case 'gpuPreset':
      await updateMinecraftConfig({ gpuPreset: value })
      return
    case 'gameMarginSide':
      // Solo se aceptan los tres valores canónicos; el backend sanea igual.
      await updateMinecraftConfig({
        gameMarginSide: value === 'left' || value === 'right' ? value : 'both',
      })
      return
    case 'winWidth': {
      const width = parseCount(value)
      if (width === null) {
        return
      }
      await updateMinecraftConfig({ windowWidth: width })
      return
    }
    case 'winHeight': {
      const height = parseCount(value)
      if (height === null) {
        return
      }
      await updateMinecraftConfig({ windowHeight: height })
      return
    }
    case 'javaArgs':
      await updateMinecraftConfig({ javaArgs: value })
      return
    case 'gameArgs':
      await updateMinecraftConfig({ gameArgs: value })
      return
    case 'customAgentPath':
      await updateMinecraftConfig({ customAgentPath: value })
      return
    case 'customAgentArgs':
      await updateMinecraftConfig({ customAgentArgs: value })
      return
    case 'bgType':
      await writeBackground({ type: uiTypeToBackend(value) })
      return
    case 'bgImage':
      // Elige imagen = cambia el tipo también: si la ruta se guardaba con
      // type "none", el fondo nunca se aplicaba aunque la ruta estuviera.
      await writeBackground(value === '' ? { imagePath: value } : { type: 'image', imagePath: value })
      return
    case 'bgVideo':
      await writeBackground(value === '' ? { videoPath: value } : { type: 'video', videoPath: value })
      return
    case 'bgTrack':
      // El nombre ya quedó registrado al elegir (pickBgTrack): solo se aplica.
      refreshBackgroundMusic()
      return
    case 'logsKeepDays': {
      const days = parseCount(value)
      if (days === null) {
        return
      }
      await setGameLogsSettings({ keepDays: Math.max(0, days) })
      return
    }
    case 'logsMaxSize': {
      const size = parseCount(value)
      if (size === null) {
        return
      }
      await setGameLogsSettings({ maxSizeMB: Math.max(0, size) })
      return
    }
    case 'logsMaxLines': {
      const lines = parseCount(value)
      if (lines === null) {
        return
      }
      await setGameLogsSettings({ maxLines: Math.max(100, lines) })
      return
    }
    default:
      return
  }
}

// Tipo del backend → vocabulario de la UI (dynamic = rotation).
function backendTypeToUI(type: string): string {
  if (type === 'image' || type === 'video') {
    return type
  }
  if (type === 'dynamic') {
    return 'rotation'
  }
  return 'none'
}

// Vocabulario de la UI → tipo del backend (lo desconocido = none).
function uiTypeToBackend(type: string): string {
  if (type === 'image' || type === 'video') {
    return type
  }
  if (type === 'rotation') {
    return 'dynamic'
  }
  return 'none'
}

// Las escrituras de fondo se encadenan en orden de llegada: cada una lee la
// personalización actual y la reescribe completa, así que dos guardas a la
// vez partirían de la misma foto y la segunda pisaría a la primera.
let backgroundTail: Promise<unknown> = Promise.resolve()

// Parche del fondo (solo las claves dadas; el resto se conserva).
interface BackgroundPatch {
  type?: string
  imagePath?: string
  videoPath?: string
  dynamicImages?: string[]
  dynamicInterval?: number
}

// Guarda un parche del fondo y lo aplica en vivo (falso sin backend).
function writeBackground(patch: BackgroundPatch): Promise<boolean> {
  const run = backgroundTail.then(async () => {
    const current = await getPersonalization()
    if (current === null) {
      return false
    }
    const background = {
      ...current.background,
      ...(patch.type !== undefined ? { type: patch.type } : {}),
      ...(patch.imagePath !== undefined ? { imagePath: patch.imagePath } : {}),
      ...(patch.videoPath !== undefined ? { videoPath: patch.videoPath } : {}),
      ...(patch.dynamicImages !== undefined ? { dynamicImages: [...patch.dynamicImages] } : {}),
      ...(patch.dynamicInterval !== undefined ? { dynamicInterval: patch.dynamicInterval } : {}),
    }
    const ok = await updatePersonalization({ ...current, background })
    if (ok) {
      refreshBackground()
    }
    return ok
  })
  backgroundTail = run.catch(() => undefined)
  return run
}

// Guarda la música de fondo (interruptor y volumen) y la aplica en vivo.
function writeBackgroundMusic(patch: { enabled?: boolean; volume?: number }): Promise<boolean> {
  const run = backgroundTail.then(async () => {
    const current = await getPersonalization()
    if (current === null) {
      return false
    }
    const backgroundMusic = { ...current.backgroundMusic, ...patch }
    const ok = await updatePersonalization({ ...current, backgroundMusic })
    if (ok) {
      refreshBackgroundMusic()
      // Al activar suena al instante (hay gesto); al apagar ya pausa la recarga.
      if (patch.enabled === true) {
        await startBackgroundMusic()
      }
    }
    return ok
  })
  backgroundTail = run.catch(() => undefined)
  return run
}

// Marca una clave como ya sincronizada (sin backend: no hace nada).
export function markBackendSynced(_kind: string, _key: string, _value: boolean | number | string): void {}

// Elige el .jar del JavaAgent con el explorador nativo (nulo al cancelar
// o sin backend). No toca la config: el modal lo escribe al confirmar.
export async function pickCustomAgentJar(): Promise<string | null> {
  return pickJavaAgentFile()
}

// Guarda la lista de fondos dinámicos de la rotación al toque.
export function saveBgImages(images: string[]): void {
  invalidateBackendCache()
  void writeBackground({ dynamicImages: [...images] })
}

// Elige un fondo con el diálogo nativo (cancelar vuelve en silencio;
// el fallo real vuelve como error para avisar en los ajustes).
export async function pickNativeBackground(kind: string): Promise<BackgroundPick> {
  const wanted = kind === 'video' ? 'video' : 'image'
  return pickBackgroundFile(wanted)
}

// Pista de fondo actual (vacío si no hay ninguna registrada).
export async function getBgTrackName(): Promise<string> {
  const tracks = await listBackgroundTracks()
  return tracks[0]?.name ?? ''
}

// Resultado de elegir pista: nombre registrado, error o cancelación.
export interface BgTrackPick {
  name: string | null
  error: string | null
  cancelled: boolean
}

// Elige la pista de fondo con el diálogo nativo y la registra (máximo una:
// la anterior se sustituye). Cancelar vuelve en silencio.
export async function pickBgTrack(): Promise<BgTrackPick> {
  const picked = await pickMusicTrackFile()
  if (picked.path === null) {
    return { name: null, error: picked.error, cancelled: picked.cancelled }
  }
  const previous = await listBackgroundTracks()
  for (const track of previous) {
    await removeBackgroundTrack(track.name)
  }
  const name = baseFileName(picked.path)
  const added = await addBackgroundTrack(name, picked.path)
  if (added.error !== null || added.name === null) {
    return { name: null, error: added.error ?? 'No se pudo añadir la música.', cancelled: false }
  }
  invalidateBackendCache()
  refreshBackgroundMusic()
  // Si está activada suena al instante, sin reiniciar el launcher.
  const personalization = await getPersonalization()
  if (personalization?.backgroundMusic.enabled === true) {
    await startBackgroundMusic()
  }
  return { name: added.name, error: null, cancelled: false }
}

// Quita la pista de música de fondo (registros y archivos).
export async function clearBgTrack(): Promise<void> {
  const tracks = await listBackgroundTracks()
  for (const track of tracks) {
    await removeBackgroundTrack(track.name)
  }
  invalidateBackendCache()
  refreshBackgroundMusic()
}

// Resultado de importar una tipografía: la fuente, si se canceló el diálogo o
// el motivo del fallo (así el botón avisa en vez de callarse).
export interface FontImportResult {
  slot: FontSlot | null
  cancelled: boolean
  error: string | null
}

// Importa una tipografía desde el disco: abre el diálogo nativo, copia el
// archivo a launcher/fonts y lo registra en la biblioteca con el nombre y el
// tipo elegidos.
export async function importCustomFont(kind: string, name: string): Promise<FontImportResult> {
  const picked = await pickFontFile()
  if (picked === '') {
    return { slot: null, cancelled: true, error: null }
  }
  const stored = await importFontFile(picked)
  if (stored === '') {
    return {
      slot: null,
      cancelled: false,
      error: 'No se pudo copiar la tipografía (revisa que sea .ttf, .otf, .woff o .woff2).',
    }
  }
  const clean = name.trim()
  const slot: FontSlot = {
    type: kind === 'primary' ? 'primary' : 'secundary',
    name: clean !== '' ? clean : baseFileName(stored).replace(/\.[^.]+$/, ''),
    // El backend devuelve la ruta relativa dentro del launcher.
    path: stored,
    sizePx: 0,
    shadow: null,
  }
  const saved = await updateFontSlot({ ...slot })
  await loadCustomFonts()
  return saved
    ? { slot, cancelled: false, error: null }
    : { slot: null, cancelled: false, error: 'La tipografía se copió pero no se pudo registrar.' }
}

// Guarda los cambios propios de una fuente (tamaño, sombra, tipo).
export async function saveCustomFont(slot: FontSlot): Promise<boolean> {
  return updateFontSlot({ ...slot })
}

// Elimina una tipografía importada (archivo + registro).
export async function deleteCustomFont(name: string): Promise<boolean> {
  const clean = name.trim()
  if (clean === '') {
    return false
  }
  const deleted = await deleteFontFile(baseFileName(clean))
  await loadCustomFonts()
  return deleted
}

// --- Google Fonts (requiere internet) ---

// Familias encontradas en Google Fonts (reactivo, la usa el diálogo).
export const googleFontResults = ref<GoogleFontFamily[]>([])

// Busca familias en Google Fonts por texto (texto vacío = nada).
export async function searchGoogleFontsInCatalog(query: string): Promise<GoogleFontFamily[]> {
  const found = await searchGoogleFonts(query)
  googleFontResults.value = found
  return found
}

// Descarga una familia de Google Fonts y la registra con el tipo elegido.
export async function importGoogleFontFamily(
  family: string,
  kind: string,
): Promise<FontSlot | null> {
  const stored = await importGoogleFont(family)
  if (stored === '') {
    return null
  }
  const slot: FontSlot = {
    type: kind === 'primary' ? 'primary' : 'secundary',
    name: family.trim(),
    // El backend devuelve la ruta relativa dentro del launcher.
    path: stored,
    sizePx: 0,
    shadow: null,
  }
  const saved = await updateFontSlot({ ...slot })
  await loadCustomFonts()
  return saved ? slot : null
}

// Categorías de caché que se vacían al "Actualizar ahora": son las que
// guardan datos que cambian con el tiempo (manifiesto, versiones,
// modloaders, Java y recursos).
const refreshableCategories = ['manifest', 'versions', 'modloader', 'java', 'assets']

// Libera toda la caché del launcher. Antes esto era un stub vacío: el
// botón no hacía nada.
export async function clearBackendCache(): Promise<number> {
  const removed = await clearAllCache()
  invalidateBackendCache()
  return removed
}

// "Actualizar ahora": vacía las categorías que caducan para que la
// siguiente petición las vuelva a descargar. Antes esto era un stub vacío.
export async function refreshBackendCache(): Promise<number> {
  let removed = 0
  for (const category of refreshableCategories) {
    removed += await deleteCacheCategory(category)
  }
  invalidateBackendCache()
  return removed
}
