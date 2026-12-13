// Lógica de las pestañas del panel de registros (procesos, juego y launcher).
// Las tres pestañas nunca se mezclan: los procesos en marcha, el historial de
// partidas y los registros del launcher. StepRuntime solo existe en Android:
// en escritorio el launcher lanza Java directamente y no hay registros suyos.
import { computed } from 'vue'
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
  // Número de registros guardados de StepRuntime (contador de la pestaña).
  stepRuntimeCount: number
  // Solo Android tiene motor C: en escritorio la pestaña no se ofrece.
  showStepRuntime: boolean
}

// Crea el comportamiento de las pestañas.
export function useLogsTabs(
  props: LogsTabsProps,
  emit: (event: 'select', tab: LogsTab) => void,
): { select: (tab: LogsTab) => void; onKeydown: (tab: LogsTab, event: KeyboardEvent) => void } {
  // Orden real de navegación: StepRuntime no entra en el ciclo de escritorio.
  const order = computed<LogsTab[]>(() =>
    props.showStepRuntime
      ? ['processes', 'game', 'launcher', 'stepruntime']
      : ['processes', 'game', 'launcher'],
  )

  // Pide el cambio de pestaña.
  function select(tab: LogsTab): void {
    if (props.tab === tab) {
      return
    }
    if (tab === 'stepruntime' && !props.showStepRuntime) {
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
    const tabs = order.value
    const index = tabs.indexOf(tab)
    if (index === -1) {
      return
    }
    const nextIndex =
      event.key === 'ArrowRight'
        ? (index + 1) % tabs.length
        : (index - 1 + tabs.length) % tabs.length
    emit('select', tabs[nextIndex])
  }

  return { select, onKeydown }
}
