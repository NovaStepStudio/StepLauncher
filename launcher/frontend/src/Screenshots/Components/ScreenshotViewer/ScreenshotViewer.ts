// Lógica del visor de capturas (imagen grande con zoom y acciones).
// Navega sobre la lista filtrada que recibe (anterior/siguiente + teclado),
// amplía de 50 % a 200 % en pasos de 5 (base 100 % ajustada a pantalla,
// con paneo por desplazamiento al ampliar) y coloca la visible como fondo
// del launcher.
// La imagen se lee con la caché de sesión (Shots.ts): la actual bajo demanda
// y las vecinas precargadas por el panel. Los textos van en la plantilla.
import { computed, ref } from 'vue'
import type { CSSProperties } from 'vue'
import { notify } from '@/Common/Components/Ui/Index'
import { applyCustomBackground } from '@/Common/Composables/Background'
import { readScreenshotAsDataUrl, setScreenshotAsBackground } from '@/Common/NativeWails/Index'
import { displayShotDate, formatShotSize, loadShotImage } from '../../Shots'
import type { ScreenshotItem } from '../../Types'

// Zoom mínimo y máximo en porcentaje, y paso de cada toque.
export const SHOT_ZOOM_MIN = 50
export const SHOT_ZOOM_MAX = 200
export const SHOT_ZOOM_STEP = 5
// Zoom base: 100 % significa ajustada a pantalla.

// Props del visor.
export interface ScreenshotViewerProps {
  // Lista filtrada sobre la que se navega.
  items: ScreenshotItem[]
  // Índice visible en esa lista.
  index: number
}

// Crea el estado del visor.
export function useScreenshotViewer(props: ScreenshotViewerProps) {
  // Captura visible (nulo si el índice ya no existe).
  const current = computed<ScreenshotItem | null>(() => props.items[props.index] ?? null)
  // Imagen resuelta de la visible (nulo = aún cargando o ilegible).
  const fullUrl = ref<string | null>(null)
  // Carga de la visible en curso.
  const fullLoading = ref<boolean>(false)
  // La visible no se pudo leer (con reintento).
  const fullError = ref<boolean>(false)
  // Zoom en porcentaje (100 = ajustada a pantalla).
  const zoom = ref<number>(100)
  // Tamaño natural de la visible (informativo al pintar).
  const naturalWidth = ref<number>(0)
  const naturalHeight = ref<number>(0)
  // Aplicando la visible como fondo.
  const applying = ref<boolean>(false)
  // Sello de la carga en curso (navegar rápido cancela la anterior).
  let loadToken = 0

  // Etiqueta del zoom (siempre en porcentaje, base 100 %).
  const zoomLabel = computed<string>(() => `${zoom.value} %`)

  // Estilo de la imagen (caja proporcional al escenario con contain: al
  // 100 % llena el escenario ajustada; el resto escala ambas dimensiones,
  // para que reducir siempre contraiga y ampliar siempre agrande sin saltos
  // en capturas altas o anchas).
  const imageStyle = computed<CSSProperties>(() => {
    if (zoom.value === 100) {
      return {}
    }
    return {
      width: `${zoom.value}%`,
      height: `${zoom.value}%`,
      maxWidth: 'none',
      maxHeight: 'none',
    }
  })

  // Hay anterior y siguiente (para habilitar sus botones).
  const hasPrev = computed<boolean>(() => props.index > 0)
  const hasNext = computed<boolean>(() => props.index < props.items.length - 1)

  // Carga la imagen de la visible (las vecinas ya las precargó el panel).
  async function loadCurrent(): Promise<void> {
    const item = current.value
    fullUrl.value = null
    fullError.value = false
    naturalWidth.value = 0
    naturalHeight.value = 0
    if (item === null) {
      fullLoading.value = false
      return
    }
    const mine = (loadToken += 1)
    fullLoading.value = true
    try {
      const url = await loadShotImage(item.path)
      if (mine !== loadToken) {
        return
      }
      if (url === null) {
        fullError.value = true
        return
      }
      fullUrl.value = url
    } finally {
      if (mine === loadToken) {
        fullLoading.value = false
      }
    }
  }

  // Reintenta leer la visible.
  function retryLoad(): void {
    void loadCurrent()
  }

  // Guarda el tamaño natural al pintar (informativo).
  function onImageLoad(event: Event): void {
    const target = event.currentTarget as HTMLImageElement | null
    if (target === null) {
      return
    }
    naturalWidth.value = target.naturalWidth
    naturalHeight.value = target.naturalHeight
  }

  // Acota un zoom al rango válido.
  function clampZoom(value: number): number {
    return Math.min(SHOT_ZOOM_MAX, Math.max(SHOT_ZOOM_MIN, Math.round(value)))
  }

  // Amplía un paso.
  function zoomIn(): void {
    zoom.value = clampZoom(zoom.value + SHOT_ZOOM_STEP)
  }

  // Reduce un paso.
  function zoomOut(): void {
    zoom.value = clampZoom(zoom.value - SHOT_ZOOM_STEP)
  }

  // Vuelve al 100 % (ajustada a pantalla).
  function zoomFit(): void {
    zoom.value = 100
  }

  // Rueda con Ctrl también amplía (sin Ctrl el escenario se desplaza).
  function onStageWheel(event: WheelEvent): void {
    if (!event.ctrlKey) {
      return
    }
    event.preventDefault()
    if (event.deltaY > 0) {
      zoomOut()
    } else if (event.deltaY < 0) {
      zoomIn()
    }
  }

  // Coloca la visible como fondo del launcher (persiste en el backend y se
  // aplica en vivo).
  async function applyAsBackground(): Promise<void> {
    const item = current.value
    if (item === null || applying.value) {
      return
    }
    applying.value = true
    try {
      const rel = await setScreenshotAsBackground(item.path)
      if (rel === null || rel === '') {
        notify({ type: 'danger', title: 'No se pudo aplicar', message: 'El fondo no se guardó (sin comunicación con el launcher).' })
        return
      }
      const url = await readScreenshotAsDataUrl(rel)
      if (url !== null) {
        applyCustomBackground(url)
      }
      notify({ type: 'success', title: 'Fondo actualizado', message: item.name })
    } finally {
      applying.value = false
    }
  }

  return {
    current,
    fullUrl,
    fullLoading,
    fullError,
    retryLoad,
    onImageLoad,
    zoom,
    zoomLabel,
    imageStyle,
    hasPrev,
    hasNext,
    zoomIn,
    zoomOut,
    zoomFit,
    onStageWheel,
    applying,
    applyAsBackground,
    loadCurrent,
    displayShotDate,
    formatShotSize,
  }
}
