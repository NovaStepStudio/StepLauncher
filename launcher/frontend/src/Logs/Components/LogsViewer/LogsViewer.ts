// Lógica del visor de registros.
// Muestra el contenido del log en monoespaciado y plano (sin burbuja: sin
// borde redondeado ni marco, la superficie va a sangre), una línea por
// elemento para colorear según su severidad (errores en rojo, avisos en
// ámbar, depuración tenue: la salida normal no cambia). Si el autoscroll
// está encendido, baja al final con las líneas nuevas; si el usuario sube a
// leer, no le salta el scroll.
import { nextTick, ref, watch } from 'vue'
import type { LogLine } from '@/Logs/Types'

// Propiedades del visor.
export interface LogsViewerProps {
  // Líneas del log en pantalla (con su nivel y severidad).
  lines: LogLine[]
  // Baja al final con las líneas nuevas.
  autoScroll: boolean
  // Texto que se enseña cuando no hay nada que mostrar.
  emptyText: string
}

// Clase de color de una línea según su severidad o su stream de origen.
// El bloque del launcher dentro del log del juego va tenue a propósito.
function lineClass(line: LogLine): Record<string, boolean> {
  return {
    'is-error': line.severity === 'error',
    'is-warn': line.severity === 'warn',
    'is-debug': line.severity === 'debug',
    'is-launcher': line.level === 'launcher',
  }
}

// Crea el comportamiento del visor de registros.
export function useLogsViewer(props: LogsViewerProps) {
  // Elemento del log en pantalla (para el autoscroll).
  const viewerElement = ref<HTMLElement | null>(null)
  // El usuario está al final del log (si sube a leer, no le saltamos).
  const stickToBottom = ref<boolean>(true)

  // Mira si el usuario sigue al final del log.
  function onScroll(): void {
    const element = viewerElement.value
    if (element === null) {
      return
    }
    stickToBottom.value = element.scrollHeight - element.scrollTop - element.clientHeight <= 24
  }

  // Guarda el elemento del log en pantalla.
  function setViewerRef(element: unknown): void {
    viewerElement.value = element instanceof HTMLElement ? element : null
  }

  // Baja al final del log (respetando que el usuario no haya subido).
  async function scrollToBottom(): Promise<void> {
    await nextTick()
    const element = viewerElement.value
    if (element === null) {
      return
    }
    if (!props.autoScroll || !stickToBottom.value) {
      return
    }
    element.scrollTop = element.scrollHeight
  }

  // Con contenido nuevo se baja al final (si el usuario no está leyendo
  // arriba).
  watch(
    () => props.lines,
    () => {
      void scrollToBottom()
    },
    { flush: 'post' },
  )

  // Al encender el autoscroll se baja al final del todo.
  watch(
    () => props.autoScroll,
    (value) => {
      if (value) {
        stickToBottom.value = true
        void scrollToBottom()
      }
    },
  )

  return { viewerElement, setViewerRef, onScroll, lineClass }
}
