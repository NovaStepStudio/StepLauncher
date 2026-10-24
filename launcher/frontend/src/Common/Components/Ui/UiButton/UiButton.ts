// Lógica del botón de la librería Ui.
// Solo variantes visuales (primary/ghost/icon/danger): sin estado de seleccionado.
// El resaltado de selección lo decide cada padre con sus propias clases.
import { computed } from 'vue'

// Variantes visuales del botón.
export type UiButtonVariant = 'primary' | 'ghost' | 'icon' | 'danger'

// Props del botón.
export interface UiButtonProps {
  variant?: UiButtonVariant
  type?: 'button' | 'submit' | 'reset'
  disabled?: boolean
}

// Crea la clase visual según la variante.
export function useUiButton(props: UiButtonProps) {
  // Clase del botón (solo variante, nunca estado activo).
  const buttonClass = computed<string>(() => `is-${props.variant ?? 'ghost'}`)

  return { buttonClass }
}
