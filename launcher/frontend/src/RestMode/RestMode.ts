// Lógica del modo reposo del launcher.
// Solo prepara los datos visibles de la sesión; el montaje y desmontaje los
// gobierna App.vue a partir de la sesión activa (Common/Composables/GameSession).
import { computed } from 'vue'

export interface RestModeProps {
  version: string
  instanceName?: string
  side?: 'both' | 'left' | 'right'
}

export function useRestMode(props: RestModeProps) {
  // Versión del juego; nunca se deja el hueco vacío en la ficha.
  const version = computed<string>(() => {
    const value = props.version?.trim() ?? ''
    return value === '' ? 'Minecraft' : value
  })

  // Instancia de origen (solo si la partida viene de una).
  const instanceName = computed<string>(() => props.instanceName?.trim() ?? '')

  // Lado del margen que ocupa el juego. Se conserva para la clase de estado,
  // pero la ficha no se desplaza: el reposo queda siempre centrado.
  const side = computed<'both' | 'left' | 'right'>(() => props.side ?? 'both')

  return { version, instanceName, side }
}
