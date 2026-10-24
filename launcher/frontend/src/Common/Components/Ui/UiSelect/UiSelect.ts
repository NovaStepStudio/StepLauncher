// Lógica del selector de la librería Ui.
// Desplegable propio (sin <select> nativo): botón + lista flotante en el body.
// La lista viaja por Teleport para que ningún overflow la recorte.
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { popEscapeHandler, pushEscapeHandler } from '@/Common/Composables/Escape'

// Opción elegible del selector.
export interface UiSelectOption {
  value: string
  label: string
}

// Props del selector.
export interface UiSelectProps {
  modelValue: string
  options: UiSelectOption[]
  label?: string
  placeholder?: string
  disabled?: boolean
}

// Crea el estado del desplegable (v-model + apertura).
export function useUiSelect(
  props: UiSelectProps,
  emit: (event: 'update:modelValue', value: string) => void,
) {
  // Lista abierta o cerrada.
  const open = ref<boolean>(false)

  // Botón del selector (para medir dónde pintar la lista).
  // Se guarda por callback para no pelear con el type-check.
  let buttonElement: HTMLButtonElement | null = null

  // La lista en sí, para distinguir su scroll propio del de la página.
  let listElement: HTMLElement | null = null

  // Guarda el botón.
  function setButtonRef(element: unknown): void {
    buttonElement = element instanceof HTMLButtonElement ? element : null
  }

  // Guarda la lista (vive en Teleport: se guarda por callback también).
  function setListRef(element: unknown): void {
    listElement = element instanceof HTMLElement ? element : null
  }

  // Posición fija de la lista flotante.
  const listStyle = ref<Record<string, string>>({})

  // Etiqueta de la opción elegida (o el placeholder).
  const selectedLabel = computed<string>(() => {
    const found = props.options.find((option) => option.value === props.modelValue)
    return found?.label ?? props.placeholder ?? ''
  })

  // Alto máximo de la lista antes de que necesite scroll propio.
  const LIST_MAX_HEIGHT = 240

  // Mide el botón y coloca la lista (hacia abajo o hacia arriba).
  // La lista vive en position:fixed via Teleport, así que hay que recalcular
  // su sitio en cuanto el botón se mueve (scroll de un panel que lo contiene,
  // por ejemplo). Si el botón se va de la ventana, la lista deja de tener
  // sentido anclada y se cierra.
  function measure(): void {
    const rect = buttonElement?.getBoundingClientRect()
    if (rect === undefined) {
      return
    }
    // Botón fuera de la ventana: no hay dónde colocar la lista.
    if (rect.bottom <= 0 || rect.top >= window.innerHeight) {
      close()
      return
    }
    const gap = 6
    // Alto que le corresponde según el espacio libre real, sin salirse nunca.
    const spaceBelow = window.innerHeight - rect.bottom - gap - 8
    const spaceAbove = rect.top - gap - 8
    // Si hay sitio abajo se abre abajo; si no, arriba (el lado con más hueco).
    const openDown = spaceBelow >= Math.min(LIST_MAX_HEIGHT, 96) || spaceBelow >= spaceAbove
    const available = openDown ? spaceBelow : spaceAbove
    const height = Math.max(0, Math.min(LIST_MAX_HEIGHT, available))
    const left = Math.max(8, Math.min(rect.left, window.innerWidth - rect.width - 8))
    listStyle.value = openDown
      ? { left: `${left}px`, width: `${rect.width}px`, top: `${rect.bottom + gap}px`, maxHeight: `${height}px` }
      : {
          left: `${left}px`,
          width: `${rect.width}px`,
          bottom: `${window.innerHeight - rect.top + gap}px`,
          maxHeight: `${height}px`,
        }
  }

  // Cierra la lista (sale de la pila de Escape).
  function close(): void {
    if (open.value) {
      open.value = false
      popEscapeHandler(close)
    }
  }

  // Abre o cierra la lista (entra en la pila de Escape al abrir).
  function toggle(): void {
    if (props.disabled) {
      return
    }
    if (open.value) {
      close()
      return
    }
    measure()
    open.value = true
    pushEscapeHandler(close)
  }

  // Elige una opción y cierra.
  function choose(value: string): void {
    emit('update:modelValue', value)
    close()
  }

  // Marca la opción elegida.
  function isSelected(value: string): boolean {
    return props.modelValue === value
  }

  // Scroll de un contenedor (cualquiera, en fase de captura): vuelve a medir
  // para que la lista siga pegada a su botón en vez de quedarse clavada en el
  // sitio viejo. El scroll propio de la lista se ignora (moverla mientras el
  // usuario recorre sus opciones lo saca de debajo del cursor). Si el botón se
  // va de la ventana, `measure()` la cierra por su cuenta.
  function onViewport(event: Event): void {
    if (!open.value) {
      return
    }
    if (event.target === listElement) {
      return
    }
    measure()
  }

  onMounted(() => {
    // Scroll: se escucha en fase de captura para pillar también el de los
    // contenedores internos (paneles, modales…), no solo el de la ventana.
    window.addEventListener('scroll', onViewport, true)
    window.addEventListener('resize', onViewport)
  })
  onUnmounted(() => {
    window.removeEventListener('scroll', onViewport, true)
    window.removeEventListener('resize', onViewport)
    popEscapeHandler(close)
  })

  return { open, setButtonRef, setListRef, listStyle, selectedLabel, toggle, close, choose, isSelected }
}
