// Lógica de la pantalla de bienvenida (primer arranque del launcher).
// No es un modal: es una capa encima del menú real, y su panel es
// translúcido para que el usuario vea su launcher detrás mientras
// personaliza (por eso el paso de Personalización no trae ninguna maqueta:
// lo que hay detrás ES la vista previa).
// Al terminar marca el primer inicio como cerrado en el backend para que la
// pantalla no vuelva a salir; todo lo que el usuario fue tocando por el
// camino se fue guardando al toque, como en los ajustes.
import { computed, ref } from 'vue'
import { setFirstLaunchDone } from '@/Common/NativeWails/Index'
import { useEscape } from '@/Common/Composables/Escape'
import { WELCOME_STEPS } from './Types'

// Tiempo del fundido de salida antes de entregar el menú (ms).
const LEAVE_MS = 320

export function useWelcome(emitFinished: () => void) {
  // Paso visible (índice dentro de WELCOME_STEPS).
  const stepIndex = ref<number>(0)
  // Último paso alcanzado: los de ahí para atrás son saltables, los de ahí
  // para delante todavía no (así no se salta contenido por error).
  const reachable = ref<number>(0)
  // Salida en curso (el panel se desvanece antes de cerrarse).
  const leaving = ref<boolean>(false)
  // Ya terminó (evita dobles guardados con doble clic).
  let finished = false

  // Ficha del paso visible.
  const step = computed(() => WELCOME_STEPS[stepIndex.value] ?? WELCOME_STEPS[0])
  // Número de pasos (para el "Paso X de Y").
  const total = computed<number>(() => WELCOME_STEPS.length)
  // ¿Es el primer paso? (Atrás se apaga).
  const isFirst = computed<boolean>(() => stepIndex.value === 0)
  // ¿Es el último paso? (el botón Continuar desaparece; lo cierra el propio
  // paso final con su botón de despedida).
  const isLast = computed<boolean>(() => stepIndex.value === WELCOME_STEPS.length - 1)

  // Salta a un paso si ya se ha llegado a él (o al siguiente sin más).
  function goTo(index: number): void {
    if (index < 0 || index >= WELCOME_STEPS.length) {
      return
    }
    // El grafo de pasos solo ofrece los alcanzables; si alguno se cuela
    // (salto directo desde el resumen final), aquí se le deja pasar.
    if (index > reachable.value && index !== reachable.value + 1) {
      return
    }
    if (index > reachable.value) {
      reachable.value = index
    }
    stepIndex.value = index
  }

  // Salto interno por identificador (lo usa el resumen del paso final para
  // llevar al apartado correspondiente). No pasa por el veto de alcance.
  function goToId(id: string): void {
    const index = WELCOME_STEPS.findIndex((entry) => entry.id === id)
    if (index >= 0) {
      stepIndex.value = index
    }
  }

  // Paso siguiente (abre el alcance para poder volver).
  function next(): void {
    if (isLast.value) {
      return
    }
    goTo(stepIndex.value + 1)
  }

  // Paso anterior.
  function back(): void {
    if (isFirst.value) {
      return
    }
    stepIndex.value = stepIndex.value - 1
  }

  // Cierra la pantalla: marca el primer inicio como cerrado en el backend y
  // entrega el menú. El fundido da el cambio sin corte; si el backend va
  // lento no se espera (el cierre no depende de él).
  function finish(): void {
    if (finished) {
      return
    }
    finished = true
    leaving.value = true
    void setFirstLaunchDone().catch(() => undefined)
    window.setTimeout(() => {
      emitFinished()
    }, LEAVE_MS)
  }

  // Escape cierra la bienvenida (igual que el botón Omitir: el usuario nunca
  // queda atrapado en el recorrido). Lo de arriba en la pila de Escape (un
  // desplegable, el selector de color…) se cierra antes: es la pila global.
  useEscape(finish)

  return {
    stepIndex,
    reachable,
    step,
    total,
    isFirst,
    isLast,
    leaving,
    goTo,
    goToId,
    next,
    back,
    finish,
  }
}