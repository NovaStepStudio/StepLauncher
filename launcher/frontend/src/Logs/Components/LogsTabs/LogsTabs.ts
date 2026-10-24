// Lógica de las pestañas del panel de registros (procesos, juego y launcher).
// Las tres pestañas nunca se mezclan: los procesos en marcha, el historial de
// partidas y los registros del launcher.
import type { LogsTab } from '@/Logs/Types'

// Propiedades de las pestañas del panel.
export interface LogsTabsProps {
  // Pestaña activa.
  tab: LogsTab
  // Número de procesos de Minecraft en marcha (contador de la pestaña).
  runningCount: number
  // Número de registros guardados del juego (contador de la pestaña).
  gameCount: number
  // Número de registros guardados del launcher (contador de la pestaña).
  launcherCount: number
}

// Crea el comportamiento de las pestañas.
export function useLogsTabs(
  props: LogsTabsProps,
  emit: (event: 'select', tab: LogsTab) => void,
): { select: (tab: LogsTab) => void; onKeydown: (tab: LogsTab, event: KeyboardEvent) => void } {
  const order: LogsTab[] = ['processes', 'game', 'launcher']

  // Pide el cambio de pestaña.
  function select(tab: LogsTab): void {
    if (props.tab === tab) {
      return
    }
    emit('select', tab)
  }

  // Navegación por teclado entre pestañas (flechas).
  function onKeydown(tab: LogsTab, event: KeyboardEvent): void {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') {
      return
    }
    event.preventDefault()
    const index = order.indexOf(tab)
    if (index === -1) {
      return
    }
    const nextIndex =
      event.key === 'ArrowRight'
        ? (index + 1) % order.length
        : (index - 1 + order.length) % order.length
    emit('select', order[nextIndex])
  }

  return { select, onKeydown }
}
