// Puente de los eventos del área de notificaciones (tray) con el frontend.
// El backend emite estos eventos al pulsar cada opción del menú de la
// bandeja; aquí se normalizan para que el menú principal abra el panel
// correspondiente o lance la versión/instancia pedida.
// Identificadores en inglés; comentarios en español.
import { Events } from '@wailsio/runtime'

// Nombres exactos que emite internal/App/Tray/Tray.go.
const TRAY_EVENT_NAMES = [
  'tray_open_settings',
  'tray_open_instances',
  'tray_open_downloads',
  'tray_launch_version',
  'tray_launch_instance',
  'tray_account_selected',
] as const

export type TrayEventName = (typeof TRAY_EVENT_NAMES)[number]

export interface TrayEvent {
  type: TrayEventName
  // Identificador de la acción: versión, instancia o cuenta según el evento.
  value: string
}

// El runtime entrega un objeto con `data`; si no, se usa el valor tal cual.
function payloadOf(event: unknown): unknown {
  if (event !== null && typeof event === 'object' && 'data' in event) {
    return (event as { data?: unknown }).data
  }
  return event
}

// Escucha los eventos del tray y devuelve cómo dejar de escuchar.
// Sin runtime de Wails (desarrollo web) no hace nada.
export function onTrayEvent(callback: (event: TrayEvent) => void): () => void {
  try {
    const stoppers: (() => void)[] = []
    for (const name of TRAY_EVENT_NAMES) {
      stoppers.push(
        Events.On(name, (event: unknown) => {
          const raw = payloadOf(event)
          const value = typeof raw === 'string' ? raw : ''
          callback({ type: name, value })
        }),
      )
    }
    return () => {
      for (const stop of stoppers) {
        try {
          stop()
        } catch {
          // Sin runtime no hay nada que soltar.
        }
      }
    }
  } catch {
    return () => {}
  }
}
