// Puente de la música de fondo con el backend Go (una sola pista en bucle,
// la reproduce el frontend). La biblioteca musical ya no existe.
// Todo acceso a @wailsjs de música vive aquí: el resto de la app importa
// desde @/Common/NativeWails/Index. Sin backend cada llamada cae a su
// respaldo para que los Ajustes sigan abriendo en el navegador.
// Identificadores en inglés; comentarios en español.
import * as AppearanceBindings from '@wailsjs/internal/App/Services/appearanceservice'
import { ReadLocalFile } from '@wailsjs/internal/App/Services/systemservice'
import type { MusicSlot } from '@wailsjs/internal/Media/Assets/models'
import { tryNative } from './Calls'
import { onNativeFilePickerError } from './Dialogs'

// Tipos del backend que el dominio reexporta sin importar @wailsjs fuera.
export type { MusicSlot as BackgroundTrack } from '@wailsjs/internal/Media/Assets/models'

// Resultado de un diálogo nativo: dato, motivo de fallo o cancelación.
// Cancelar NO es un error (vuelve en silencio, sin avisos).
export interface MusicPick {
  path: string | null
  error: string | null
  cancelled: boolean
}

// Dice si un fallo del diálogo es una cancelación del usuario.
function isPickCancelled(message: string): boolean {
  return /cancel/i.test(message)
}

// Pistas de fondo registradas (vacío sin backend).
export function listBackgroundTracks(): Promise<MusicSlot[]> {
  return tryNative(async () => (await AppearanceBindings.ListMusic()) ?? [], [])
}

// Elige un audio con el diálogo nativo (ruta absoluta del sistema).
export function pickMusicTrackFile(): Promise<MusicPick> {
  let pickerError = ''
  const stop = onNativeFilePickerError((message) => {
    pickerError = message
  })
  return tryNative(
    async () => {
      try {
        const picked = await AppearanceBindings.PickMusicFile()
        const clean = (picked ?? '').trim()
        if (pickerError !== '') {
          return { path: null, error: pickerError, cancelled: false }
        }
        return { path: clean !== '' ? clean : null, error: null, cancelled: clean === '' }
      } catch (failure) {
        const message = failure instanceof Error && failure.message !== '' ? failure.message : 'No se pudo elegir la música.'
        if (pickerError !== '') {
          return { path: null, error: pickerError, cancelled: false }
        }
        if (isPickCancelled(message)) {
          return { path: null, error: null, cancelled: true }
        }
        return { path: null, error: message, cancelled: false }
      }
    },
    { path: null, error: null, cancelled: true },
  ).finally(stop)
}

// Registra un audio como pista de fondo (devuelve su nombre o el motivo).
export function addBackgroundTrack(name: string, src: string): Promise<{ name: string | null; error: string | null }> {
  return tryNative(
    async (): Promise<{ name: string | null; error: string | null }> => {
      try {
        const rel = await AppearanceBindings.AddMusic(name, src)
        void rel
        return { name, error: null }
      } catch (failure) {
        const message = failure instanceof Error && failure.message !== '' ? failure.message : 'No se pudo añadir la música.'
        return { name: null, error: message }
      }
    },
    { name: null, error: null },
  )
}

// Quita una pista de fondo (false sin backend).
export function removeBackgroundTrack(name: string): Promise<boolean> {
  const clean = name.trim()
  if (clean === '') {
    return Promise.resolve(false)
  }
  return tryNative(
    async () => {
      await AppearanceBindings.RemoveMusic(clean)
      return true
    },
    false,
  )
}

// Mime de un audio por su extensión.
function audioMime(rel: string): string {
  const ext = rel.split('.').pop()?.toLowerCase() ?? ''
  if (ext === 'wav') {
    return 'audio/wav'
  }
  if (ext === 'ogg') {
    return 'audio/ogg'
  }
  if (ext === 'm4a') {
    return 'audio/mp4'
  }
  return 'audio/mpeg'
}

// Lee una pista de fondo (ruta relativa del backend) como data URL para
// <audio>. Nulo = sin backend o ilegible.
export function readBackgroundTrack(rel: string): Promise<string | null> {
  const clean = rel.trim()
  if (clean === '') {
    return Promise.resolve(null)
  }
  return tryNative(async () => {
    const payload = await ReadLocalFile(clean)
    if (payload === null || payload === '') {
      return null
    }
    if (payload.startsWith('data:')) {
      return payload
    }
    return `data:${audioMime(clean)};base64,${payload}`
  }, null)
}
