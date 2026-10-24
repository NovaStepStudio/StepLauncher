// Escape global del launcher: una pila de salidas (modales, desplegables…).
// Al pulsar Escape se cierra lo de más arriba. Afecta a toda la interfaz.
import { onMounted, onUnmounted } from 'vue'

// Acción de salida registrada.
export type EscapeHandler = () => void

// Pila de salidas (la última es la visible).
const handlers: EscapeHandler[] = []

// Atiende Escape una sola vez para toda la app.
function dispatch(event: KeyboardEvent): void {
  if (event.key !== 'Escape') {
    return
  }
  const top = handlers.at(-1)
  if (top !== undefined) {
    top()
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('keydown', dispatch)
}

// Registra una salida en la pila.
export function pushEscapeHandler(handler: EscapeHandler): void {
  handlers.push(handler)
}

// Saca una salida de la pila.
export function popEscapeHandler(handler: EscapeHandler): void {
  const index = handlers.lastIndexOf(handler)
  if (index >= 0) {
    handlers.splice(index, 1)
  }
}

// Registra la salida mientras el componente vive.
export function useEscape(handler: EscapeHandler): void {
  onMounted(() => pushEscapeHandler(handler))
  onUnmounted(() => popEscapeHandler(handler))
}
