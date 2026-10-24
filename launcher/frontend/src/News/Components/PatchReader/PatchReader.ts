// Lógica del lector de notas de parche (solo presentación y cierre).
// Muestra el changelog completo de una versión en pantalla completa, fuera de
// las tarjetas: el documento entero dentro de una card rompía la rejilla.
// Los enlaces externos salen al navegador del usuario; los anclas internas
// ("#seccion") llevan al apartado correspondiente del propio documento.
// El .vue solo cablea.
import { onUnmounted } from 'vue'
import { popEscapeHandler, pushEscapeHandler } from '@/Common/Composables/Escape'
import { openExternalLink } from '@/Common/NativeWails/Index'

// Crea el estado del lector. Recibe el cierre ya cableado desde el .vue.
export function usePatchReader(emitClose: () => void) {
  // Abre un enlace del documento en el navegador del usuario y lleva al
  // ancla interna al apartado correspondiente.
  function onDocClick(event: MouseEvent): void {
    const target = event.target as HTMLElement | null
    const anchor = target?.closest('a[href]')
    if (anchor === null || anchor === undefined) {
      return
    }
    const href = anchor.getAttribute('href') ?? ''
    if (href.trim() === '') {
      return
    }
    // Ancla interna: se desplaza el documento, no se abre el navegador.
    if (href.startsWith('#')) {
      event.preventDefault()
      scrollToAnchor(href)
      return
    }
    event.preventDefault()
    void openExternalLink(href)
  }

  // Lleva el documento al encabezado con ese ancla.
  function scrollToAnchor(href: string): void {
    const id = href.replace(/^#/, '')
    if (id === '') {
      return
    }
    const target = document.getElementById(id)
    target?.scrollIntoView({ block: 'start', behavior: 'smooth' })
  }

  // Escape cierra el lector antes que el panel (va encima en la pila).
  pushEscapeHandler(emitClose)

  // Limpia la pila si el lector se desmonta abierto.
  onUnmounted(() => {
    popEscapeHandler(emitClose)
  })

  return { onDocClick }
}
