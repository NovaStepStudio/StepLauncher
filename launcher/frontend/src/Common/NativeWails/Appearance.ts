// Puente de apariencia con el backend Go (launcher_config.json).
// Expone lo guardado (apariencia, personalización, escala, fondo y ocultado
// al jugar) y lo persiste al toque. Todo acceso a @wailsjs de apariencia
// vive aquí: el resto de la app importa desde @/Common/NativeWails/Index.
// Identificadores en inglés; comentarios en español.
import * as AppearanceBindings from '@wailsjs/internal/App/Services/appearanceservice'
import { ReadLocalFile } from '@wailsjs/internal/App/Services/systemservice'
import type { AppearanceConfig as BackendAppearance } from '@wailsjs/internal/Config/models'
import type { Personalization as BackendPersonalization } from '@wailsjs/internal/Config/models'
import type { FontSlot as AssetFontSlot } from '@wailsjs/internal/Media/Assets/models'
import { tryNative } from './Calls'
import { onNativeFilePickerError } from './Dialogs'
import { isAndroid } from '@/Common/Composables/Platform'

// Reexportada para que la biblioteca de tipografías use el modelo del backend.
export type { AssetFontSlot }

// Tipos del backend con alias únicos (el barrel también exporta los
// locales de Types.ts): el resto de la app los importa desde el barrel.
export type {
  AppearanceConfig as SavedAppearanceConfig,
  Personalization as SavedPersonalization,
} from '@wailsjs/internal/Config/models'

// Apariencia guardada (nulo sin backend).
export function getAppearance(): Promise<BackendAppearance | null> {
  return tryNative(() => AppearanceBindings.GetAppearance(), null)
}

// Persiste la apariencia (false sin backend).
export function updateAppearance(appearance: BackendAppearance): Promise<boolean> {
  return tryNative(
    async () => {
      await AppearanceBindings.UpdateAppearance(appearance)
      return true
    },
    false,
  )
}

// Personalización guardada (nulo sin backend).
export function getPersonalization(): Promise<BackendPersonalization | null> {
  return tryNative(() => AppearanceBindings.GetPersonalization(), null)
}

// Persiste la personalización (false sin backend).
export function updatePersonalization(personalization: BackendPersonalization): Promise<boolean> {
  return tryNative(
    async () => {
      await AppearanceBindings.UpdatePersonalization(personalization)
      return true
    },
    false,
  )
}

// Escala de la interfaz guardada (60 en Android, 100 en escritorio sin backend).
export function getUiScale(): Promise<number> {
  return tryNative(() => AppearanceBindings.GetUIScale(), isAndroid ? 60 : 100)
}

// Persiste la escala de la interfaz (false sin backend).
export function setUiScale(percent: number): Promise<boolean> {
  return tryNative(
    async () => {
      await AppearanceBindings.SetUIScale(percent)
      return true
    },
    false,
  )
}

// Resultado de elegir un fondo: ruta, motivo de fallo o cancelación.
// Cancelar el diálogo NO es un error (vuelve en silencio, sin avisos).
export interface BackgroundPick {
  path: string | null
  error: string | null
  cancelled: boolean
}

// Dice si un fallo del diálogo es una cancelación del usuario.
function isPickCancelled(message: string): boolean {
  return /cancel/i.test(message)
}

// Elige un fondo con el diálogo nativo y lo importa a cache/backgrounds.
// Los fallos reales (peso, formato, resolución…) vuelven como error para
// que los ajustes avisen; sin backend todo es nulo sin romper la UI.
export function pickBackgroundFile(kind: 'image' | 'video'): Promise<BackgroundPick> {
  let pickerError = ''
  const stop = onNativeFilePickerError((message) => {
    pickerError = message
  })
  return tryNative(
    async () => {
      try {
        const rel = await AppearanceBindings.PickBackgroundFile(kind)
        const clean = (rel ?? '').trim()
        if (pickerError !== '') {
          return { path: null, error: pickerError, cancelled: false }
        }
        return { path: clean !== '' ? clean : null, error: null, cancelled: clean === '' }
      } catch (failure) {
        const message = failure instanceof Error && failure.message !== '' ? failure.message : 'No se pudo elegir el fondo.'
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

// Resuelve un fondo ya importado (ruta relativa del backend) a una URL servida
// por el launcher (sin base64, evita el consumo excesivo de RAM).
// Devuelve null si la ruta está vacía.
// Descarga una imagen remota de la galería como fondo local: la persiste
// en cache/backgrounds/, la registra en launcher_assets.json y la deja
// como personalization.background. Devuelve la ruta relativa (vacía=fallo).
export function downloadGalleryImageAsBackground(
  url: string,
  author: string,
  modName: string,
  title: string,
): Promise<string> {
  const clean = url.trim()
  if (clean === '') return Promise.resolve('')
  return tryNative(async () => {
    const rel = await AppearanceBindings.DownloadGalleryImageAsBackground(
      clean,
      author.trim(),
      modName.trim(),
      title.trim(),
    )
    return (rel ?? '').trim()
  }, '')
}

// Tipo MIME de un fondo según la extensión (video/mp4 por defecto).
function videoMime(path: string): string {
  const clean = path.split('?')[0].toLowerCase()
  if (clean.endsWith('.webm')) {
    return 'video/webm'
  }
  if (clean.endsWith('.gif')) {
    return 'image/gif'
  }
  if (clean.endsWith('.mov')) {
    return 'video/quicktime'
  }
  if (clean.endsWith('.ogv') || clean.endsWith('.ogg')) {
    return 'video/ogg'
  }
  return 'video/mp4'
}

// MIME de una imagen de fondo (para el data URI de Android).
function imageMime(path: string): string {
  const clean = path.split('?')[0].toLowerCase()
  if (clean.endsWith('.jpg') || clean.endsWith('.jpeg')) return 'image/jpeg'
  if (clean.endsWith('.webp')) return 'image/webp'
  if (clean.endsWith('.gif')) return 'image/gif'
  if (clean.endsWith('.bmp')) return 'image/bmp'
  return 'image/png'
}

// Lee un archivo del launcher (ruta relativa) y lo devuelve como data URI
// para los videos de fondo: sobre cualquier origen (vite en dev, wails en
// producción) funciona igual, sin depender de un servidor de archivos ni de
// CORS, y sin rangos HTTP que el esquema del launcher no soporta.
// Vacío = no se pudo leer; el llamador cae en el fondo de fábrica.
export async function readVideoAsDataUri(rel: string): Promise<string | null> {
  const clean = rel.replace(/\\\\/g, '/').trim()
  if (clean === '') {
    return null
  }
  const payload = await ReadLocalFile(clean)
  if (payload === null || payload === '') {
    return null
  }
  return `data:${videoMime(clean)};base64,${payload}`
}

export function readBackgroundFile(rel: string): Promise<string | null> {
  const clean = rel.trim().replace(/\\\\/g, '/')
  if (clean === '') {
    return Promise.resolve(null)
  }
  // En Android no existe el servidor /bgfile/ (el WebView sirve solo los
  // assets embebidos, con allowFileAccess=false): la imagen se entrega como
  // data URI, igual que ya se hace con vídeos, capturas y fuentes.
  if (isAndroid) {
    return tryNative(async () => {
      const payload = await ReadLocalFile(clean)
      if (payload === null || payload === '') {
        return null
      }
      if (payload.startsWith('data:')) {
        return payload
      }
      return `data:${imageMime(clean)};base64,${payload}`
    }, null)
  }
  const encoded = clean
    .split('/')
    .filter((segment) => segment !== '')
    .map((segment) => encodeURIComponent(segment))
    .join('/')
  return Promise.resolve(`/bgfile/${encoded}`)
}

// Ocultar el launcher al jugar (true sin backend).
export function getHideLauncher(): Promise<boolean> {
  return tryNative(() => AppearanceBindings.GetHideLauncher(), true)
}

// Persiste el ocultado al jugar (false sin backend).
export function setHideLauncher(value: boolean): Promise<boolean> {
  return tryNative(
    async () => {
      await AppearanceBindings.SetHideLauncher(value)
      return true
    },
    false,
  )
}

// --- Tipografías importadas (biblioteca propia del launcher) ---

// Tipografías registradas en launcher_assets.json (vacío sin backend).
export function listFontSlots(): Promise<AssetFontSlot[]> {
  return tryNative(async () => {
    const assets = await AppearanceBindings.GetLauncherAssets()
    return assets?.fonts ?? []
  }, [])
}

// Elige un archivo de tipografía con el diálogo nativo (vacío = cancelado).
export function pickFontFile(): Promise<string> {
  return tryNative(async () => {
    const path = await AppearanceBindings.PickFontFile()
    return (path ?? '').trim()
  }, '')
}

// Importa un archivo de tipografía ya elegido y devuelve su nombre en
// launcher/fonts (vacío = fallo).
export function importFontFile(src: string): Promise<string> {
  const clean = src.trim()
  if (clean === '') {
    return Promise.resolve('')
  }
  return tryNative(async () => {
    const stored = await AppearanceBindings.ImportFont(clean)
    return (stored ?? '').trim()
  }, '')
}

// Registra (o actualiza) una tipografía de la biblioteca.
export function updateFontSlot(slot: AssetFontSlot): Promise<boolean> {
  return tryNative(
    async () => {
      await AppearanceBindings.UpdateFontSlot(slot)
      return true
    },
    false,
  )
}

// Borra el archivo de una tipografía (y su registro, en el backend).
export function deleteFontFile(name: string): Promise<boolean> {
  const clean = name.trim()
  if (clean === '') {
    return Promise.resolve(false)
  }
  return tryNative(
    async () => {
      await AppearanceBindings.DeleteFontFile(clean)
      return true
    },
    false,
  )
}

// Mime de una tipografía por su extensión (para el @font-face).
function fontMime(rel: string): string {
  const ext = rel.split('.').pop()?.toLowerCase() ?? ''
  if (ext === 'woff2') {
    return 'font/woff2'
  }
  if (ext === 'woff') {
    return 'font/woff'
  }
  if (ext === 'otf') {
    return 'font/otf'
  }
  return 'font/ttf'
}

// Lee una tipografía ya importada como data URL (para el @font-face).
// Nulo = sin backend o ilegible.
export function readFontFile(rel: string): Promise<string | null> {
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
    return `data:${fontMime(clean)};base64,${payload}`
  }, null)
}

// --- Google Fonts (requiere internet) ---

// Familia del catálogo de Google Fonts tal como la devuelve el backend.
export interface GoogleFontFamily {
  family: string
  category?: string
  variants?: string[]
}

// Busca familias por texto ([] sin backend, sin internet o texto vacío).
export function searchGoogleFonts(query: string): Promise<GoogleFontFamily[]> {
  const clean = query.trim()
  if (clean === '') {
    return Promise.resolve([])
  }
  return tryNative(async () => {
    const found = await AppearanceBindings.SearchGoogleFonts(clean)
    return (found ?? []).filter(
      (entry): entry is GoogleFontFamily => entry !== null && entry !== undefined,
    )
  }, [])
}

// Descarga una familia de Google Fonts a launcher/fonts y devuelve el nombre
// del archivo (vacío = fallo; el texto del error va en el aviso del frontend).
export function importGoogleFont(family: string): Promise<string> {
  const clean = family.trim()
  if (clean === '') {
    return Promise.resolve('')
  }
  return tryNative(async () => {
    const stored = await AppearanceBindings.ImportGoogleFont(clean)
    return (stored ?? '').trim()
  }, '')
}
