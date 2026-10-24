// Lógica del deslizador de la librería Ui.
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useAppearance } from '@/Common/Composables/Appearance'

// Props del deslizador.
export interface UiSliderProps {
  modelValue: number
  label?: string
  min?: number
  max?: number
  step?: number
  unit?: string
  disabled?: boolean
}

// ── Forma de la ola (edítala aquí, sin tocar el dibujo) ──
// La ola es procedural: se pinta en un canvas punto por punto, sin svg.
// - WAVE_LENGTH: largo de cada onda en px (más chico = más ondas, más ondulado).
// - WAVE_AMPLITUDE: altura de la cresta en px (más grande = más ondulado).
// - WAVE_WIDTH: grosor de la línea en px.
// - WAVE_SPEED: avance de fase por cuadro (más grande = más rápida).
// - TIP_TAPER: tramo en px donde la ola nace y muere recta (llega al cabezal
//   con amplitud 0: línea → punto, sin palos ni empalmes visibles).
const WAVE_LENGTH = 26
const WAVE_AMPLITUDE = 0.5
const WAVE_WIDTH = 3
const WAVE_SPEED = 0.025
const TIP_TAPER = 16

// Curva suave 0→1 entre dos bordes (la ola nace y muere sin cortes).
function smoothStep(edgeStart: number, edgeEnd: number, value: number): number {
  if (value <= edgeStart) {
    return 0
  }
  if (value >= edgeEnd) {
    return 1
  }
  const progress = (value - edgeStart) / (edgeEnd - edgeStart)
  return progress * progress * (3 - 2 * progress)
}

// Crea el estado del deslizador (v-model + relleno de progreso).
export function useUiSlider(
  props: UiSliderProps,
  emit: {
    (event: 'update:modelValue', value: number): void
    (event: 'change', value: number): void
  },
) {
  // Valor mínimo y máximo efectivos.
  const minValue = computed<number>(() => props.min ?? 0)
  const maxValue = computed<number>(() => props.max ?? 100)

  // Paso efectivo.
  const stepValue = computed<number>(() => props.step ?? 1)

  // Porcentaje de relleno para la barra de progreso.
  const fillPercent = computed<number>(() => {
    const span = maxValue.value - minValue.value
    if (span <= 0) {
      return 0
    }
    return ((props.modelValue - minValue.value) / span) * 100
  })

  // Posiciones de los puntitos (solo si los pasos son contados).
  // Son solo marcas visuales: la ola ya no reacciona a ellos.
  const tickPercents = computed<number[] | null>(() => {
    const span = maxValue.value - minValue.value
    const step = stepValue.value
    if (span <= 0 || step <= 0) {
      return null
    }
    const steps = span / step
    if (!Number.isInteger(steps) || steps < 1 || steps > 29) {
      return null
    }
    const ticks: number[] = []
    for (let index = 0; index <= steps; index += 1) {
      ticks.push((index / steps) * 100)
    }
    return ticks
  })

  // Preferencias globales de apariencia (ola y animaciones).
  const appearance = useAppearance()

  // La ola fluye siempre que la pista esté visible (esté agarrada o no).
  // Se pausa sola al salir de vista: IntersectionObserver (scroll, modal
  // cerrado, sección oculta) + visibilitychange (pestaña o ventana oculta).
  // Además respeta la config (ola y animaciones) y el movimiento reducido.
  const inView = ref<boolean>(true)
  const pageVisible = ref<boolean>(true)
  const reduceMotion = ref<boolean>(false)

  let observer: IntersectionObserver | null = null
  let motionQuery: MediaQueryList | null = null

  // Pista y lienzo (se guardan por callback para no pelear con el type-check).
  let trackElement: HTMLElement | null = null
  let canvasElement: HTMLCanvasElement | null = null

  // Guarda la pista (la observa el IntersectionObserver).
  function setTrackRef(element: unknown): void {
    trackElement = element instanceof HTMLElement ? element : null
  }

  // Guarda el lienzo (pinta la ola procedural).
  function setCanvasRef(element: unknown): void {
    canvasElement = element instanceof HTMLCanvasElement ? element : null
  }

  // La ola anima solo si todo lo permite.
  const isFlowing = computed<boolean>(
    () =>
      inView.value &&
      pageVisible.value &&
      !props.disabled &&
      appearance.wave.value &&
      appearance.animations.value &&
      !reduceMotion.value,
  )

  // Motor del lienzo: un cuadro por llamada, sin estado fuera de `phase`.
  let frameId = 0
  let phase = 0
  let cachedColor = ''
  let framesSinceColor = 0

  // Tamaño CSS del lienzo (o nada si aún no se puede pintar).
  function canvasSize(): { width: number; height: number } | null {
    if (canvasElement === null) {
      return null
    }
    const width = canvasElement.clientWidth
    const height = canvasElement.clientHeight
    if (width <= 0 || height <= 0) {
      return null
    }
    return { width, height }
  }

  // Prepara el contexto al tamaño real (pantallas con escala incluidas).
  function setupCanvas(
    canvas: HTMLCanvasElement,
    context: CanvasRenderingContext2D,
    width: number,
    height: number,
  ): void {
    const scale = typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1
    const backingWidth = Math.round(width * scale)
    const backingHeight = Math.round(height * scale)
    if (canvas.width !== backingWidth || canvas.height !== backingHeight) {
      canvas.width = backingWidth
      canvas.height = backingHeight
    }
    context.setTransform(scale, 0, 0, scale, 0, 0)
  }

  // Color actual de la ola (hereda el `color` del contenedor, se relee poco).
  function waveColor(): string {
    if (canvasElement === null) {
      return '#ffffff'
    }
    framesSinceColor += 1
    if (cachedColor === '' || framesSinceColor >= 60) {
      cachedColor = getComputedStyle(canvasElement).color
      framesSinceColor = 0
    }
    return cachedColor
  }

  // Pinta la ola con la fase dada: nace de cero a la izquierda y muere recta
  // justo en el cabezal (amplitud 0 en el borde del relleno: línea → punto).
  function paintWave(
    context: CanvasRenderingContext2D,
    width: number,
    height: number,
    wavePhase: number,
  ): void {
    const middle = height / 2
    const fillX = (fillPercent.value / 100) * width
    context.clearRect(0, 0, width, height)
    if (fillX <= 0) {
      return
    }
    context.beginPath()
    for (let x = 0; x <= fillX; x += 2) {
      const born = smoothStep(0, TIP_TAPER, x)
      const dying = smoothStep(0, TIP_TAPER, fillX - x)
      const y =
        middle +
        WAVE_AMPLITUDE * Math.sin((x / WAVE_LENGTH) * Math.PI * 2 - wavePhase) * born * dying
      if (x === 0) {
        context.moveTo(x, y)
      } else {
        context.lineTo(x, y)
      }
    }
    context.lineTo(fillX, middle)
    context.strokeStyle = waveColor()
    context.lineWidth = WAVE_WIDTH
    context.lineCap = 'round'
    context.lineJoin = 'round'
    context.stroke()
  }

  // Pinta la recta quieta (ola o animaciones apagadas): un solo cuadro.
  function paintFlat(): void {
    if (canvasElement === null) {
      return
    }
    const size = canvasSize()
    if (size === null) {
      return
    }
    const context = canvasElement.getContext('2d')
    if (context === null) {
      return
    }
    setupCanvas(canvasElement, context, size.width, size.height)
    const middle = size.height / 2
    const fillX = (fillPercent.value / 100) * size.width
    context.clearRect(0, 0, size.width, size.height)
    if (fillX <= 0) {
      return
    }
    context.beginPath()
    context.moveTo(0, middle)
    context.lineTo(fillX, middle)
    context.strokeStyle = waveColor()
    context.lineWidth = WAVE_WIDTH
    context.lineCap = 'round'
    context.stroke()
  }

  // Un cuadro animado (avanza la fase y repinta).
  function paintFrame(): void {
    if (canvasElement === null) {
      return
    }
    const size = canvasSize()
    if (size === null) {
      return
    }
    const context = canvasElement.getContext('2d')
    if (context === null) {
      return
    }
    setupCanvas(canvasElement, context, size.width, size.height)
    phase += WAVE_SPEED
    paintWave(context, size.width, size.height, phase)
  }

  // Bucle de animación (fuera de vista se cancela: no gasta nada).
  function tick(): void {
    frameId = 0
    if (!isFlowing.value) {
      paintFlat()
      return
    }
    paintFrame()
    frameId = requestAnimationFrame(tick)
  }

  // Enciende o apaga el bucle según el estado (visible + preferencias).
  function updateLoop(): void {
    if (frameId !== 0) {
      cancelAnimationFrame(frameId)
      frameId = 0
    }
    if (isFlowing.value) {
      cachedColor = ''
      framesSinceColor = 0
      frameId = requestAnimationFrame(tick)
    } else {
      paintFlat()
    }
  }

  // Marca la pestaña como oculta o visible.
  function onVisibilityChange(): void {
    pageVisible.value = typeof document === 'undefined' ? true : !document.hidden
    updateLoop()
  }

  // El sistema pide movimiento reducido (la ola queda quieta).
  function onMotionChange(event: MediaQueryListEvent): void {
    reduceMotion.value = event.matches
    updateLoop()
  }

  // Limpieza de los observadores del valor y del flujo.
  let stopValueWatch: (() => void) | null = null
  let stopFlowWatch: (() => void) | null = null

  onMounted(() => {
    if (typeof document !== 'undefined') {
      pageVisible.value = !document.hidden
      document.addEventListener('visibilitychange', onVisibilityChange)
    }
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
      reduceMotion.value = motionQuery.matches
      motionQuery.addEventListener('change', onMotionChange)
    }
    if (trackElement !== null) {
      observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            inView.value = entry.isIntersecting
          }
          updateLoop()
        },
        { threshold: 0 },
      )
      observer.observe(trackElement)
    }
    // El valor puede cambiar antes de verse: la recta quieta lo sigue.
    stopValueWatch = watch(fillPercent, () => {
      if (!isFlowing.value) {
        paintFlat()
      }
    })
    stopFlowWatch = watch(isFlowing, () => {
      updateLoop()
    })
    updateLoop()
  })

  onUnmounted(() => {
    stopValueWatch?.()
    stopFlowWatch?.()
    stopValueWatch = null
    stopFlowWatch = null
    if (frameId !== 0) {
      cancelAnimationFrame(frameId)
      frameId = 0
    }
    observer?.disconnect()
    observer = null
    motionQuery?.removeEventListener('change', onMotionChange)
    motionQuery = null
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  })

  // Texto del valor con su unidad.
  const displayValue = computed<string>(() => `${props.modelValue}${props.unit ?? ''}`)

  // Propaga el valor al padre.
  function onInput(event: Event): void {
    const target = event.target as HTMLInputElement | null
    emit('update:modelValue', Number(target?.value ?? minValue.value))
  }

  // Confirma el valor al soltar (el padre guarda ahí, no durante el arrastre).
  function onChange(event: Event): void {
    const target = event.target as HTMLInputElement | null
    emit('change', Number(target?.value ?? minValue.value))
  }

  return {
    minValue,
    maxValue,
    fillPercent,
    tickPercents,
    isFlowing,
    setTrackRef,
    setCanvasRef,
    displayValue,
    onInput,
    onChange,
  }
}
