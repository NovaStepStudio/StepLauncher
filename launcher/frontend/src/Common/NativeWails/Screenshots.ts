// Puente de capturas del juego con el backend Go.
// Lista las capturas (game/screenshots), lee su imagen como data URL para
// <img> y coloca una como fondo del launcher. Sin backend devuelve vacíos o
// nulos sin romper la UI. Todo acceso a @wailsjs de capturas vive aquí: el
// resto de la app importa desde @/Common/NativeWails/Index.
// Identificadores en inglés; comentarios en español.
import * as AppearanceBindings from '@wailsjs/internal/App/Services/appearanceservice'
import { ReadLocalFile } from '@wailsjs/internal/App/Services/systemservice'
import type { ScreenshotInfo } from '@wailsjs/internal/App/Services/models'
import { tryNative } from './Calls'

// Captura tal como la sirve el backend (ver internal/App/App.go:
// nombre, ruta relativa al launcher, tamaño en bytes y fecha opcional).
export type { ScreenshotInfo as BackendScreenshotInfo } from '@wailsjs/internal/App/Services/models'

// Lista las capturas del juego (vacío sin backend).
export function listScreenshots(): Promise<ScreenshotInfo[]> {
  return tryNative(async () => (await AppearanceBindings.ListScreenshots()) ?? [], [])
}

// Lee la imagen de una captura (ruta relativa del backend) como data URL
// para <img>. Nulo = sin backend o ilegible.
export function readScreenshotAsDataUrl(relPath: string): Promise<string | null> {
  const clean = relPath.trim()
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
    const ext = clean.split('.').pop()?.toLowerCase() ?? 'png'
    const mime =
      ext === 'png'
        ? 'image/png'
        : ext === 'webp'
          ? 'image/webp'
          : ext === 'gif'
            ? 'image/gif'
            : 'image/jpeg'
    return `data:${mime};base64,${payload}`
  }, null)
}

// Coloca una captura como fondo del launcher (devuelve la ruta del fondo ya
// importado a cache/backgrounds). Nulo = sin backend o fallo.
export function setScreenshotAsBackground(relPath: string): Promise<string | null> {
  const clean = relPath.trim()
  if (clean === '') {
    return Promise.resolve(null)
  }
  return tryNative(() => AppearanceBindings.SetScreenshotAsBackground(clean), null)
}
