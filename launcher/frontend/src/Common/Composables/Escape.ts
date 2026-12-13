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

// Ultimo recurso del boton Atras de Android: el menu principal conoce que
// paneles estan abiertos, por si alguno no registro su salida a tiempo.
let backFallback: (() => boolean) | null = null

export function setAndroidBackFallback(handler: (() => boolean) | null): void {
  backFallback = handler
}

// El boton Atras de Android llama aqui desde Java. Devuelve true si habia
// algo abierto que se pudo cerrar; la actividad NUNCA cierra la app.
function onAndroidBack(): boolean {
  const top = handlers.at(-1)
  if (top !== undefined) {
    top()
    return true
  }
  return backFallback?.() === true
}

if (typeof window !== 'undefined') {
  window.addEventListener('keydown', dispatch)
  const nativeWindow = window as unknown as { __steplauncherBack?: () => boolean }
  nativeWindow.__steplauncherBack = onAndroidBack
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
