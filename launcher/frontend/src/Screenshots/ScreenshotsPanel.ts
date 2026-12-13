// Lógica del panel de capturas (dominio Screenshots): carga y estado.
// La rejilla paginada, la precarga de miniaturas y el visor viven en el
// componente compartido ShotGallery (lo mismo que usa la pestaña de
// Capturas de cada instancia): aquí solo se le pasa la lista y se
// controlan los estados de carga, error y cierre.
// Los textos van en la plantilla.
import { ref } from 'vue'
import { useEscape } from '@/Common/Composables/Escape'
import { refreshMenuAvailability } from '@/Common/Composables/MenuAvailability'
import { fetchScreenshots } from './Shots'
import type { ScreenshotItem, ScreenshotsState } from './Types'

// Crea el estado del panel. Recibe el cierre ya cableado desde el .vue.
export function useScreenshotsPanel(emitClose: () => void) {
  // Capturas del backend (solo lectura; la galería las pagina).
  const entries = ref<ScreenshotItem[]>([])
  // Estado del panel.
  const state = ref<ScreenshotsState>('loading')
  // Mensaje de error visible (solo en estado error).
  const errorMessage = ref<string>('')

  // Carga las capturas del backend.
  async function load(): Promise<void> {
    if (entries.value.length === 0) {
      state.value = 'loading'
    }
    errorMessage.value = ''
    try {
      entries.value = await fetchScreenshots()
      state.value = entries.value.length === 0 ? 'empty' : 'ready'
    } catch (error) {
      state.value = 'error'
      errorMessage.value =
        error instanceof Error ? `No se pudieron cargar las capturas: ${error.message}` : 'No se pudieron cargar las capturas.'
    } finally {
      // El botón Capturas del menú depende de esta lista.
      void refreshMenuAvailability()
    }
  }

  // Fuerza la recarga.
  function refresh(): void {
    void load()
  }

  // Reintenta la carga tras un error.
  function retry(): void {
    void load()
  }

  // Carga inicial al abrir.
  void load()

  // Escape cierra el panel (el visor abierto cierra antes por su pila).
  useEscape(emitClose)

  return {
    entries,
    state,
    errorMessage,
    refresh,
    retry,
  }
}