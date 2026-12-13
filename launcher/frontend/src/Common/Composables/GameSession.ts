// Estado global de la sesión de juego (modo reposo del launcher).
// Mientras hay una partida en marcha se desmonta el menú y se muestra una
// capa oscura con los datos mínimos de la sesión; así el WebView deja de
// animar y de consumir recursos que necesita Minecraft. Al salir del juego
// (evento del motor) el menú vuelve solo.
import { ref } from 'vue'
import { pauseBackgroundMusic, resumeBackgroundMusic } from '@/Common/Composables/BackgroundMusic'

export interface ActiveGameSession {
  // Id de la partida en el motor.
  id: string
  // Versión de Minecraft que se está ejecutando.
  version: string
  // Nombre de la instancia, si la partida viene de una.
  instanceName?: string
  // Momento de arranque (epoch ms), para la ficha del modo reposo.
  startedAt: number
  // Lado del margen horizontal, para alinear la ficha si se ve el borde.
  marginSide: 'both' | 'left' | 'right'
}

// Sesión activa (nula cuando no hay partida).
const activeGame = ref<ActiveGameSession | null>(null)

// Marca una partida como activa y silencia la música del launcher.
export function startGameSession(session: ActiveGameSession): void {
  activeGame.value = session
  pauseBackgroundMusic()
}

// Cierra la sesión activa y devuelve la música al launcher.
export function endGameSession(): void {
  if (activeGame.value === null) return
  activeGame.value = null
  void resumeBackgroundMusic()
}

// Estado y acciones del modo reposo.
export function useGameSession() {
  return { activeGame }
}
