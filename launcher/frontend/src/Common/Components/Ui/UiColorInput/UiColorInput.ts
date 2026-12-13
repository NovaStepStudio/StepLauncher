// Lógica del campo de color de la librería Ui.
// Fila compacta (etiqueta + muestra) que abre un popup con el selector completo:
// área saturación/brillo + tono + transparencia + HEX + paleta.
// El área y las tiras se pintan en canvas (nítido en cualquier escala); solo se
// repintan cuando cambia aquello de lo que dependen (nunca por cuadro).
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { popEscapeHandler, pushEscapeHandler } from '@/Common/Composables/Escape'

// Props del campo de color.
export interface UiColorInputProps {
  modelValue: string
  label?: string
  // Colores rápidos (se muestran hasta 10).
  palette?: string[]
  // Muestra el deslizador de transparencia.
  showAlpha?: boolean
  disabled?: boolean
}

// Paleta por defecto (10 acentos listos).
const DEFAULT_PALETTE: string[] = [
  '#e8eaf0',
  '#5aa9e6',
  '#62c370',
  '#a371f7',
  '#e8833c',
  '#e05656',
  '#e0a63e',
  '#4cc9c0',
  '#ec6fa8',
  '#9aa1ad',
]

// Tope de muestras de la paleta.
const MAX_SWATCHES = 10

// Resolución fija de los lienzos (el CSS los escala: nítidos sin observadores).
const SV_WIDTH = 256
const SV_HEIGHT = 160
const HUE_WIDTH = 360
const ALPHA_WIDTH = 256

// Recorta un número a 0–1.
function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value))
}

// Pasa un canal 0–255 a dos dígitos hexadecimales.
function channelToHex(channel: number): string {
  return Math.round(Math.min(255, Math.max(0, channel)))
    .toString(16)
    .padStart(2, '0')
}

// Convierte hexadecimal (#rrggbb o #rrggbbaa) a sus canales (o nada si no vale).
function hexToChannels(hex: string): { r: number; g: number; b: number; a: number } | null {
  const clean = hex.trim().replace(/^#/, '')
  if (!/^[0-9a-fA-F]{6}$/.test(clean) && !/^[0-9a-fA-F]{8}$/.test(clean)) {
    return null
  }
  const r = parseInt(clean.slice(0, 2), 16)
  const g = parseInt(clean.slice(2, 4), 16)
  const b = parseInt(clean.slice(4, 6), 16)
  const a = clean.length === 8 ? parseInt(clean.slice(6, 8), 16) / 255 : 1
  return { r, g, b, a }
}

// Convierte rgb 0–255 a hsv (h 0–360, s y v 0–1).
function rgbToHsv(r: number, g: number, b: number): { h: number; s: number; v: number } {
  const red = r / 255
  const green = g / 255
  const blue = b / 255
  const max = Math.max(red, green, blue)
  const min = Math.min(red, green, blue)
  const span = max - min
  let h = 0
  if (span > 0) {
    if (max === red) {
      h = ((green - blue) / span) % 6
    } else if (max === green) {
      h = (blue - red) / span + 2
    } else {
      h = (red - green) / span + 4
    }
    h *= 60
    if (h < 0) {
      h += 360
    }
  }
  const s = max === 0 ? 0 : span / max
  return { h, s, v: max }
}

// Convierte hsv a rgb 0–255.
function hsvToRgb(h: number, s: number, v: number): { r: number; g: number; b: number } {
  const hue = ((h % 360) + 360) % 360
  const chroma = v * s
  const part = chroma * (1 - Math.abs(((hue / 60) % 2) - 1))
  const lift = v - chroma
  let red = 0
  let green = 0
  let blue = 0
  if (hue < 60) {
    red = chroma
    green = part
  } else if (hue < 120) {
    red = part
    green = chroma
  } else if (hue < 180) {
    green = chroma
    blue = part
  } else if (hue < 240) {
    green = part
    blue = chroma
  } else if (hue < 300) {
    red = part
    blue = chroma
  } else {
    red = chroma
    blue = part
  }
  return {
    r: (red + lift) * 255,
    g: (green + lift) * 255,
    b: (blue + lift) * 255,
  }
}

// Crea el estado del campo de color (v-model con el hexadecimal).
export function useUiColorInput(
  props: UiColorInputProps,
  emit: {
    (event: 'update:modelValue', value: string): void
    (event: 'change', value: string): void
  },
) {
  // Componentes del color actual.
  const hue = ref<number>(0)
  const saturation = ref<number>(0)
  const brightness = ref<number>(1)
  const alpha = ref<number>(1)

  // Texto del campo HEX (puede ir a medias mientras se escribe).
  const hexText = ref<string>('')

  // Último valor emitido (para no reaccionar al eco del padre).
  let lastSent = ''
  // Color con el que se abrió el popup (al cerrar, si cambió se confirma).
  let openHex = ''

  // Popup abierto o cerrado + su posición fija en pantalla.
  const open = ref<boolean>(false)
  const popTop = ref<number>(0)
  const popLeft = ref<number>(0)

  // Fila, muestra, popup y área (se guardan por callback).
  let rowElement: HTMLElement | null = null
  let swatchElement: HTMLElement | null = null
  let popElement: HTMLElement | null = null
  let areaElement: HTMLElement | null = null
  let svCanvas: HTMLCanvasElement | null = null
  let hueCanvas: HTMLCanvasElement | null = null
  let alphaCanvas: HTMLCanvasElement | null = null

  // Repintado del área pendiente (el tono arrastra muchos eventos).
  let svQueued = false
  let svFrame = 0

  // Guarda la fila (ancla la posición del popup).
  function setRowRef(element: unknown): void {
    rowElement = element instanceof HTMLElement ? element : null
  }

  // Guarda la muestra (único botón que abre el popup, recupera el foco).
  function setSwatchRef(element: unknown): void {
    swatchElement = element instanceof HTMLElement ? element : null
  }

  // Guarda el popup (para medirlo y detectar clics adentro).
  function setPopRef(element: unknown): void {
    popElement = element instanceof HTMLElement ? element : null
  }

  // Guarda el área (para el arrastre del punto).
  function setAreaRef(element: unknown): void {
    areaElement = element instanceof HTMLElement ? element : null
  }

  // Guarda cada lienzo.
  function setSvCanvasRef(element: unknown): void {
    svCanvas = element instanceof HTMLCanvasElement ? element : null
  }

  function setHueCanvasRef(element: unknown): void {
    hueCanvas = element instanceof HTMLCanvasElement ? element : null
  }

  function setAlphaCanvasRef(element: unknown): void {
    alphaCanvas = element instanceof HTMLCanvasElement ? element : null
  }

  // Pinta el arcoíris del tono (una sola vez: no depende de nada).
  function paintHueStrip(): void {
    if (hueCanvas === null) {
      return
    }
    hueCanvas.width = HUE_WIDTH
    hueCanvas.height = 1
    const context = hueCanvas.getContext('2d')
    if (context === null) {
      return
    }
    const image = context.createImageData(HUE_WIDTH, 1)
    for (let x = 0; x < HUE_WIDTH; x += 1) {
      const { r, g, b } = hsvToRgb(x, 1, 1)
      const at = x * 4
      image.data[at] = Math.round(r)
      image.data[at + 1] = Math.round(g)
      image.data[at + 2] = Math.round(b)
      image.data[at + 3] = 255
    }
    context.putImageData(image, 0, 0)
  }

  // Pinta el área de saturación y brillo para el tono actual.
  function paintSv(): void {
    if (svCanvas === null) {
      return
    }
    svCanvas.width = SV_WIDTH
    svCanvas.height = SV_HEIGHT
    const context = svCanvas.getContext('2d')
    if (context === null) {
      return
    }
    const image = context.createImageData(SV_WIDTH, SV_HEIGHT)
    for (let y = 0; y < SV_HEIGHT; y += 1) {
      const v = 1 - y / (SV_HEIGHT - 1)
      for (let x = 0; x < SV_WIDTH; x += 1) {
        const s = x / (SV_WIDTH - 1)
        const { r, g, b } = hsvToRgb(hue.value, s, v)
        const at = (y * SV_WIDTH + x) * 4
        image.data[at] = Math.round(r)
        image.data[at + 1] = Math.round(g)
        image.data[at + 2] = Math.round(b)
        image.data[at + 3] = 255
      }
    }
    context.putImageData(image, 0, 0)
  }

  // Pide el repintado del área sin saturar (el tono cambia por cada paso).
  function scheduleSv(): void {
    if (svQueued) {
      return
    }
    svQueued = true
    svFrame = requestAnimationFrame(() => {
      svQueued = false
      svFrame = 0
      paintSv()
    })
  }

  // Pinta la tira de transparencia para el color actual (damero por CSS debajo).
  function paintAlpha(): void {
    if (alphaCanvas === null) {
      return
    }
    alphaCanvas.width = ALPHA_WIDTH
    alphaCanvas.height = 1
    const context = alphaCanvas.getContext('2d')
    if (context === null) {
      return
    }
    const { r, g, b } = hsvToRgb(hue.value, saturation.value, brightness.value)
    const image = context.createImageData(ALPHA_WIDTH, 1)
    for (let x = 0; x < ALPHA_WIDTH; x += 1) {
      const at = x * 4
      image.data[at] = Math.round(r)
      image.data[at + 1] = Math.round(g)
      image.data[at + 2] = Math.round(b)
      image.data[at + 3] = Math.round((x / (ALPHA_WIDTH - 1)) * 255)
    }
    context.putImageData(image, 0, 0)
  }

  // Escribe los cuatro componentes sin emitir (para el valor de afuera).
  function loadHex(hex: string): void {
    const channels = hexToChannels(hex) ?? hexToChannels('#e8eaf0')
    if (channels === null) {
      return
    }
    const hsv = rgbToHsv(channels.r, channels.g, channels.b)
    hue.value = hsv.h
    saturation.value = hsv.s
    brightness.value = hsv.v
    alpha.value = channels.a
  }

  // Arma el hexadecimal actual (con alfa solo si se muestra y no es opaco).
  function currentHex(): string {
    const { r, g, b } = hsvToRgb(hue.value, saturation.value, brightness.value)
    const opaque = `#${channelToHex(r)}${channelToHex(g)}${channelToHex(b)}`
    if (!props.showAlpha || alpha.value >= 0.999) {
      return opaque
    }
    return `${opaque}${channelToHex(alpha.value * 255)}`
  }

  // Propaga el color actual al padre (y lo refleja en el campo HEX).
  function publish(): void {
    const hex = currentHex()
    lastSent = hex
    hexText.value = hex
    emit('update:modelValue', hex)
  }

  // Texto accesible de la muestra (abre el popup).
  const swatchLabel = computed<string>(() =>
    props.label === '' ? 'Elegir color' : `Cambiar ${props.label}`,
  )

  // El HEX vale solo si está completo (mientras se escribe no se aplica).
  const hexInvalid = computed<boolean>(() => {
    const text = hexText.value.trim()
    if (text === '') {
      return false
    }
    const normalized = text.startsWith('#') ? text : `#${text}`
    return !/^#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/.test(normalized)
  })

  // Muestras visibles de la paleta (hasta 10, solo hexadecimales válidos).
  const swatches = computed<string[]>(() => {
    const source = props.palette ?? DEFAULT_PALETTE
    const valid: string[] = []
    for (const sample of source) {
      if (hexToChannels(sample) !== null) {
        valid.push(sample)
      }
      if (valid.length >= MAX_SWATCHES) {
        break
      }
    }
    return valid
  })

  // Color con su transparencia en css (vista previa).
  const alphaCss = computed<string>(() => {
    const { r, g, b } = hsvToRgb(hue.value, saturation.value, brightness.value)
    return `rgba(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)}, ${alpha.value.toFixed(3)})`
  })

  // Posición del punto en el área (porcentajes para la plantilla).
  const dotLeft = computed<number>(() => saturation.value * 100)
  const dotTop = computed<number>(() => (1 - brightness.value) * 100)

  // Fija saturación y brillo desde un punto del área.
  function pickFromArea(clientX: number, clientY: number): void {
    if (areaElement === null || props.disabled) {
      return
    }
    const rect = areaElement.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) {
      return
    }
    saturation.value = clamp01((clientX - rect.left) / rect.width)
    brightness.value = 1 - clamp01((clientY - rect.top) / rect.height)
    paintAlpha()
    publish()
  }

  // Empieza el arrastre en el área (agarra el puntero para no perderlo).
  function onAreaDown(event: PointerEvent): void {
    if (props.disabled) {
      return
    }
    const target = event.currentTarget as HTMLElement | null
    target?.setPointerCapture?.(event.pointerId)
    pickFromArea(event.clientX, event.clientY)
  }

  // Sigue el arrastre mientras el botón va apretado.
  function onAreaMove(event: PointerEvent): void {
    if (event.buttons === 0) {
      return
    }
    pickFromArea(event.clientX, event.clientY)
  }

  // Mueve el punto con el teclado (accesibilidad del área).
  function onAreaKeys(event: KeyboardEvent): void {
    if (props.disabled) {
      return
    }
    const step = event.shiftKey ? 0.1 : 0.02
    let used = true
    if (event.key === 'ArrowLeft') {
      saturation.value = clamp01(saturation.value - step)
    } else if (event.key === 'ArrowRight') {
      saturation.value = clamp01(saturation.value + step)
    } else if (event.key === 'ArrowUp') {
      brightness.value = clamp01(brightness.value + step)
    } else if (event.key === 'ArrowDown') {
      brightness.value = clamp01(brightness.value - step)
    } else {
      used = false
    }
    if (used) {
      event.preventDefault()
      paintAlpha()
      publish()
    }
  }

  // Cambia el tono (0–360).
  function onHueInput(event: Event): void {
    const target = event.target as HTMLInputElement | null
    hue.value = Number(target?.value ?? 0)
    scheduleSv()
    paintAlpha()
    publish()
  }

  // Cambia la transparencia (0–100).
  function onAlphaInput(event: Event): void {
    const target = event.target as HTMLInputElement | null
    alpha.value = clamp01(Number(target?.value ?? 100) / 100)
    publish()
  }

  // El HEX se aplica en vivo en cuanto está completo y vale.
  function onHexInput(event: Event): void {
    const target = event.target as HTMLInputElement | null
    const text = target?.value ?? ''
    hexText.value = text
    const normalized = text.trim().startsWith('#') ? text.trim() : `#${text.trim()}`
    if (/^#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/.test(normalized)) {
      loadHex(normalized)
      scheduleSv()
      paintAlpha()
      publish()
    }
  }

  // Elige una muestra de la paleta (el popup sigue abierto para probar).
  function pickSwatch(sample: string): void {
    if (props.disabled) {
      return
    }
    loadHex(sample)
    scheduleSv()
    paintAlpha()
    publish()
  }

  // Escala real de la interfaz. #app usa `zoom: var(--sl-ui-zoom)`, y con el
  // zoom activo el navegador devuelve los rects ya escalados pero interpreta
  // el `left`/`top` del popup en el espacio sin zoom del contenedor. Sin esta
  // corrección, a 1366x768 (zoom > 1) el selector se sale por la derecha.
  function uiZoom(): number {
    if (typeof document !== 'undefined') {
      const app = document.getElementById('app')
      if (app !== null) {
        const raw = Number.parseFloat(getComputedStyle(app).getPropertyValue('zoom'))
        if (Number.isFinite(raw) && raw > 0) {
          return raw
        }
      }
    }
    // Respaldo: el cociente entre lo pintado y el tamaño de maquetación.
    if (rowElement !== null && rowElement.offsetWidth > 0) {
      const scale = rowElement.getBoundingClientRect().width / rowElement.offsetWidth
      if (Number.isFinite(scale) && scale > 0) {
        return scale
      }
    }
    return 1
  }

  // Ubica el popup junto a la fila (mide el tamaño real, voltea si no entra).
  function placePopover(): void {
    if (rowElement === null || popElement === null || typeof window === 'undefined') {
      return
    }
    const zoom = uiZoom()
    const rect = rowElement.getBoundingClientRect()
    // offsetWidth/offsetHeight van en píxeles de maquetación: al espacio
    // visual (el de los rects) hay que multiplicarlos por el zoom.
    const width = (popElement.offsetWidth || 240) * zoom
    const height = (popElement.offsetHeight || 300) * zoom
    const gap = 6 * zoom
    let left = rect.right - width
    left = Math.max(8, Math.min(left, window.innerWidth - width - 8))
    let top = rect.bottom + gap
    if (top + height > window.innerHeight - 8) {
      top = Math.max(8, rect.top - height - gap)
    }
    // El popup vive dentro de #app (zoomado): el navegador vuelve a escalar
    // sus coordenadas, así que se devuelven divididas por el zoom.
    popLeft.value = Math.round(left / zoom)
    popTop.value = Math.round(top / zoom)
  }

  // Abre el popup (entra último a la pila de Escape: cierra primero).
  // Los lienzos viven dentro del popup: se pintan recién acá, cuando existen.
  async function openPopover(): Promise<void> {
    open.value = true
    openHex = currentHex()
    pushEscapeHandler(onEscapeKey)
    await nextTick()
    paintHueStrip()
    paintSv()
    paintAlpha()
    placePopover()
  }

  // Cierra el popup (vuelve el foco a la muestra si se cerró con teclado).
  // Si el color cambió desde que se abrió, se confirma (el padre guarda).
  function closePopover(refocus: boolean): void {
    if (!open.value) {
      return
    }
    open.value = false
    popEscapeHandler(onEscapeKey)
    const hex = currentHex()
    if (hex !== openHex) {
      openHex = hex
      emit('change', hex)
    }
    if (refocus) {
      swatchElement?.focus?.()
    }
  }

  // Alterna el popup desde la fila.
  function toggleOpen(): void {
    if (props.disabled) {
      return
    }
    if (open.value) {
      closePopover(false)
    } else {
      void openPopover()
    }
  }

  // Escape cierra el popup (pila global: lo de arriba cierra primero).
  function onEscapeKey(): void {
    closePopover(true)
  }

  // Clic afuera del popup y de la muestra lo cierra (la etiqueta no abre).
  function onDocumentDown(event: PointerEvent): void {
    if (!open.value) {
      return
    }
    const target = event.target as Node | null
    if (target === null) {
      return
    }
    if (popElement?.contains(target) === true) {
      return
    }
    if (swatchElement?.contains(target) === true) {
      return
    }
    closePopover(false)
  }

  // Con el popup abierto, cualquier scroll o resize lo cierra (no persigue).
  function onWindowScroll(): void {
    if (open.value) {
      closePopover(false)
    }
  }

  function onWindowResize(): void {
    if (open.value) {
      closePopover(false)
    }
  }

  // El valor de afuera manda (el eco propio se ignora por `lastSent`).
  watch(
    () => props.modelValue,
    (value) => {
      if (value === lastSent) {
        return
      }
      lastSent = value
      hexText.value = value
      loadHex(value)
      scheduleSv()
      paintAlpha()
    },
    { immediate: true },
  )

  onMounted(() => {
    paintHueStrip()
    paintSv()
    paintAlpha()
    if (typeof document !== 'undefined') {
      document.addEventListener('pointerdown', onDocumentDown, true)
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('scroll', onWindowScroll, true)
      window.addEventListener('resize', onWindowResize)
    }
  })

  onUnmounted(() => {
    if (svFrame !== 0) {
      cancelAnimationFrame(svFrame)
      svFrame = 0
      svQueued = false
    }
    popEscapeHandler(onEscapeKey)
    if (typeof document !== 'undefined') {
      document.removeEventListener('pointerdown', onDocumentDown, true)
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('scroll', onWindowScroll, true)
      window.removeEventListener('resize', onWindowResize)
    }
  })

  return {
    hue,
    alpha,
    hexText,
    hexInvalid,
    swatchLabel,
    open,
    popTop,
    popLeft,
    swatches,
    alphaCss,
    dotLeft,
    dotTop,
    setRowRef,
    setSwatchRef,
    setPopRef,
    setAreaRef,
    setSvCanvasRef,
    setHueCanvasRef,
    setAlphaCanvasRef,
    toggleOpen,
    onAreaDown,
    onAreaMove,
    onAreaKeys,
    onHueInput,
    onAlphaInput,
    onHexInput,
    pickSwatch,
  }
}
