// Estado compartido del panel de registros (dominio Logs).
// Vive fuera del componente porque lo abre el menú, el diálogo de crash y
// el evento de caída: los tres necesitan la misma puerta.
import { ref } from 'vue'
import type { LogsTab } from './Types'

// El panel está abierto.
export const logsVisible = ref<boolean>(false)

// Nombre del registro que se debe abrir al entrar (vacío = ninguno).
// Lo usa el diálogo de crash para enseñar el log de la partida que se cayó.
export const logsTarget = ref<string>('')

// Pestaña activa del panel (procesos, juego o launcher).
export const logsTab = ref<LogsTab>('processes')

// Autoscroll: baja el texto solo con las líneas nuevas. Es una preferencia
// de la sesión: arranca siempre encendido y se apaga en caliente.
export const logsAutoScroll = ref<boolean>(true)

// Mostrar las líneas internas del launcher dentro del log del juego. También
// es preferencia de la sesión: arranca siempre encendida.
export const logsShowLauncherLines = ref<boolean>(true)

// Abre el panel (con un registro concreto opcional).
export function openLogsPanel(target = ''): void {
  logsTarget.value = target
  logsVisible.value = true
}

// Cierra el panel y olvida el registro pedido.
export function closeLogsPanel(): void {
  logsVisible.value = false
  logsTarget.value = ''
}
