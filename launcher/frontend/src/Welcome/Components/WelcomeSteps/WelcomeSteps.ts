// Lógica del grafo de pasos de la bienvenida.
// Solo dibuja el recorrido y avisa del salto: el veto a salarse pasos vive
// en la vista padre (useWelcome), que es quien lleva el alcance.
import { WELCOME_STEPS } from '../../Types'

// Props del grafo de pasos.
export interface WelcomeStepsProps {
  // Índice del paso visible.
  current: number
  // Último paso alcanzable (los de ahí para atrás se pueden abrir).
  reachable: number
}

export function useWelcomeSteps(props: WelcomeStepsProps, emitSelect: (index: number) => void) {
  // Los pasos del recorrido (mismo catálogo que usa la vista).
  const steps = WELCOME_STEPS

  // Un paso ya se puede saltar desde aquí (los visitados).
  function isReachable(index: number): boolean {
    return index <= props.reachable
  }

  // Avisa del salto al padre (él decide si lo acepta).
  function select(index: number): void {
    emitSelect(index)
  }

  return { steps, isReachable, select }
}