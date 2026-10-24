// Puente del juego con el backend Go (lanzamiento global e historial).
// El motor rellena solo la cuenta, la config base y las rutas: al
// frontend le basta la versión. Sin backend devuelve nulo.
// Identificadores en inglés; comentarios en español.
import * as GameBindings from '@wailsjs/internal/App/Services/gameservice'
import type { GameResp } from '@wailsjs/internal/App/Engine/models'
import type { CrashEntry } from '@wailsjs/internal/Game/History/models'
import { tryNative } from './Calls'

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
export function launchVersion(version: string): Promise<LaunchResult> {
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
