// Sistema de notificaciones (tarjeta con pausa al cursor).
// Tarjeta del launcher con icono por estado, textos siempre visibles y barra
// de vida; el cursor pausa la salida y la reanuda con lo restante. Estado
// compartido a nivel de módulo: cualquier parte de la app avisa con notify()
// sin montar nada. La posición y la duración viven en Apariencia (panel →
// Estilos → Notificaciones). Sin temporizadores de guardado: los avisos son
// visuales, no config.
import { computed, ref } from 'vue'
import { useAppearance } from '@/Common/Composables/Appearance'

// Tipo de aviso (color e icono del aviso).
export type UiNotificationType = 'success' | 'info' | 'warning' | 'danger'

// Aviso visible en la pila.
export interface UiNotification {
  id: number
  type: UiNotificationType
  title: string
  message: string
  durationMs: number
}

// Opciones para avisar (el tipo y la duración tienen defecto).
export interface NotifyOptions {
  title: string
  message?: string
  type?: UiNotificationType
  // Milisegundos visible (por defecto, la duración de Apariencia).
  durationMs?: number
}

// Tope de avisos visibles (el resto espera en cola).
const MAX_VISIBLE = 5

let nextId = 1
// Avisos en pantalla, en orden de llegada.
const items = ref<UiNotification[]>([])
// Cola de espera (entra uno al liberarse un hueco).
const queue: UiNotification[] = []
// Temporizadores de auto-salida por id.
const timers = new Map<number, number>()
// Vencimiento de cada auto-salida (para pausar con el tiempo restante).
const deadlines = new Map<number, number>()
// Aviso bajo el cursor (pausa su salida mientras está encima).
const hoveredId = ref<number | null>(null)

// Arma la auto-salida de un aviso con su vencimiento registrado.
function armDismiss(id: number, delayMs: number): void {
  window.clearTimeout(timers.get(id))
  deadlines.set(id, Date.now() + delayMs)
  timers.set(
    id,
    window.setTimeout(() => {
      dismissNotification(id)
    }, delayMs),
  )
}

// Mete de la cola mientras haya hueco.
function pumpQueue(): void {
  while (items.value.length < MAX_VISIBLE && queue.length > 0) {
    const next = queue.shift()
    if (next === undefined) {
      return
    }
    items.value.push(next)
    armDismiss(next.id, next.durationMs)
  }
}

// Saca un aviso (clic, cruz o auto-salida) y bombea la cola.
export function dismissNotification(id: number): void {
  window.clearTimeout(timers.get(id))
  timers.delete(id)
  deadlines.delete(id)
  if (hoveredId.value === id) {
    hoveredId.value = null
  }
  const at = items.value.findIndex((entry) => entry.id === id)
  if (at >= 0) {
    items.value.splice(at, 1)
  }
  const queued = queue.findIndex((entry) => entry.id === id)
  if (queued >= 0) {
    queue.splice(queued, 1)
  }
  pumpQueue()
}

// Vacía avisos y cola (sin temporizadores colgados).
export function clearNotifications(): void {
  for (const timer of timers.values()) {
    window.clearTimeout(timer)
  }
  timers.clear()
  deadlines.clear()
  hoveredId.value = null
  items.value = []
  queue.length = 0
}

// Pausa la salida de un aviso (el cursor está encima): congela el
// temporizador y guarda lo restante. La barra de vida se congela en CSS.
export function pauseNotification(id: number): void {
  // Sin temporizador en marcha ya está pausado (no recalcular lo restante).
  if (!timers.has(id)) {
    hoveredId.value = id
    return
  }
  const deadline = deadlines.get(id)
  if (deadline === undefined) {
    return
  }
  window.clearTimeout(timers.get(id))
  timers.delete(id)
  deadlines.set(id, Math.max(0, deadline - Date.now()))
  hoveredId.value = id
}

// Reanuda la salida con lo restante (el cursor se fue).
export function resumeNotification(id: number): void {
  const remaining = deadlines.get(id)
  if (hoveredId.value === id) {
    hoveredId.value = null
  }
  if (remaining === undefined) {
    return
  }
  armDismiss(id, remaining)
}

// Avisa (devuelve el id por si hay que quitarlo antes de tiempo).
export function notify(options: NotifyOptions): number {
  const appearance = useAppearance()
  const durationMs = Math.max(
    1000,
    options.durationMs ?? appearance.notificationDuration.value * 1000,
  )
  const item: UiNotification = {
    id: nextId,
    title: options.title,
    message: options.message ?? '',
    type: options.type ?? 'info',
    durationMs,
  }
  nextId += 1
  if (items.value.length >= MAX_VISIBLE) {
    queue.push(item)
    return item.id
  }
  items.value.push(item)
  armDismiss(item.id, durationMs)
  return item.id
}

// Expone la pila, la posición elegida en Apariencia y la API de avisos.
export function useUiNotifications() {
  const appearance = useAppearance()
  const position = computed(() => appearance.notificationPosition.value)
  return {
    items,
    position,
    hoveredId,
    notify,
    dismissNotification,
    clearNotifications,
    pauseNotification,
    resumeNotification,
  }
}
