// Lógica del badge de estado de la librería Ui.
// Marca botones y secciones que aún no están terminados (Coming Soon, Beta) o
// que no funcionan sin conexión (Offline, con su icono de "no hay internet").
// Identificadores en inglés; textos visibles en español salvo las etiquetas de
// estado pedidas tal cual ("Coming Soon", "Beta").
import { computed } from 'vue'
import WifiOff from '@animated-color-icons/lucide-vue/WifiOff.vue'

// Estados del badge.
export type UiBadgeKind = 'soon' | 'beta' | 'offline'

// Props del badge.
export interface UiBadgeProps {
  kind: UiBadgeKind
  // Texto propio (vacío = solo icono, como el de sin conexión).
  label?: string
  // Versión de puntos para sitios apretados (rail lateral del menú).
  compact?: boolean
  // Dónde se pinta: por defecto en la esquina del botón; 'corner-low' apila un
  // segundo badge debajo; 'flow' va en el flujo del botón (bajo la etiqueta);
  // 'inline' al final de una fila (nav de Ajustes).
  placement?: 'corner' | 'corner-low' | 'flow' | 'inline'
}

// Texto visible por defecto de cada estado.
const DEFAULT_TEXT: Record<UiBadgeKind, string> = {
  soon: 'Coming Soon',
  beta: 'Beta',
  // Offline no lleva texto: se reconoce por su icono de no hay internet.
  offline: '',
}

// Descripción para el title y para lectores de pantalla (en español).
const DESCRIPTIONS: Record<UiBadgeKind, string> = {
  soon: 'Pronto',
  beta: 'Beta',
  offline: 'Sin conexión',
}

// Descripción de un estado (para el title del badge y para el aria-label del
// botón que lo lleva: el texto a la vista no siempre se lee en voz alta).
export function badgeDescription(kind: UiBadgeKind): string {
  return DESCRIPTIONS[kind]
}

// Crea el estado del badge para la plantilla.
export function useUiBadge(props: UiBadgeProps) {
  // Texto a mostrar (el propio si viene; si no, el del estado).
  const text = computed<string>(() => {
    const own = props.label?.trim() ?? ''
    return own !== '' ? own : DEFAULT_TEXT[props.kind]
  })

  // El texto solo se pinta si hay sitio: en compacto vale el punto de color.
  const showText = computed<boolean>(() => text.value !== '' && props.compact !== true)

  // Solo "sin conexión" lleva icono (el resto ya se leen por su texto).
  const Icon = computed(() => (props.kind === 'offline' ? WifiOff : null))

  // Lo que se lee cuando no hay texto a la vista.
  const description = computed<string>(() => props.label?.trim() || DESCRIPTIONS[props.kind])

  return { text, showText, Icon, description }
}