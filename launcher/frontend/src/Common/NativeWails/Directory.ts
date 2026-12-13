// Puente de la ubicación de almacenamiento del launcher.
// Reúne la preferencia de directorio, el selector de carpeta (diálogo nativo
// en escritorio, SAF en Android) y la migración en caliente con sus eventos de
// progreso. Todo acceso nativo se queda en este módulo: el resto importa desde
// el barrel Common/NativeWails/Index.
import { Events } from '@wailsio/runtime'
import { isAndroid } from '@/Common/Composables/Platform'
import { callSystemBinding, PickDirectory } from './System'

// Información de la carpeta de trabajo que expone el backend.
export interface DirectorySettingsView {
  mode: string
  customPath: string
  configured: boolean
  workDir: string
  normalDir: string
  minecraftDir: string
  minecraftExists: boolean
  portableDir: string
  canPickFolder: boolean
  platform: string
}

// Progreso enviado por el motor mientras mueve archivos.
export interface MigrationProgressView {
  phase: string
  percent: number
  movedBytes: number
  totalBytes: number
  movedEntries: number
  totalEntries: number
}

// Resultado final de la mudanza.
export interface MigrationDoneView {
  ok: boolean
  message: string
  workDir: string
}

export const MIGRATION_PROGRESS_EVENT = 'directory:migration-progress'
export const MIGRATION_DONE_EVENT = 'directory:migration-done'
export const DIRECTORY_PICKED_EVENT = 'directory:picked'
export const DIRECTORY_PICK_ERROR_EVENT = 'directory:pick-error'

// Foto completa de la ubicación actual (modo, ruta personalizada y ruta real).
export async function getDirectorySettings(): Promise<DirectorySettingsView | null> {
  return callSystemBinding<DirectorySettingsView>('GetDirectorySettings')
}

// Inicia la mudanza. El binding devuelve enseguida: el avance llega por eventos.
// Devuelve null si se aceptó o el mensaje de error si se rechazó al instante.
export async function migrateDirectory(mode: string, customPath: string): Promise<string | null> {
  try {
    await callSystemBinding('MigrateDirectory', mode, customPath)
    return null
  } catch (error) {
    if (error instanceof Error && error.message.trim() !== '') {
      return error.message
    }
    return 'No se pudo iniciar el cambio de carpeta.'
  }
}

// Progreso de la mudanza. Devuelve cómo dejar de escuchar.
export function onMigrationProgress(callback: (event: MigrationProgressView) => void): () => void {
  return listen(MIGRATION_PROGRESS_EVENT, (raw) => {
    if (raw === null) return
    const percent = Number(raw['percent'] ?? 0)
    callback({
      phase: String(raw['phase'] ?? 'Moviendo archivos…'),
      percent: Number.isFinite(percent) ? Math.max(0, Math.min(100, percent)) : 0,
      movedBytes: Number(raw['movedBytes'] ?? 0),
      totalBytes: Number(raw['totalBytes'] ?? 0),
      movedEntries: Number(raw['movedEntries'] ?? 0),
      totalEntries: Number(raw['totalEntries'] ?? 0),
    })
  })
}

// Resultado final de la mudanza. Devuelve cómo dejar de escuchar.
export function onMigrationDone(callback: (event: MigrationDoneView) => void): () => void {
  return listen(MIGRATION_DONE_EVENT, (raw) => {
    if (raw === null) return
    callback({
      ok: raw['ok'] === true,
      message: String(raw['message'] ?? ''),
      workDir: String(raw['workDir'] ?? ''),
    })
  })
}

// Elige la carpeta de almacenamiento. En escritorio usa el explorador nativo
// de Wails; en Android usa el selector SAF del puente Java (window.wails).
export async function pickStorageDirectory(): Promise<string | null> {
  if (!isAndroid) {
    try {
      return await PickDirectory()
    } catch {
      return null
    }
  }
  return pickAndroidDirectory()
}

function pickAndroidDirectory(): Promise<string | null> {
  return new Promise((resolve) => {
    const native = (window as unknown as { wails?: { pickDirectory?: () => void } }).wails
    if (typeof native?.pickDirectory !== 'function') {
      resolve(null)
      return
    }
    let settled = false
    const stops: Array<() => void> = []
    const finish = (value: string | null): void => {
      if (settled) return
      settled = true
      for (const stop of stops) {
        try {
          stop()
        } catch {
          // Sin runtime no hay nada que soltar.
        }
      }
      resolve(value)
    }
    stops.push(
      listen(DIRECTORY_PICKED_EVENT, (raw) => {
        if (raw === null) return
        const path = String(raw['path'] ?? '').trim()
        finish(path === '' ? null : path)
      }),
    )
    stops.push(listen(DIRECTORY_PICK_ERROR_EVENT, () => finish(null)))
    try {
      native.pickDirectory()
    } catch {
      finish(null)
    }
  })
}

// Los eventos del backend llegan como JSON en event.data. Se tolera también
// que el runtime entregue el objeto ya parseado.
function listen(name: string, callback: (payload: Record<string, unknown> | null) => void): () => void {
  try {
    return Events.On(name, (event) => {
      const raw = (event as { data?: unknown })?.data
      if (raw === undefined || raw === null) {
        callback(null)
        return
      }
      if (typeof raw === 'string') {
        try {
          const parsed: unknown = JSON.parse(raw)
          callback(parsed !== null && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null)
        } catch {
          callback(null)
        }
        return
      }
      callback(raw as Record<string, unknown>)
    })
  } catch {
    return () => {}
  }
}
