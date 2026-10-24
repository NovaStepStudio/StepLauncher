// Lógica del motion global de la librería Ui.
// Entrada escalonada al montar, sin observadores: un IntersectionObserver
// por elemento degradaba el rendimiento con listas largas (cada campo del
// panel de ajustes creaba el suyo). El retardo por índice (--index) ya da
// el efecto uno en uno; la animación corre una sola vez al montar.
import { onMounted, onUnmounted, ref } from 'vue'

// Props del motion.
export interface UiMotionProps {
  index?: number
}

// Crea la entrada animada (misma API: índice + clase is-visible).
export function useUiMotion() {
  // Raíz observada (se guarda por callback para no pelear con el type-check).
  let rootElement: HTMLElement | null = null

  // Guarda la raíz.
  function setRootRef(element: unknown): void {
    rootElement = element instanceof HTMLElement ? element : null
  }

  // Visible en pantalla (dispara la animación).
  const visible = ref<boolean>(false)

  let frame = 0

  onMounted(() => {
    // Doble frame: el navegador pinta el estado inicial (oculto) y luego
    // dispara la transición escalonada. Sin animaciones globales el CSS la
    // mata solo ([data-anim='off']).
    frame = window.requestAnimationFrame(() => {
      frame = window.requestAnimationFrame(() => {
        if (rootElement !== null) {
          visible.value = true
        }
      })
    })
  })

  onUnmounted(() => {
    if (frame !== 0) {
      window.cancelAnimationFrame(frame)
      frame = 0
    }
  })

  return { setRootRef, visible }
}
