// Lógica de la lista de procesos de Minecraft en marcha (pestaña de
// procesos). Cada partida teaches su versión, su PID, su hora de arranque y
// su estado; al lado, el botón para forzar su cierre. Al pulsar la fila se
// abre el log que está escribiendo el proceso.
import type { LiveGame } from '@/Logs/Types'

// Propiedades de la lista de procesos.
export interface LogsProcessesProps {
  // Partidas en marcha.
  games: LiveGame[]
  // Id de la partida seleccionada (la que está en pantalla).
  activeId: string
}

// Nombre legible de una partida (versión, o el identificador si no se sabe).
export function gameTitle(game: LiveGame): string {
  return game.version !== '' ? game.version : 'Partida sin versión'
}

// Estado legible de una partida ("En marcha", "Arrancando"…).
export function gameStatus(status: string): string {
  switch (status.toLowerCase()) {
    case 'starting':
      return 'Arrancando'
    case 'running':
      return 'En marcha'
    default:
      return status
  }
}

// Hora de arranque de la partida ("15:04", vacía si no se sabe).
export function gameStart(game: LiveGame): string {
  if (game.startTime === '') {
    return ''
  }
  const parts = game.startTime.split(' ')
  return parts.length > 1 ? parts[1] : game.startTime
}

// Crea el comportamiento de la lista de procesos.
export function useLogsProcesses(emit: {
  select: (id: string) => void
  forceStop: (id: string) => void
}): {
  gameTitle: (game: LiveGame) => string
  gameStatus: (status: string) => string
  gameStart: (game: LiveGame) => string
  select: (id: string) => void
  forceStop: (id: string) => void
} {
  // Abre el log en vivo de la partida.
  function select(id: string): void {
    emit.select(id)
  }

  // Pide el cierre forzado de la partida.
  function forceStop(id: string): void {
    emit.forceStop(id)
  }

  return { gameTitle, gameStatus, gameStart, select, forceStop }
}
