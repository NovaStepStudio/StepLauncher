// Puente de instancias del juego con el backend Go.
// Lista, crea, clona, borra, lanza y mantiene instancias (versiones,
// verificación, respaldos, modloaders e iconos). Todo acceso a @wailsjs de
// instancias vive aquí: el resto de la app importa desde
// @/Common/NativeWails/Index. Sin backend devuelve vacíos o nulos.
// Identificadores en inglés; comentarios en español.
import * as InstanceBindings from '@wailsjs/internal/App/Services/instanceservice'
import * as GameBindings from '@wailsjs/internal/App/Services/gameservice'
import * as ModLoaderBindings from '@wailsjs/internal/App/Services/modloaderservice'
import type { InstanceLaunchResult as BindingLaunchResult } from '@wailsjs/internal/Game/Instance/models'
import type { ProvisionInfo as BindingProvision } from '@wailsjs/internal/Game/Instance/models'
import type { ScreenshotInfo as BindingShot } from '@wailsjs/internal/App/Services/models'
import type { ScreenshotItem } from '@/Screenshots/Types'
import { ReadLocalFile } from '@wailsjs/internal/App/Services/systemservice'
import { deleteInstalledContent, listInstalledContent, revealInstalledContent, setInstalledContentEnabled } from './Mods'
import type { InstalledContent } from './Mods'
import { restartForNewGame } from './Game'
import { tryNative } from './Calls'

// Mod instalado en una instancia (alias histórico para no romper el detalle).
export type InstalledInstanceMod = InstalledContent

// Instancia resumida para la lista (launcher filtra nulos y ordena).
export interface GameInstance {
  // Nombre de la carpeta (clave única).
  name: string
  // Título visible (vacío = el nombre).
  title: string
  // Versiones dentro de la instancia.
  versions: string[]
  // Marcada como favorita o fijada.
  favorite: boolean
  pinned: boolean
  // Grupo propio (vacío = sin grupo).
  group: string
  // Etiquetas propias.
  tags: string[]
  // Última sesión (texto del backend, vacío si nunca).
  lastPlayed: string
  // Segundos jugados acumulados.
  playTime: number
}

// Fila cruda del binding (nulos del backend incluidos).
interface RawInstance {
  name?: string | null
  title?: string | null
  versions?: string[] | null
  favorite?: boolean | null
  pinned?: boolean | null
  group?: string | null
  tags?: string[] | null
  lastPlayed?: string | null
  playTime?: number | null
}

// Texto saneado (nulo o ausente = vacío).
function cleanText(value: string | null | undefined): string {
  return typeof value === 'string' ? value : ''
}

// Lista saneada (solo textos no vacíos).
function cleanList(value: string[] | null | undefined): string[] {
  if (!Array.isArray(value)) {
    return []
  }
  return value.filter((entry): entry is string => typeof entry === 'string' && entry.trim() !== '')
}

// Fila del backend → instancia visible (sin nulos).
function toGameInstance(raw: RawInstance): GameInstance {
  return {
    name: cleanText(raw.name),
    title: cleanText(raw.title),
    versions: cleanList(raw.versions),
    favorite: raw.favorite === true,
    pinned: raw.pinned === true,
    group: cleanText(raw.group),
    tags: cleanList(raw.tags),
    lastPlayed: cleanText(raw.lastPlayed),
    playTime: typeof raw.playTime === 'number' && Number.isFinite(raw.playTime) ? raw.playTime : 0,
  }
}

// Config de lanzamiento tal como la guarda el backend (nulos = heredar).
export interface InstanceLaunchSettings {
  version: string
  javaExec: string
  minRam: number | null
  maxRam: number | null
  useOfficialJava: boolean | null
  fullscreen: boolean | null
  customResolution: boolean | null
  resWidth: number | null
  resHeight: number | null
  javaArgs: string[]
  gameArgs: string[]
  serverAddress: string
  serverPort: number | null
  detailedLogs: boolean | null
  backupSchedule: string
  backupInterval: number | null
}

// Detalle de una instancia (metadatos + config de lanzamiento resumida).
export interface InstanceDetail {
  // Metadatos editables.
  name: string
  title: string
  description: string
  icon: string
  banner: string
  group: string
  tags: string[]
  favorite: boolean
  pinned: boolean
  createdAt: string
  lastPlayed: string
  playTime: number
  versions: string[]
  // Config de lanzamiento (solo lectura resumida).
  configVersion: string
  configJavaExec: string
  // Config íntegra para el editor (nulos = heredar lo global).
  settings: InstanceLaunchSettings
}

// Fila cruda del detalle (nulos incluidos).
interface RawInstanceDetail {
  name?: string | null
  title?: string | null
  description?: string | null
  icon?: string | null
  banner?: string | null
  group?: string | null
  tags?: string[] | null
  favorite?: boolean | null
  pinned?: boolean | null
  createdAt?: string | null
  lastPlayed?: string | null
  playTime?: number | null
  versions?: string[] | null
}

// Detalle del backend → visible (sin nulos).
function toInstanceDetail(
  raw: RawInstanceDetail,
  config: Record<string, unknown>,
): InstanceDetail {
  const version = typeof config['version'] === 'string' ? (config['version'] as string) : ''
  const javaExec = typeof config['javaExec'] === 'string' ? (config['javaExec'] as string) : ''
  return {
    name: cleanText(raw.name),
    title: cleanText(raw.title),
    description: cleanText(raw.description),
    icon: cleanText(raw.icon),
    banner: cleanText(raw.banner),
    group: cleanText(raw.group),
    tags: cleanList(raw.tags),
    favorite: raw.favorite === true,
    pinned: raw.pinned === true,
    createdAt: cleanText(raw.createdAt),
    lastPlayed: cleanText(raw.lastPlayed),
    playTime: typeof raw.playTime === 'number' && Number.isFinite(raw.playTime) ? raw.playTime : 0,
    versions: cleanList(raw.versions),
    configVersion: version.trim(),
    configJavaExec: javaExec.trim(),
    settings: toInstanceSettings(config),
  }
}

// Número positivo o nulo (vacío o inválido = heredar).
function cleanPositive(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.floor(value) : null
}

// Triestado o nulo (solo booleanos valen).
function cleanTri(value: unknown): boolean | null {
  return typeof value === 'boolean' ? value : null
}

// Lista de textos o vacía.
function cleanArgs(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return []
  }
  return value.filter((entry): entry is string => typeof entry === 'string' && entry.trim() !== '')
}

// Config cruda del backend → editable (sin nulos raros).
function toInstanceSettings(config: Record<string, unknown>): InstanceLaunchSettings {
  const serverPort = config['serverPort']
  return {
    version: typeof config['version'] === 'string' ? (config['version'] as string) : '',
    javaExec: typeof config['javaExec'] === 'string' ? (config['javaExec'] as string) : '',
    minRam: cleanPositive(config['minRam']),
    maxRam: cleanPositive(config['maxRam']),
    useOfficialJava: cleanTri(config['useOfficialJava']),
    fullscreen: cleanTri(config['fullscreen']),
    customResolution: cleanTri(config['customResolution']),
    resWidth: cleanPositive(config['resWidth']),
    resHeight: cleanPositive(config['resHeight']),
    javaArgs: cleanArgs(config['javaArgs']),
    gameArgs: cleanArgs(config['gameArgs']),
    serverAddress: typeof config['serverAddress'] === 'string' ? (config['serverAddress'] as string) : '',
    serverPort: typeof serverPort === 'number' && Number.isFinite(serverPort) && serverPort > 0 ? Math.floor(serverPort) : null,
    detailedLogs: cleanTri(config['detailedLogs']),
    backupSchedule: typeof config['backupSchedule'] === 'string' ? (config['backupSchedule'] as string) : '',
    backupInterval: cleanPositive(config['backupInterval']),
  }
}

// Borrador del alta (lo que pide el menú para crear).
export interface InstanceDraft {
  // Nombre de la carpeta (clave única).
  name: string
  // Versión inicial (se descarga sola si falta).
  version: string
  // Título visible (vacío = el nombre).
  title: string
  // Descripción (vacía = sin describir).
  description: string
  // Grupo propio (vacío = sin grupo).
  group: string
}

// Borrador de config de lanzamiento (lo que edita la pestaña Configurar).
// Vacíos y nulos heredan lo global (el backend solo pisa lo informado).
export interface InstanceConfigDraft {
  // Versión a jugar (vacía = sin fijar).
  version: string
  // Java propio (vacío = el global).
  javaExec: string
  // RAM en MB (nulo = la global).
  minRam: number | null
  maxRam: number | null
  // Interruptores triestado (nulo = heredar).
  useOfficialJava: boolean | null
  fullscreen: boolean | null
  customResolution: boolean | null
  detailedLogs: boolean | null
  // Respaldo automático (vacío/null = sin cambios).
  backupSchedule: string
  backupInterval: number | null
  // Resolución propia (nula = la global).
  resWidth: number | null
  resHeight: number | null
  // Argumentos (nulo = los globales).
  javaArgs: string[] | null
  gameArgs: string[] | null
  // Servidor al que entrar (vacío = ninguno).
  serverAddress: string
  serverPort: number | null
}

// Guarda la config de lanzamiento (nulo = guardada; texto = motivo).
export function updateGameInstanceConfig(name: string, draft: InstanceConfigDraft): Promise<string | null> {
  return tryNative(async () => {
    try {
      await InstanceBindings.UpdateInstanceConfig(name, {
        version: draft.version,
        javaExec: draft.javaExec,
        minRam: draft.minRam,
        maxRam: draft.maxRam,
        useOfficialJava: draft.useOfficialJava,
        fullscreen: draft.fullscreen,
        customResolution: draft.customResolution,
        resWidth: draft.resWidth,
        resHeight: draft.resHeight,
        // El backend distingue "sin informar" (heredar) de una lista: aquí
        // null y ausente significan lo mismo, así que null se envía como
        // undefined (el tipo del binding no admite null en las listas).
        javaArgs: draft.javaArgs ?? undefined,
        gameArgs: draft.gameArgs ?? undefined,
        serverAddress: draft.serverAddress,
        serverPort: draft.serverPort,
        detailedLogs: draft.detailedLogs,
        backupSchedule: draft.backupSchedule,
        backupInterval: draft.backupInterval ?? undefined,
      })
      return null
    } catch (error) {
      if (error instanceof Error && error.message.trim() !== '') {
        return error.message
      }
      return 'No se pudo guardar la configuración.'
    }
  }, 'Sin comunicación con el launcher.')
}

// Capturas de una instancia (vacío sin backend).
export function listGameInstanceShots(name: string): Promise<ScreenshotItem[]> {
  const clean = name.trim()
  if (clean === '') {
    return Promise.resolve([])
  }
  return tryNative(async () => {
    const raw = await InstanceBindings.ListInstanceScreenshots(clean)
    if (raw === null) {
      return []
    }
    const out: ScreenshotItem[] = []
    for (const entry of raw) {
      if (entry === null || entry === undefined || typeof entry !== 'object') {
        continue
      }
      const shot = entry as BindingShot
      const path = typeof shot.path === 'string' ? shot.path : ''
      if (path === '') {
        continue
      }
      out.push({
        id: path,
        name: typeof shot.name === 'string' && shot.name !== '' ? shot.name : path.split('/').pop() ?? path,
        path,
        size: typeof shot.size === 'number' ? shot.size : 0,
        time: typeof shot.time === 'string' ? shot.time : '',
      })
    }
    return out
  }, [])
}

// Mods instalados en una instancia (vacío sin backend).
export function listGameInstanceMods(name: string): Promise<InstalledInstanceMod[]> {
  const clean = name.trim()
  if (clean === '') {
    return Promise.resolve([])
  }
  return listInstalledContent('instance', clean)
}

// Activa o apaga un mod (false sin backend).
export function setGameInstanceModEnabled(name: string, kind: string, mod: string, enabled: boolean): Promise<boolean> {
  return setInstalledContentEnabled('instance', name, kind, mod, enabled)
}

// Borra un mod instalado (false sin backend).
export function deleteGameInstanceMod(name: string, kind: string, mod: string): Promise<boolean> {
  return deleteInstalledContent('instance', name, kind, mod)
}

// Enseña un mod en el explorador (sin backend no hace nada).
export function revealGameInstanceMod(name: string, kind: string, mod: string): Promise<void> {
  void revealInstalledContent('instance', name, kind, mod)
  return Promise.resolve()
}

// Borrador de metadatos (lo que edita el detalle).
export interface InstanceMetadataDraft {
  title: string
  description: string
  icon: string
  banner: string
  group: string
  tags: string[]
  favorite: boolean
  pinned: boolean
}

// Problema de integridad de una versión.
export interface InstanceVerifyIssue {
  type: string
  file: string
  message: string
}

// Resultado de integridad por versión.
export interface InstanceVerifyResult {
  valid: boolean
  version: string
  issues: InstanceVerifyIssue[]
}

// Progreso de la verificación asíncrona.
export interface InstanceVerifyState {
  state: string
  phase: string
  version: string
  percent: number
  found: number
  issues: number
  error: string
}

// Creación en curso por modpack (tarjeta informativa).
export interface ProvisionCard {
  name: string
  title: string
  sessionId: string
}

// Modloader instalado en una instancia (nulo = vainilla).
export interface InstalledInstanceLoader {
  loader: string
  loaderVersion: string
  mcVersion: string
}

// Instancias creadas (vacío sin backend).
export async function listGameInstances(): Promise<GameInstance[]> {
  const raw = await tryNative(() => InstanceBindings.ListInstances(), null)
  if (raw === null) {
    return []
  }
  const out: GameInstance[] = []
  for (const entry of raw) {
    if (entry === null || entry === undefined || typeof entry !== 'object') {
      continue
    }
    const visible = toGameInstance(entry)
    if (visible.name !== '') {
      out.push(visible)
    }
  }
  return out.sort((left, right) => left.name.localeCompare(right.name, 'es'))
}

// Creaciones por modpack en curso (vacío sin backend).
export async function listProvisioningInstances(): Promise<ProvisionCard[]> {
  const raw = await tryNative(() => InstanceBindings.ListProvisioning(), null)
  if (raw === null) {
    return []
  }
  const out: ProvisionCard[] = []
  for (const entry of raw) {
    if (entry === null || entry === undefined || typeof entry !== 'object') {
      continue
    }
    const card = toProvisionCard(entry)
    if (card.name !== '') {
      out.push(card)
    }
  }
  return out
}

// Fila del backend → tarjeta de creación (sin nulos).
function toProvisionCard(raw: BindingProvision): ProvisionCard {
  return {
    name: typeof raw.name === 'string' ? raw.name : '',
    title: typeof raw.title === 'string' ? raw.title : '',
    sessionId: typeof raw.sessionId === 'string' ? raw.sessionId : '',
  }
}

// Detalle de una instancia (nulo sin backend o si no existe).
export function getGameInstance(name: string): Promise<InstanceDetail | null> {
  const clean = name.trim()
  if (clean === '') {
    return Promise.resolve(null)
  }
  return tryNative(async () => {
    const result = await InstanceBindings.GetInstance(clean)
    if (result === null || result.metadata === null || result.metadata === undefined) {
      return null
    }
    const meta = result.metadata as RawInstanceDetail
    const config = (result.config ?? {}) as Record<string, unknown>
    return toInstanceDetail(meta, config)
  }, null)
}

// Crea una instancia (nulo = creada; texto = motivo del error).
export function createGameInstance(draft: InstanceDraft): Promise<string | null> {
  return tryNative(async () => {
    try {
      await InstanceBindings.CreateInstance({
        name: draft.name,
        version: draft.version,
        title: draft.title,
        description: draft.description,
        group: draft.group,
      })
      return null
    } catch (error) {
      if (error instanceof Error && error.message.trim() !== '') {
        return error.message
      }
      return 'No se pudo crear la instancia.'
    }
  }, 'Sin comunicación con el launcher.')
}

// Borra una instancia (false sin backend).
export function deleteGameInstance(name: string): Promise<boolean> {
  return tryNative(
    async () => {
      await InstanceBindings.DeleteInstance(name)
      return true
    },
    false,
  )
}

// Clona una instancia (nulo = clonada; texto = motivo del error).
export function cloneGameInstance(name: string, newName: string, copyVersions: boolean): Promise<string | null> {
  return tryNative(async () => {
    try {
      await InstanceBindings.CloneInstance(name, newName, copyVersions)
      return null
    } catch (error) {
      if (error instanceof Error && error.message.trim() !== '') {
        return error.message
      }
      return 'No se pudo clonar la instancia.'
    }
  }, 'Sin comunicación con el launcher.')
}

// Guarda los metadatos (nulo = guardado; texto = motivo del error).
export function updateGameInstanceMetadata(name: string, draft: InstanceMetadataDraft): Promise<string | null> {
  return tryNative(async () => {
    try {
      await InstanceBindings.UpdateInstanceMetadata(name, {
        title: draft.title,
        description: draft.description,
        icon: draft.icon,
        banner: draft.banner,
        group: draft.group,
        tags: draft.tags,
        favorite: draft.favorite,
        pinned: draft.pinned,
      })
      return null
    } catch (error) {
      if (error instanceof Error && error.message.trim() !== '') {
        return error.message
      }
      return 'No se pudieron guardar los datos.'
    }
  }, 'Sin comunicación con el launcher.')
}

// Abre la carpeta de una instancia en el explorador (false sin backend).
export function openGameInstanceFolder(name: string): Promise<boolean> {
  return tryNative(
    async () => {
      await InstanceBindings.OpenInstanceFolder(name)
      return true
    },
    false,
  )
}

// Versiones dentro de una instancia (vacío sin backend).
export function listGameInstanceVersions(name: string): Promise<string[]> {
  const clean = name.trim()
  if (clean === '') {
    return Promise.resolve([])
  }
  return tryNative(async () => {
    const raw = await InstanceBindings.ListInstanceVersions(clean)
    return cleanList(raw ?? null)
  }, [])
}

// Pedido de descarga de versión (misma cola compartida que el panel de
// descargas: el progreso llega por los mismos eventos download_*).
export interface InstanceVersionDownload {
  // Id compartido para seguir sus eventos (vacío si no arrancó).
  downloadId: string
  // Versión pedida.
  version: string
  // Motivo del error (nulo = pedida OK).
  error: string | null
}

// Añade una versión a una instancia (la descarga en la cola compartida).
export function addGameInstanceVersion(name: string, version: string): Promise<InstanceVersionDownload> {
  return tryNative(async () => {
    try {
      const result = await InstanceBindings.AddInstanceVersion(name, {
        version,
        client: null,
        libraries: null,
        natives: null,
        assets: null,
        java: null,
        maxRetries: null,
        concurrency: null,
        skipVerify: null,
      })
      return {
        downloadId: result !== null && result.downloadId !== null && result.downloadId !== undefined ? result.downloadId : '',
        version,
        error: null,
      }
    } catch (error) {
      return {
        downloadId: '',
        version,
        error: error instanceof Error && error.message.trim() !== '' ? error.message : 'No se pudo añadir la versión.',
      }
    }
  }, { downloadId: '', version, error: 'Sin comunicación con el launcher.' })
}

// Quita una versión de una instancia (false sin backend).
export function removeGameInstanceVersion(name: string, version: string): Promise<boolean> {
  return tryNative(
    async () => {
      await InstanceBindings.RemoveInstanceVersion(name, version)
      return true
    },
    false,
  )
}

// Estado de una descarga de versión (vacío sin backend).
export function gameInstanceDownloadStatus(dlID: string): Promise<{ id: string; version: string; state: string }> {
  const clean = dlID.trim()
  if (clean === '') {
    return Promise.resolve({ id: '', version: '', state: '' })
  }
  return tryNative(async () => {
    const status = await InstanceBindings.GetInstanceDownloadStatus(clean)
    return {
      id: cleanText(status?.id),
      version: cleanText(status?.version),
      state: cleanText(status?.state),
    }
  }, { id: '', version: '', state: '' })
}

// Pedido de instalación de modloader (el progreso llega por los mismos
// eventos modloader_* del panel de descargas, con su sessionId).
export interface InstanceLoaderInstall {
  // SessionId para seguir sus eventos (vacío si no arrancó).
  sessionId: string
  // Motivo del error (nulo = arrancó OK).
  error: string | null
}

// Verifica la integridad ya mismo (lista de resultados por versión).
export function verifyGameInstance(name: string): Promise<InstanceVerifyResult[]> {
  const clean = name.trim()
  if (clean === '') {
    return Promise.resolve([])
  }
  return tryNative(async () => {
    const raw = await InstanceBindings.VerifyInstance(clean)
    if (raw === null) {
      return []
    }
    return raw
      .filter((entry) => entry !== null && entry !== undefined)
      .map((entry) => ({
        valid: entry.valid === true,
        version: cleanText(entry.version),
        issues: Array.isArray(entry.issues)
          ? entry.issues
              .filter((issue) => issue !== null && issue !== undefined)
              .map((issue) => ({
                type: cleanText(issue?.type),
                file: cleanText(issue?.file),
                message: cleanText(issue?.message),
              }))
          : [],
      }))
  }, [])
}

// Arranca la verificación asíncrona (texto = motivo si no arrancó).
export function startGameInstanceVerify(name: string): Promise<string | null> {
  return tryNative(async () => {
    try {
      await InstanceBindings.StartInstanceVerify(name)
      return null
    } catch (error) {
      if (error instanceof Error && error.message.trim() !== '') {
        return error.message
      }
      return 'No se pudo verificar la instancia.'
    }
  }, 'Sin comunicación con el launcher.')
}

// Cancela la verificación en curso (sin backend no hace nada).
export function cancelGameInstanceVerify(name: string): Promise<void> {
  const clean = name.trim()
  if (clean === '') {
    return Promise.resolve()
  }
  return tryNative(
    async () => {
      await InstanceBindings.CancelInstanceVerify(clean)
    },
    undefined,
  )
}

// Progreso de la verificación (idle sin backend).
export function gameInstanceVerifyStatus(name: string): Promise<InstanceVerifyState> {
  const clean = name.trim()
  const idle: InstanceVerifyState = { state: 'idle', phase: '', version: '', percent: 0, found: 0, issues: 0, error: '' }
  if (clean === '') {
    return Promise.resolve(idle)
  }
  return tryNative(async () => {
    const status = await InstanceBindings.InstanceVerifyStatus(clean)
    return {
      state: cleanText(status?.state) !== '' ? cleanText(status?.state) : 'idle',
      phase: cleanText(status?.phase),
      version: cleanText(status?.version),
      percent: typeof status?.percent === 'number' ? status.percent : 0,
      found: typeof status?.found === 'number' ? status.found : 0,
      issues: typeof status?.issues === 'number' ? status.issues : 0,
      error: cleanText(status?.error),
    }
  }, idle)
}

// Crea un respaldo (ruta del zip o motivo del error).
export function backupGameInstance(name: string): Promise<{ path: string | null; error: string | null }> {
  return tryNative(async () => {
    try {
      const path = await InstanceBindings.CreateInstanceBackup(name)
      return { path, error: null }
    } catch (error) {
      return {
        path: null,
        error: error instanceof Error && error.message.trim() !== '' ? error.message : 'No se pudo crear el respaldo.',
      }
    }
  }, { path: null, error: 'Sin comunicación con el launcher.' })
}

// Resultado del lanzamiento: respuesta del motor o motivo del fallo.
export interface InstanceLaunchResult {
  resp: BindingLaunchResult | null
  error: string | null
}

// Juega una instancia (el motor rellena cuenta, config y rutas). Nunca
// lanza excepción: el fallo vuelve como motivo para enseñarlo en vez de
// dejar el botón colgado.
export function launchGameInstance(name: string): Promise<InstanceLaunchResult> {
  return (async () => {
    // Android: si este proceso ya creó la JVM, la instancia se relanza tras
    // reiniciar la app (HotSpot no admite dos JVM por proceso).
    const restart = await restartForNewGame('instance', name)
    if (restart !== 'none') {
      return {
        resp: null,
        error:
          restart === 'restarting'
            ? 'Reiniciando StepLauncher para iniciar una nueva partida…'
            : 'Necesitas reiniciar StepLauncher para jugar otra vez.',
      }
    }
    return tryNative(
      async () => {
        try {
          const resp = await GameBindings.LaunchInstance(name, '', '', '', '', '')
          return { resp, error: null }
        } catch (failure) {
          const message =
            failure instanceof Error && failure.message !== ''
              ? failure.message
              : 'Error desconocido al iniciar.'
          return { resp: null, error: message }
        }
      },
      { resp: null, error: null },
    )
  })()
}

// Modloader instalado en una instancia (nulo = vainilla o sin backend).
export function installedGameInstanceLoader(name: string): Promise<InstalledInstanceLoader | null> {
  const clean = name.trim()
  if (clean === '') {
    return Promise.resolve(null)
  }
  return tryNative(async () => {
    const found = await ModLoaderBindings.GetInstalledInstanceModLoader(clean)
    if (found === null || found === undefined) {
      return null
    }
    return {
      loader: cleanText(found.loaderType),
      loaderVersion: cleanText(found.loaderVersion),
      mcVersion: cleanText(found.minecraftVersion),
    }
  }, null)
}

// Instala un modloader en una instancia (misma cola que el panel).
export function installGameInstanceLoader(
  name: string,
  loader: string,
  loaderVersion: string,
  mcVersion: string,
): Promise<InstanceLoaderInstall> {
  return tryNative(async () => {
    try {
      const result = await ModLoaderBindings.InstallInstanceModLoader(name, loader, loaderVersion, mcVersion)
      return {
        sessionId: result !== null && result.sessionId !== null && result.sessionId !== undefined ? result.sessionId : '',
        error: null,
      }
    } catch (error) {
      return {
        sessionId: '',
        error: error instanceof Error && error.message.trim() !== '' ? error.message : 'No se pudo instalar el modloader.',
      }
    }
  }, { sessionId: '', error: 'Sin comunicación con el launcher.' })
}

// Elige una imagen para icono o fondo con el explorador (vacío si cancela).
export function pickGameInstanceAssetFile(): Promise<string> {
  return tryNative(async () => {
    const picked = await InstanceBindings.PickInstanceAssetFile()
    return (picked ?? '').trim()
  }, '')
}

// Importa la imagen elegida como icono o fondo (ruta relativa o motivo).
export function importGameInstanceAsset(
  name: string,
  kind: 'icon' | 'banner',
  src: string,
): Promise<{ rel: string | null; error: string | null }> {
  return tryNative(async () => {
    try {
      const rel = await InstanceBindings.ImportInstanceAsset(name, kind, src)
      return { rel: (rel ?? '').trim() !== '' ? rel : null, error: null }
    } catch (error) {
      return {
        rel: null,
        error: error instanceof Error && error.message.trim() !== '' ? error.message : 'No se pudo importar la imagen.',
      }
    }
  }, { rel: null, error: 'Sin comunicación con el launcher.' })
}

// Caché de sesión de iconos y fondos (ruta relativa → data URL).
const instanceAssetCache = new Map<string, string>()

// Imagen del icono o fondo como data URL para <img> (nulo si falla).
export function loadGameInstanceAsset(relPath: string): Promise<string | null> {
  const clean = relPath.trim()
  if (clean === '') {
    return Promise.resolve(null)
  }
  const cached = instanceAssetCache.get(clean)
  if (cached !== undefined) {
    return Promise.resolve(cached)
  }
  return tryNative(async () => {
    const payload = await ReadLocalFile(clean)
    if (payload === null || payload === '') {
      return null
    }
    if (payload.startsWith('data:')) {
      instanceAssetCache.set(clean, payload)
      return payload
    }
    const ext = clean.split('.').pop()?.toLowerCase() ?? 'png'
    const mime =
      ext === 'png'
        ? 'image/png'
        : ext === 'webp'
          ? 'image/webp'
          : ext === 'gif'
            ? 'image/gif'
            : ext === 'bmp'
              ? 'image/bmp'
              : 'image/jpeg'
    const url = `data:${mime};base64,${payload}`
    instanceAssetCache.set(clean, url)
    return url
  }, null)
}
