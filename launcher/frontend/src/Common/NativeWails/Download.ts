// Puente de descargas con el backend Go (cola global, ver-).
// Todo acceso a @wailsjs/@wailsio del dominio vive aquí: el resto de la
// app importa desde @/Common/NativeWails/Index. Sin backend cada llamada
// cae a su respaldo para que el panel siga funcionando en el navegador.
// Identificadores en inglés; comentarios en español.
import { Events } from '@wailsio/runtime'
import * as DownloadBindings from '@wailsjs/internal/App/Services/downloadservice'
import * as ModLoaderBindings from '@wailsjs/internal/App/Services/modloaderservice'
import type {
  DownloadInfo,
  DownloadProgress,
  InstalledVersion,
  ModLoaderVersion,
} from '@wailsjs/internal/App/Engine/models'
import type { InspectResult } from '@wailsjs/internal/Game/Downloads/models'
import { tryNative } from './Calls'

// Tipos del backend que el dominio reexporta para mapear el progreso
// sin importar @wailsjs fuera de este puente.
export type {
  DownloadInfo,
  DownloadProgress,
  InstalledVersion,
  ModLoaderVersion,
} from '@wailsjs/internal/App/Engine/models'

// Plan real de descarga sin descargarla (para los metadatos previos).
export type { InspectResult } from '@wailsjs/internal/Game/Downloads/models'

// Eventos del descargador que emite el backend (ver
// internal/Game/Downloads/Events.go): traen {type, id, data} donde data
// llega como texto JSON.
const DOWNLOAD_EVENT_NAMES = [
  'download_progress',
  'download_state',
  'download_log',
  'download_error',
] as const

// Eventos del instalador de modloaders (ver
// internal/Game/Modloader/Events.go): traen sessionId en vez de id.
const MODLOADER_EVENT_NAMES = [
  'modloader_resolving',
  'modloader_downloading',
  'modloader_installing',
  'modloader_installed',
  'modloader_error',
] as const

// Eventos de la instalación de modpacks (ver internal/Game/Mods/Events.go):
// comparten la forma de modloader_* (sessionId) y añaden la instancia creada,
// la fase, el mensaje y el progreso de la descarga de archivos.
const MODPACK_EVENT_NAMES = [
  'modpack_resolving',
  'modpack_downloading',
  'modpack_installing',
  'modpack_installed',
  'modpack_error',
] as const

// Eventos del arranque del juego (ver internal/Game/Events.go): el motor
// avisa las fases de preparación (nativos, librerías…) con {version, phase,
// current, total, label, message, finished}. El Jugar los enseña en vivo
// para que se vea que descarga/verifica en vez de parecer colgado.
const GAME_EVENT_NAMES = [
  'game_starting',
  'game_prepare',
  'game_started',
  'game_exited',
  'game_crashed',
  'game_stopped',
  // Log en vivo del juego (una línea por evento): lo consume el panel de
  // registros. Viene plano (sin nivel "data"): {version, instance, level,
  // message}.
  'game_log',
  // Log en vivo del launcher (una línea por evento): lo consume el panel de
  // registros en su pestaña del launcher. Viene plano: {level, message}.
  'engine_log',
] as const

// Evento ya parseado del backend (descargas, modloaders o arranque).
export interface BackendDownloadEvent {
  // Tipo del evento (p. ej. download_progress, modloader_installed, game_prepare).
  type: string
  // Id de la descarga, sessionId del instalador o vacío (game_prepare).
  id: string
  // Carga del evento (progreso, estado, mensaje, fase…).
  data: Record<string, unknown>
}

// Averigua si hay backend respondiendo (launcher real).
export async function isBackendUp(): Promise<boolean> {
  try {
    await DownloadBindings.ListDownloads()
    return true
  } catch {
    return false
  }
}

// Arranca la descarga global completa de una versión (usa la config real:
// reintentos, Java, verificación). Devuelve nulo sin backend.
export function startFullDownload(version: string): Promise<DownloadInfo | null> {
  return tryNative(() => DownloadBindings.StartFullDownload(version), null)
}

// Estado actual de una descarga (nulo si ya no existe o sin backend).
export function getDownloadStatus(id: string): Promise<DownloadProgress | null> {
  return tryNative(() => DownloadBindings.GetDownloadStatus(id), null)
}

// Motivo de error de una descarga (vacío si no hay o sin backend).
export async function getDownloadError(id: string): Promise<string> {
  const info = await tryNative(() => DownloadBindings.GetDownload(id), null)
  return info?.error ?? ''
}

// Pausa, reanuda o cancela una descarga real (false sin backend).
export function pauseDownload(id: string): Promise<boolean> {
  return tryNative(
    async () => {
      await DownloadBindings.PauseDownload(id)
      return true
    },
    false,
  )
}

// Reanuda una descarga real en pausa (false sin backend).
export function resumeDownload(id: string): Promise<boolean> {
  return tryNative(
    async () => {
      await DownloadBindings.ResumeDownload(id)
      return true
    },
    false,
  )
}

// Cancela una descarga real (false sin backend).
export function cancelDownload(id: string): Promise<boolean> {
  return tryNative(
    async () => {
      await DownloadBindings.CancelDownload(id)
      return true
    },
    false,
  )
}

// Versiones ya instaladas con su tipo (vacío sin backend).
// Incluye los directorios de modloaders (p. ej. 26.3-forge-66.0.9): el
// backend lee el tipo del json de cada instalada, no del manifiesto.
export async function listDownloadedVersions(): Promise<InstalledVersion[]> {
  const installed = await tryNative<InstalledVersion[] | null>(
    () => DownloadBindings.ListDownloadedVersions(),
    null,
  )
  return (installed ?? [])
    .filter((entry) => entry !== null && typeof entry === 'object' && entry.id !== '')
    .map((entry) => ({ id: entry.id, type: entry.type ?? '' }))
}

// Manifiesto oficial de Mojang cacheado por el backend (vacío sin backend).
// Lo usa el filtro de versión de Minecraft del navegador de mods.
export async function fetchMinecraftVersionList(): Promise<{ id: string; type: string }[]> {
  const manifest = await tryNative(
    () => DownloadBindings.FetchVersionManifest(),
    null,
  )
  const versions = manifest?.versions ?? []
  return versions
    .filter((entry) => entry !== null && typeof entry === 'object' && entry.id !== '')
    .map((entry) => ({ id: entry.id, type: entry.type ?? 'release' }))
}

// Versiones oficiales de un modloader para un Minecraft (vacío sin backend).
export async function getModLoaderVersions(loader: string, mcVersion: string): Promise<string[]> {
  const versions = await tryNative<ModLoaderVersion[] | null>(
    () => ModLoaderBindings.GetModLoaderVersions(loader, mcVersion),
    null,
  )
  return (versions ?? []).map((entry) => entry.loaderVersion)
}

// Resuelve la versión recomendada de un modloader (vacío sin backend).
export function resolveModLoaderVersion(loader: string, mcVersion: string): Promise<string> {
  return tryNative(() => ModLoaderBindings.ResolveModLoaderVersion(loader, mcVersion, 'recommended'), '')
}

// Plan real de descarga de una versión sin descargarla (nulo sin backend
// o sin red: la UI usa las cifras estimadas como respaldo).
export function inspectVersion(version: string): Promise<InspectResult | null> {
  return tryNative(() => DownloadBindings.InspectVersion(version), null)
}

// Instala un modloader en el juego global (el backend ignora instancePath
// y usa el WorkDir): devuelve el sessionId para seguir sus eventos.
// Nulo sin backend o si el arranque falla.
export async function installModLoader(
  loader: string,
  loaderVersion: string,
  mcVersion: string,
): Promise<string | null> {
  const result = await tryNative(() => ModLoaderBindings.InstallModLoader(loader, loaderVersion, mcVersion, ''), null)
  return result?.sessionId ?? null
}

// Extrae {type, id, data} de un evento de Wails.
// El backend emite TODO con sobre ({type, id?, data}: ver Game/Events.go y
// Game/Downloads/Events.go), así que se abre el nivel interno: sin esto la
// versión, el motivo, los logs y el progreso llegan vacíos a la UI.
function parseBackendEvent(type: string, raw: unknown): BackendDownloadEvent | null {
  const outer = typeof raw === 'string' ? tryParseJson(raw) : toRecord(raw)
  if (outer === null) {
    return null
  }
  const inner = toRecord(outer['data'])
  const data = inner ?? outer
  const id = pickEventId(outer) !== '' ? pickEventId(outer) : pickEventId(data)
  return { type, id, data }
}

// Id del evento (id de descarga/juego o sessionId del instalador).
function pickEventId(record: Record<string, unknown>): string {
  const id = typeof record['id'] === 'string' ? (record['id'] as string) : ''
  if (id !== '') {
    return id
  }
  const sessionId = typeof record['sessionId'] === 'string' ? (record['sessionId'] as string) : ''
  return sessionId
}

// Texto JSON → objeto (nulo si no parsea).
function tryParseJson(raw: string): Record<string, unknown> | null {
  try {
    return toRecord(JSON.parse(raw) as unknown)
  } catch {
    return null
  }
}

// Desconocido → registro plano (nulo si no es objeto).
function toRecord(raw: unknown): Record<string, unknown> | null {
  if (typeof raw === 'object' && raw !== null && !Array.isArray(raw)) {
    return raw as Record<string, unknown>
  }
  return null
}

// Escucha los eventos de descargas, modloaders y arranque del backend y
// devuelve cómo dejar de escuchar. Sin runtime no hace nada.
export function onBackendEvent(callback: (event: BackendDownloadEvent) => void): () => void {
  try {
    const stoppers: (() => void)[] = []
    const listen = (name: string): void => {
      stoppers.push(
        Events.On(name, (event) => {
          const parsed = parseBackendEvent(name, (event as { data?: unknown })?.data)
          if (parsed !== null) {
            callback(parsed)
          }
        }),
      )
    }
    for (const name of DOWNLOAD_EVENT_NAMES) {
      listen(name)
    }
    for (const name of MODLOADER_EVENT_NAMES) {
      listen(name)
    }
    for (const name of MODPACK_EVENT_NAMES) {
      listen(name)
    }
    for (const name of GAME_EVENT_NAMES) {
      listen(name)
    }
    return () => {
      for (const stop of stoppers) {
        try {
          stop()
        } catch {
          // Sin runtime no hay nada que soltar.
        }
      }
    }
  } catch {
    return () => {}
  }
}
