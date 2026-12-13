// Puente del juego con el backend Go (lanzamiento global e historial).
// El motor rellena solo la cuenta, la config base y las rutas: al
// frontend le basta la versión. Sin backend devuelve nulo.
// Identificadores en inglés; comentarios en español.
import * as GameBindings from '@wailsjs/internal/App/Services/gameservice'
import type { GameResp, PendingGameLaunch } from '@wailsjs/internal/App/Engine/models'
import type { CrashEntry } from '@wailsjs/internal/Game/History/models'
import { tryNative } from './Calls'
import { getMinecraftConfig, updateMinecraftConfig } from './Config'
import { endGameSession, startGameSession } from '@/Common/Composables/GameSession'
import { Events } from '@wailsio/runtime'

// Puente JS -> Java añadido en WailsJSBridge para el SurfaceView del juego.
declare global {
  interface Window {
    wails?: {
      showGameSurface?: () => void
      showGameSurfaceWithMargin?: (marginDp: number, side?: string) => void
      hideGameSurface?: () => void
      // Pinta de negro el Surface cuando la JVM ya arrancó (solo Android).
      setGameSurfaceRunning?: () => void
      // Reinicia la app en un proceso nuevo (Android: una JVM por proceso).
      restartApp?: () => void
    }
  }
}

let surfaceEventsReady = false

// Tiempo máximo de espera a que Android confirme que el Surface del juego ya
// está registrado en el puente nativo (la JVM no debe arrancar antes).
const SURFACE_WAIT_MS = 8000

function hideGameSurface(): void {
  window.wails?.hideGameSurface?.()
}

// A partir de 26.3 Minecraft abre la ventana con SDL3 en vez de GLFW. El
// puente Java se init antes de mostrar la Surface, así que el marcador se
// escribe antes de ese paso (la JVM aún no existe).
function usesSdl3(version: string): boolean {
  return /^2[6-9]\./.test(version.trim())
}

// Espera a que MainActivity entregue el Surface a libpojavexec. El evento se
// emite solo cuando ANativeWindow quedó registrada; si llega un error o se
// agota el tiempo, el lanzamiento se aborta en vez de arrancar una JVM sin
// superficie (que moría en GLFW/EGL).
function waitForGameSurface(timeoutMs: number): Promise<boolean> {
  return new Promise((resolve) => {
    let settled = false
    let timer: ReturnType<typeof setTimeout> | null = null
    let offReady: (() => void) | null = null
    let offError: (() => void) | null = null
    const finish = (ok: boolean): void => {
      if (settled) return
      settled = true
      if (timer !== null) clearTimeout(timer)
      offReady?.()
      offError?.()
      resolve(ok)
    }
    // Se registra antes de mostrar la superficie: el evento puede llegar en el
    // mismo frame en el que surfaceCreated se dispara.
    offReady = Events.On('game:surface-ready', () => finish(true))
    offError = Events.On('game:surface-error', () => finish(false))
    timer = setTimeout(() => finish(false), timeoutMs)
  })
}

function ensureSurfaceEvents(): void {
  if (surfaceEventsReady || typeof window === 'undefined') return
  surfaceEventsReady = true
  for (const name of ['game_exited', 'game_crashed', 'game_stopped']) {
    Events.On(name, () => {
      hideGameSurface()
      endGameSession()
    })
  }
}

// Resultado de comprobar si hace falta reiniciar antes de lanzar.
// - none: el proceso puede crear la JVM (primera partida o escritorio).
// - restarting: ya se anotó la partida y se pidió reiniciar la app.
// - unavailable: hace falta reiniciar pero el puente Java no está disponible.
export type RestartNeed = 'none' | 'restarting' | 'unavailable'

// Android/HotSpot solo admite una JVM por proceso. Si este proceso ya creó
// una, una segunda partida lo mataría con SIGSEGV: se anota la partida en el
// backend, se reinicia la app y el arranque la retoma con resumePendingGame.
export async function restartForNewGame(
  kind: 'version' | 'instance',
  value: string,
): Promise<RestartNeed> {
  const needs = await tryNative(() => GameBindings.RuntimeNeedsRestart(), false)
  if (!needs) return 'none'
  if (typeof window.wails?.restartApp !== 'function') return 'unavailable'
  const saved = await tryNative(async () => {
    await GameBindings.SavePendingGameLaunch(kind, value)
    return true
  }, false)
  if (!saved) return 'unavailable'
  window.wails.restartApp()
  return 'restarting'
}

// Lee y consume la partida anotada antes de reiniciar la app (null si no hay
// ninguna o si ya caducó). El lanzamiento lo hace GameRestart.resumePendingGame.
export function takePendingGameLaunch(): Promise<PendingGameLaunch | null> {
  return tryNative(() => GameBindings.TakePendingGameLaunch(), null)
}

// Tipos del backend que el dominio reexporta sin importar @wailsjs fuera.
export type { GameResp } from '@wailsjs/internal/App/Engine/models'
export type { CrashEntry } from '@wailsjs/internal/Game/History/models'

// Resultado del lanzamiento: respuesta del motor o motivo del fallo (con
// backend trae el error del motor; sin backend el motivo es nulo).
export interface LaunchResult {
  resp: GameResp | null
  error: string | null
}

// Ejecuta una versión instalada (el motor rellena cuenta, config y rutas;
// al frontend le basta la versión). Nunca lanza excepción: el fallo vuelve
// como motivo para que el Jugar lo enseñe en vez de quedarse colgado.
export async function launchVersion(version: string): Promise<LaunchResult> {
  // Android: si este proceso ya creó la JVM, la partida se relanza tras un
  // reinicio (el proceso actual no puede crear otra).
  const restart = await restartForNewGame('version', version)
  if (restart !== 'none') {
    return {
      resp: null,
      error:
        restart === 'restarting'
          ? 'Reiniciando StepLauncher para iniciar una nueva partida…'
          : 'Necesitas reiniciar StepLauncher para jugar otra vez.',
    }
  }
  ensureSurfaceEvents()
  // Lado del margen horizontal de esta sesión (para el modo reposo).
  let marginSide: 'both' | 'left' | 'right' = 'both'
  const wails = typeof window !== 'undefined' ? window.wails : undefined
  if (wails && (wails.showGameSurfaceWithMargin || wails.showGameSurface)) {
    // SDL3 solo en Android: avisa al puente Java antes de enseñar la Surface.
    await updateMinecraftConfig({ androidSdlMode: usesSdl3(version) })
    // El margen se aplica antes de mostrar la superficie: el ANativeWindow
    // nace ya con el tamaño definitivo y el juego no arranca con el viewport
    // anterior. Sin backend la lectura devuelve nulo y vale 0 (pantalla
    // completa).
    const config = await getMinecraftConfig()
    const marginDp = Math.max(0, Math.min(64, Math.round(config?.gameMargin ?? 0)))
    if (config?.gameMarginSide === 'left' || config?.gameMarginSide === 'right') {
      marginSide = config.gameMarginSide
    }
    // Escuchar antes de mostrar: surfaceCreated puede dispararse antes de que
    // termine el siguiente tick. Solo se lanza cuando Android confirma que la
    // ventana nativa está lista (antes era un setTimeout(150) a ciegas).
    const surfaceReady = waitForGameSurface(SURFACE_WAIT_MS)
    if (wails.showGameSurfaceWithMargin) {
      wails.showGameSurfaceWithMargin(marginDp, marginSide)
    } else {
      wails.showGameSurface?.()
    }
    const ready = await surfaceReady
    if (!ready) {
      hideGameSurface()
      return { resp: null, error: 'No se pudo preparar la superficie de dibujo del juego.' }
    }
  }
  return tryNative(
    async () => {
      try {
        const resp = await GameBindings.LaunchMinecraft({
          Version: version,
          // El id de la partida lo asigna el motor (así cada log en vivo
          // sabe de qué proceso es).
          GameID: '',
          Username: '',
          InstanceID: '',
          InstanceName: '',
          UUID: '',
          AccessToken: '',
          XUID: '',
          ClientID: '',
          LauncherName: 'StepLauncher',
          LauncherVersion: '',
          LogDir: '',
          Advanced: null,
          Profile: '',
        })
        // Si el proceso murió durante el arranque, el evento de salida ya
        // llegó; no se monta el modo reposo sobre una partida fantasma.
        const alive =
          resp !== null &&
          resp.status !== 'crashed' &&
          resp.status !== 'exited' &&
          resp.status !== 'stopped'
        if (alive) {
          // Con la JVM ya arrancada, el Surface pasa a negro: hasta este punto
          // se veía el launcher detrás durante la preparación.
          window.wails?.setGameSurfaceRunning?.()
          startGameSession({
            id: resp.id,
            version: resp.version !== '' ? resp.version : version,
            instanceName: resp.instanceName,
            startedAt: Date.now(),
            marginSide,
          })
        }
        return { resp, error: null }
      } catch (failure) {
        hideGameSurface()
        const message =
          failure instanceof Error && failure.message !== ''
            ? failure.message
            : 'Error desconocido al iniciar.'
        return { resp: null, error: message }
      }
    },
    { resp: null, error: null },
  )
}

// Historial de cierres inesperados, más recientes al final (vacío sin backend).
export function getCrashHistory(): Promise<CrashEntry[]> {
  return tryNative(async () => (await GameBindings.GetCrashHistory()) ?? [], [])
}

// Textos de un crash guardado (reporte JVM + salida del juego).
export interface CrashLogTexts {
  crashLog: string
  gameOutput: string
}

// Lee los registros de un crash del historial (nulo sin backend).
export function getCrashLog(id: string): Promise<CrashLogTexts | null> {
  return tryNative(async () => {
    const result = await GameBindings.GetCrashLog(id)
    return { crashLog: result.crashLog ?? '', gameOutput: result.gameOutput ?? '' }
  }, null)
}

// Borra un crash del historial (false sin backend).
export function deleteCrashEntry(id: string): Promise<boolean> {
  return tryNative(async () => (await GameBindings.DeleteCrashEntry(id)) ?? false, false)
}

// Limpia el historial de crashes (0 sin backend).
export function clearCrashHistory(): Promise<number> {
  return tryNative(() => GameBindings.ClearCrashHistory(), 0)
}

// Un registro de juego guardado en disco.
export interface GameLogFile {
  name: string
  path: string
  instance?: string
  version?: string
  size: number
  modified: number
}

// Registros de juego guardados (vacío sin backend).
export function listGameLogs(): Promise<GameLogFile[]> {
  return tryNative(async () => (await GameBindings.ListGameLogs()) ?? [], [])
}

// Lee un registro de juego guardado (vacío sin backend).
export function readGameLog(name: string, instance: string): Promise<string> {
  return tryNative(() => GameBindings.ReadGameLog(name, instance), '')
}

// Registros del launcher (uno por día; van aparte de los del juego).
export function listLauncherLogs(): Promise<GameLogFile[]> {
  return tryNative(async () => (await GameBindings.ListLauncherLogs()) ?? [], [])
}

// Lee un registro del launcher (vacío sin backend).
// Registros del motor StepRuntime (uno por ejecución, con datos del
// dispositivo, el Java elegido, tiempos por fase y el resultado del arranque).
export function listStepRuntimeLogs(): Promise<GameLogFile[]> {
  return tryNative(async () => (await GameBindings.ListStepRuntimeLogs()) ?? [], [])
}

export function readStepRuntimeLog(name: string): Promise<string> {
  return tryNative(async () => (await GameBindings.ReadStepRuntimeLog(name)) ?? '', '')
}

export function readLauncherLog(name: string): Promise<string> {
  return tryNative(() => GameBindings.ReadLauncherLog(name), '')
}

// Nombre del registro del launcher que se está escribiendo ahora mismo
// (vacío sin backend).
export function currentLauncherLog(): Promise<string> {
  return tryNative(() => GameBindings.CurrentLauncherLog(), '')
}

// Abre un registro con la aplicación por defecto del sistema.
// "kind" es "launcher" (el del launcher), "game" (el de una partida
// guardada) o "live" (el de una partida en marcha). Devuelve el motivo
// del fallo o null si se abrió bien.
export async function openLogFile(
  kind: string,
  name: string,
  instance: string,
): Promise<string | null> {
  try {
    await GameBindings.OpenLogFile(kind, name, instance)
    return null
  } catch (error) {
    if (error instanceof Error && error.message.trim() !== '') {
      return error.message
    }
    return 'No se pudo abrir el registro.'
  }
}

// Abre la carpeta que contiene el registro que se está viendo.
export async function openLogFolder(
  kind: string,
  name: string,
  instance: string,
): Promise<string | null> {
  try {
    await GameBindings.OpenLogFolder(kind, name, instance)
    return null
  } catch (error) {
    if (error instanceof Error && error.message.trim() !== '') {
      return error.message
    }
    return 'No se pudo abrir la carpeta del registro.'
  }
}

export interface LogCleanupResult {
  // Registros eliminados.
  deleted: number
  // Espacio liberado en bytes.
  bytes: number
  // Registros que se conservaron (los que estaban en uso).
  kept: number
}

// Borra todos los registros del launcher y de las partidas, menos los que
// están en uso (el del launcher en vivo y los de las partidas en marcha).
export function deleteAllLogs(): Promise<LogCleanupResult> {
  return tryNative(async () => {
    const result = await GameBindings.DeleteAllLogs()
    return {
      deleted: result?.deleted ?? 0,
      bytes: result?.bytes ?? 0,
      kept: result?.kept ?? 0,
    }
  }, { deleted: 0, bytes: 0, kept: 0 })
}

// Log en vivo de una partida en marcha (vacío sin backend).
export function getLiveGameLog(id: string): Promise<string[]> {
  return tryNative(async () => (await GameBindings.GetLiveGameLog(id)) ?? [], [])
}

// Trozo del registro que escribe el proceso del juego: lo que ha salido
// desde la posición "offset" (con offset 0, la salida del juego entera).
export interface LiveLogChunk {
  // Texto nuevo (vacío si no había nada nuevo).
  text: string
  // Posición del registro hasta la que llega este trozo.
  offset: number
  // Tamaño actual del registro en disco.
  total: number
  // El registro se ha reiniciado: hay que reemplazar lo que había.
  reset: boolean
}

// Lee el registro del proceso del juego desde la posición "offset".
export async function readLiveGameLogChunk(
  id: string,
  offset: number,
): Promise<LiveLogChunk> {
  return tryNative(async () => {
    const chunk = await GameBindings.ReadLiveGameLogChunk(id, offset)
    return {
      text: chunk?.text ?? '',
      offset: chunk?.offset ?? offset,
      total: chunk?.total ?? 0,
      reset: chunk?.reset === true,
    }
  }, { text: '', offset, total: 0, reset: false })
}

// Estado de una partida en marcha (nulo sin backend).
export function getRunningGame(id: string): Promise<GameResp | null> {
  return tryNative(() => GameBindings.GetGame(id), null)
}

// Partidas vivas del motor (vacío sin backend). El panel de registros las
// usa para enseñar el log en vivo de cada una.
export function listGames(): Promise<GameResp[]> {
  return tryNative(async () => (await GameBindings.ListGames()) ?? [], [])
}

// Detiene una partida en marcha (false sin backend).
export function stopGame(id: string): Promise<boolean> {
  return tryNative(
    async () => {
      await GameBindings.StopGame(id)
      return true
    },
    false,
  )
}
