// Fuentes y formato del dominio Screenshots (sin vista, sin red directa).
// Normaliza lo que sirve el backend, formatea tamaño y fecha para la UI y
// cachea las imágenes ya leídas (data URLs) para no pedir dos veces la misma:
// la rejilla y el visor comparten esta caché en memoria durante la sesión.
// Identificadores en inglés; comentarios en español.
import { listScreenshots, readScreenshotAsDataUrl } from '@/Common/NativeWails/Index'
import type { BackendScreenshotInfo } from '@/Common/NativeWails/Index'
import type { ScreenshotItem } from './Types'

// Normaliza una captura cruda del backend a lo que pinta el panel.
export function toScreenshotItem(raw: BackendScreenshotInfo): ScreenshotItem {
  const path = (raw.path ?? '').replace(/\\/g, '/')
  return {
    id: path !== '' ? path : (raw.name ?? ''),
    name: raw.name ?? '',
    path,
    size: typeof raw.size === 'number' ? raw.size : 0,
    time: raw.time ?? '',
  }
}

// Lista las capturas ya normalizadas (vacío sin backend).
export async function fetchScreenshots(): Promise<ScreenshotItem[]> {
  const raw = await listScreenshots()
  return raw.map(toScreenshotItem).filter((item) => item.path !== '')
}

// Tamaño visible en KB o MB con coma española.
export function formatShotSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) {
    return '—'
  }
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`
  }
  return `${(bytes / 1024 / 1024).toFixed(1).replace('.', ',')} MB`
}

// Fecha visible ("2026-01-02 15:04:05" → "02/01/2026 · 15:04").
export function displayShotDate(time: string): string {
  const clean = time.trim()
  const match = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/.exec(clean)
  if (match === null) {
    return clean !== '' ? clean : 'Sin fecha'
  }
  return `${match[3]}/${match[2]}/${match[1]} · ${match[4]}:${match[5]}`
}

// Imágenes ya resueltas en la sesión (la rejilla y el visor comparten caché).
const imageCache = new Map<string, string>()
// Vuelos en curso por ruta (no se pide dos veces lo mismo a la vez).
const imageInflight = new Map<string, Promise<string | null>>()

// Lee la imagen de una captura como data URL (con caché de sesión).
// Nulo = sin backend o ilegible.
export function loadShotImage(path: string): Promise<string | null> {
  const clean = path.trim()
  if (clean === '') {
    return Promise.resolve(null)
  }
  const cached = imageCache.get(clean)
  if (cached !== undefined) {
    return Promise.resolve(cached)
  }
  const inflight = imageInflight.get(clean)
  if (inflight !== undefined) {
    return inflight
  }
  const flight = readScreenshotAsDataUrl(clean).then((url) => {
    imageInflight.delete(clean)
    if (url !== null) {
      imageCache.set(clean, url)
    }
    return url
  })
  imageInflight.set(clean, flight)
  return flight
}
