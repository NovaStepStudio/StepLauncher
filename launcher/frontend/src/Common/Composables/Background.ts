// Fondo del launcher (lee Personalization del backend y lo aplica).
// Tipos del backend: none (fábrica), image, video y dynamic (rotación).
// Las rutas relativas (cache/backgrounds/…) se resuelven a data URL con
// ReadLocalFile y se publican en --sl-bg-image (imagen) o bgVideoUrl
// (video). Vacío = fondo de fábrica (bg.webp).
import { computed, ref } from 'vue'
import {
  getPersonalization,
  readBackgroundFile,
  readVideoAsDataUri,
} from '@/Common/NativeWails/Appearance'
import { notify } from '@/Common/Components/Ui/Index'

// Tipo activo (vocabulario local para la UI).
const bgType = ref<string>('none')
// Data URLs resueltas (vacías = fondo de fábrica).
const bgImageUrl = ref<string>('')
const bgVideoUrl = ref<string>('')
// Rotación dinámica: urls, índice y temporizador.
const rotationUrls = ref<string[]>([])
const rotationIndex = ref<number>(0)
let rotationTimer: number | undefined
// Carga en curso (visible con retardo para no parpadear en fondos rápidos).
const bgLoaderVisible = ref<boolean>(false)
let loadingCount = 0
let loaderTimer: number | undefined
// El video ya puede reproducirse (la lectura del binding tarda lo que tarda).
const bgVideoReady = ref<boolean>(true)

// Retardo antes de enseñar el loader (los fondos ligeros ni lo muestran).
const LOADER_DELAY_MS = 250
// Tope de la precarga de imagen (nunca bloquea el fondo más de 8 s).
const PRELOAD_TIMEOUT_MS = 8000

// Publica la imagen actual en la capa del menú (vacío = fondo de fábrica).
function applyBackgroundImage(url: string): void {
  if (typeof document === 'undefined') {
    return
  }
  const style = document.documentElement.style
  if (url === '') {
    // Sin quitar la propiedad el `none` taparía el bg.webp por defecto.
    style.removeProperty('--sl-bg-image')
  } else {
    style.setProperty('--sl-bg-image', `url("${url}")`)
  }
}

// Detiene la rotación.
function stopRotation(): void {
  if (rotationTimer !== undefined) {
    window.clearTimeout(rotationTimer)
    rotationTimer = undefined
  }
  rotationUrls.value = []
  rotationIndex.value = 0
}

// Funde el fondo a la vista tras cambiarlo (la clase re-dispara la
// animación; el apagado global la mata solo).
function pulseBackground(): void {
  if (typeof document === 'undefined') {
    return
  }
  const layer = document.querySelector('.main-menu')
  if (!(layer instanceof HTMLElement)) {
    return
  }
  layer.classList.remove('bg-swapping')
  void layer.offsetWidth
  layer.classList.add('bg-swapping')
}

// Avanza la rotación al siguiente fondo.
function tickRotation(): void {
  if (rotationUrls.value.length === 0) {
    return
  }
  rotationIndex.value = (rotationIndex.value + 1) % rotationUrls.value.length
  const next = rotationUrls.value[rotationIndex.value] ?? ''
  bgImageUrl.value = next
  applyBackgroundImage(next)
  pulseBackground()
}

// Arranca la rotación cada tantos segundos.
function startRotation(urls: string[], intervalSeconds: number): void {
  stopRotation()
  rotationUrls.value = [...urls]
  rotationIndex.value = 0
  const first = urls[0] ?? ''
  bgImageUrl.value = first
  applyBackgroundImage(first)
  const ms = Math.min(300, Math.max(3, Math.round(intervalSeconds))) * 1000
  const step = (): void => {
    tickRotation()
    rotationTimer = window.setTimeout(step, ms)
  }
  rotationTimer = window.setTimeout(step, ms)
}

// Empieza una carga (el loader sale si tarda más del retardo).
function beginLoad(): void {
  loadingCount += 1
  if (loaderTimer === undefined) {
    loaderTimer = window.setTimeout(() => {
      loaderTimer = undefined
      if (loadingCount > 0) {
        bgLoaderVisible.value = true
      }
    }, LOADER_DELAY_MS)
  }
}

// Termina una carga (sin cargas en curso el loader se esconde).
function endLoad(): void {
  loadingCount = Math.max(0, loadingCount - 1)
  if (loadingCount === 0) {
    if (loaderTimer !== undefined) {
      window.clearTimeout(loaderTimer)
      loaderTimer = undefined
    }
    bgLoaderVisible.value = false
  }
}

// Precarga una imagen para que no parpadee al aplicarla (los data URL
// pesados tardan en decodificarse). Siempre resuelve: el error o el tope
// solo dejan el fondo de fábrica un instante.
function preloadImage(url: string): Promise<void> {
  if (typeof Image === 'undefined' || url === '') {
    return Promise.resolve()
  }
  return new Promise<void>((resolve) => {
    const done = (): void => {
      window.clearTimeout(timer)
      resolve()
    }
    const timer = window.setTimeout(done, PRELOAD_TIMEOUT_MS)
    const img = new Image()
    img.onload = done
    img.onerror = done
    img.src = url
  })
}

// Carga el fondo guardado y lo aplica (fábrica si no hay nada).
export async function loadBackgroundFromBackend(): Promise<void> {
  beginLoad()
  try {
    await loadBackground()
  } finally {
    endLoad()
  }
}

// Lee la personalización y aplica el fondo (ver loadBackgroundFromBackend).
async function loadBackground(): Promise<void> {
  stopRotation()
  const saved = await getPersonalization()
  if (saved === null) {
    bgType.value = 'none'
    bgImageUrl.value = ''
    bgVideoUrl.value = ''
    applyBackgroundImage('')
    return
  }
  const background = saved.background
  // Compatibilidad: si la ruta de imagen/vídeo existe pero el tipo quedó en
  // "none" (config antigua o guardado a medias), se carga igualmente.
  const rawType = background?.type ?? 'none'
  const imagePath = background?.imagePath ?? ''
  const videoPath = background?.videoPath ?? ''
  const type =
    rawType === 'none' && imagePath.trim() !== ''
      ? 'image'
      : rawType === 'none' && videoPath.trim() !== ''
        ? 'video'
        : rawType
  if (type === 'video') {
    // mp4/webm: el archivo se lee aquí mismo vía el binding y llega como data
    // URI, que funciona igual en producción (esquema de la app) y en dev
    // (vite), sin servidores de archivos, CORS ni rangos HTTP que el esquema
    // custom del launcher no soporta. El GIF (<img> animado) usa la misma vía.
    const dataUri = await readVideoAsDataUri(videoPath)
    bgType.value = dataUri === null ? 'none' : 'video'
    bgImageUrl.value = ''
    bgVideoUrl.value = dataUri ?? ''
    bgVideoReady.value = true
    markBackgroundVideoReady()
    applyBackgroundImage('')
    pulseBackground()
    return
  }
  if (type === 'dynamic') {
    const rels = [...(background?.dynamicImages ?? [])].filter((rel) => rel.trim() !== '')
    const urls: string[] = []
    for (const rel of rels.slice(0, 10)) {
      const url = await readBackgroundFile(rel)
      if (url !== null) {
        urls.push(url)
      }
    }
    if (urls.length === 0) {
      bgType.value = 'none'
      bgImageUrl.value = ''
      bgVideoUrl.value = ''
      applyBackgroundImage('')
      return
    }
    bgType.value = 'rotation'
    bgVideoUrl.value = ''
    bgVideoReady.value = true
    await preloadImage(urls[0] ?? '')
    startRotation(urls, background?.dynamicInterval ?? 10)
    pulseBackground()
    return
  }
  if (type === 'image') {
    const url = await readBackgroundFile(background?.imagePath ?? '')
    bgType.value = url === null ? 'none' : 'image'
    bgImageUrl.value = url ?? ''
    bgVideoUrl.value = ''
    bgVideoReady.value = true
    await preloadImage(url ?? '')
    applyBackgroundImage(url ?? '')
    pulseBackground()
    return
  }
  bgType.value = 'none'
  bgImageUrl.value = ''
  bgVideoUrl.value = ''
  bgVideoReady.value = true
  applyBackgroundImage('')
}

// Recarga el fondo guardado (tras elegir o quitar uno).
export function refreshBackground(): void {
  void loadBackgroundFromBackend()
}

// Aplica una imagen ya resuelta (data URL) como fondo del menú en vivo
// (p. ej. tras elegir una captura como fondo). Vacío = fondo de fábrica.
export function applyCustomBackground(dataUrl: string): void {
  stopRotation()
  bgType.value = dataUrl === '' ? 'none' : 'image'
  bgImageUrl.value = dataUrl
  bgVideoUrl.value = ''
  applyBackgroundImage(dataUrl)
  pulseBackground()
}

// Hay video de fondo activo.
export const showBackgroundVideo = computed<boolean>(() => bgVideoUrl.value !== '')

// Hay que enseñar el loader (lectura pesada en curso o video aún sin reproducir).
export const showBgLoader = computed<boolean>(
  () => bgLoaderVisible.value || (bgVideoUrl.value !== '' && !bgVideoReady.value),
)

// Marca el video como listo para reproducir (lo llama el <video> al poder
// empezar; también al fallar, por si acaso, para no dejar el loader clavado).
export function markBackgroundVideoReady(): void {
  bgVideoReady.value = true
}

// URL efectiva del fondo animado.
export const bgVideoSrc = computed<string>(() => bgVideoUrl.value)

// El fondo animado elegido es un GIF: se pinta con <img>, que sí reproduce
// GIF en cualquier webview (animado o no, sin motor de media).
export const bgVideoIsGif = computed<boolean>(() => {
  const raw = bgVideoUrl.value.toLowerCase()
  const head = raw.slice(0, 16)
  if (head.startsWith('data:image/gif')) {
    return true
  }
  return raw.split('?')[0].endsWith('.gif')
})

// Falla del <video>: se avisa y se quita el loader (el menú queda con el
// fondo de fábrica).
export function onBackgroundVideoError(): void {
  notify({
    type: 'warning',
    title: 'Fondo animado no disponible',
    message: 'No se pudo reproducir el vídeo; usa un GIF animado, o una imagen.',
  })
  markBackgroundVideoReady()
}

// Terminó el vídeo de fondo: vuelve a empezar (encabezados sin duración
// escritos mal existen; el atributo loop no basta).
export function onBackgroundVideoEnded(): void {
  const el = backgroundVideoEl()
  if (el === null) {
    return
  }
  try {
    el.currentTime = 0
  } catch {
    // Sin metadatos todavía: se reintenta en el próximo ended.
    return
  }
  if (el.paused) {
    void el.play().catch(() => {})
  }
}

// El <video> del menú, si el fondo actual es un video.
function backgroundVideoEl(): HTMLVideoElement | null {
  if (typeof document === 'undefined') {
    return null
  }
  const el = document.querySelector('.main-menu-video')
  return el instanceof HTMLVideoElement ? el : null
}

// Expone el estado del fondo para el menú y el panel.
export function useBackground() {
  return {
    bgType,
    bgImageUrl,
    bgVideoUrl,
    bgVideoSrc,
    bgVideoIsGif,
    showBackgroundVideo,
    showBgLoader,
    markBackgroundVideoReady,
    onBackgroundVideoEnded,
    onBackgroundVideoError,
    refreshBackground,
    applyCustomBackground,
  }
}
