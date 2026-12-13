// Lógica del editor visual de posiciones de la interfaz.
// Un solo mapa 3x3 muestra los cinco elementos a la vez. Se elige el
// elemento arriba y se pulsa una casilla; si está ocupada, se intercambian.
import { computed, ref } from 'vue'
import {
  DOCK_POSITIONS,
  NOTIFICATION_POSITIONS,
  SIDEBAR_POSITIONS,
  WIDGET_POSITIONS,
  commitAppearance,
  useAppearance,
  type NotificationPosition,
  type UiPosition,
} from '@/Common/Composables/Appearance'

// Elementos que se pueden reubicar.
type PlacedElement = 'sidebar' | 'dock' | 'userWidget' | 'downloadWidget' | 'notifications'

interface PositionRow {
  element: PlacedElement
  short: string
  allowed: readonly UiPosition[]
}

// Casillas del mapa en orden de lectura; null es el hueco del centro.
const GRID: readonly (UiPosition | null)[] = [
  'top-left',
  'top-center',
  'top-right',
  'center-left',
  null,
  'center-right',
  'bottom-left',
  'bottom-center',
  'bottom-right',
]

// Cada elemento solo ofrece las posiciones de su catálogo.
const ROWS: readonly PositionRow[] = [
  { element: 'sidebar', short: 'Barra lateral', allowed: SIDEBAR_POSITIONS },
  { element: 'dock', short: 'Hotbar', allowed: DOCK_POSITIONS },
  { element: 'userWidget', short: 'Usuario', allowed: WIDGET_POSITIONS },
  { element: 'downloadWidget', short: 'Descarga', allowed: WIDGET_POSITIONS },
  { element: 'notifications', short: 'Avisos', allowed: NOTIFICATION_POSITIONS },
]

const POSITION_LABELS: Record<UiPosition, string> = {
  'top-left': 'arriba a la izquierda',
  'top-center': 'arriba en el centro',
  'top-right': 'arriba a la derecha',
  'center-left': 'centro a la izquierda',
  'center-right': 'centro a la derecha',
  'bottom-left': 'abajo a la izquierda',
  'bottom-center': 'abajo en el centro',
  'bottom-right': 'abajo a la derecha',
}

const OWNER_LABELS: Record<PlacedElement, string> = {
  sidebar: 'la barra lateral',
  dock: 'la hotbar',
  userWidget: 'el widget de usuario',
  downloadWidget: 'el widget de descarga',
  notifications: 'los avisos',
}

export function usePositionPicker() {
  const appearance = useAppearance()

  // Elemento que se va a colocar con el siguiente clic en el mapa.
  const selected = ref<PlacedElement>('notifications')

  // Posición actual de cada elemento (el mapa se repinta al toque).
  const positions = computed<Record<PlacedElement, UiPosition>>(() => ({
    sidebar: appearance.sidebarPosition.value,
    dock: appearance.dockPosition.value,
    userWidget: appearance.userWidgetPosition.value,
    downloadWidget: appearance.downloadWidgetPosition.value,
    notifications: appearance.notificationPosition.value,
  }))

  function labelOf(position: UiPosition): string {
    return POSITION_LABELS[position]
  }

  function ownerLabel(element: PlacedElement): string {
    return OWNER_LABELS[element]
  }

  function shortOf(element: PlacedElement): string {
    return ROWS.find((row) => row.element === element)?.short ?? ''
  }

  function allowedOf(element: PlacedElement): readonly UiPosition[] {
    return ROWS.find((row) => row.element === element)?.allowed ?? []
  }

  function isAllowed(element: PlacedElement, position: UiPosition): boolean {
    return allowedOf(element).includes(position)
  }

  // Dueño de una casilla del mapa (las posiciones son exclusivas).
  function occupantAt(position: UiPosition): PlacedElement | null {
    for (const row of ROWS) {
      if (positions.value[row.element] === position) {
        return row.element
      }
    }
    return null
  }

  // Nombre corto del elemento que ocupa una casilla (vacío si no hay nadie).
  function labelAt(position: UiPosition): string {
    const owner = occupantAt(position)
    return owner === null ? '' : shortOf(owner)
  }

  function hintFor(position: UiPosition): string {
    const owner = occupantAt(position)
    return owner === null
      ? `Colocar ${ownerLabel(selected.value)} en ${labelOf(position)}`
      : `Intercambiar ${ownerLabel(selected.value)} con ${ownerLabel(owner)} en ${labelOf(position)}`
  }

  // Primera posición del catálogo que no siga ocupada tras el intercambio.
  function firstFreeFor(element: PlacedElement, leaving: PlacedElement): UiPosition {
    const used = new Set<UiPosition>()
    for (const row of ROWS) {
      if (row.element !== element && row.element !== leaving) {
        used.add(positions.value[row.element])
      }
    }
    return allowedOf(element).find((position) => !used.has(position)) ?? 'center-left'
  }

  function setPosition(element: PlacedElement, position: UiPosition): void {
    if (element === 'notifications') {
      // El catálogo de avisos excluye los centros laterales; el mapa solo
      // ofrece casillas válidas, así que el molde es seguro.
      appearance.notificationPosition.value = position as NotificationPosition
    } else if (element === 'sidebar') {
      appearance.sidebarPosition.value = position
    } else if (element === 'dock') {
      appearance.dockPosition.value = position
    } else if (element === 'userWidget') {
      appearance.userWidgetPosition.value = position
    } else {
      appearance.downloadWidgetPosition.value = position
    }
  }

  function select(element: PlacedElement, position: UiPosition): void {
    const current = positions.value[element]
    if (current === position || !isAllowed(element, position)) {
      return
    }
    const occupant = occupantAt(position)
    if (occupant !== null && occupant !== element) {
      // El otro va al sitio que se deja si lo acepta; si no (un widget no
      // puede ir a un centro lateral), recala en la primera casilla libre.
      const destination = isAllowed(occupant, current)
        ? current
        : firstFreeFor(occupant, element)
      setPosition(occupant, destination)
    }
    setPosition(element, position)
    commitAppearance()
  }

  return {
    grid: GRID,
    rows: ROWS,
    selected,
    positions,
    isAllowed,
    occupantAt,
    labelAt,
    hintFor,
    select,
  }
}
