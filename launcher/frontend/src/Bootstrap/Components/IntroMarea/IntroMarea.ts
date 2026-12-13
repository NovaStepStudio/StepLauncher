// Lógica de la intro Marea: las letras suben escalonadas como una ola.
// No guarda nada: solo avisa cuando la secuencia termina.
import { onMounted, onUnmounted } from 'vue'

const LETTERS = 'STEPLAUNCHER'.split('')

export function useIntroMarea(emitFinished: () => void) {
  let finishTimer: number | undefined

  onMounted(() => {
    const animationsOff = document.documentElement.dataset['anim'] === 'off'
    finishTimer = window.setTimeout(emitFinished, animationsOff ? 120 : 2600)
  })

  onUnmounted(() => {
    if (finishTimer !== undefined) window.clearTimeout(finishTimer)
  })

  return { letters: LETTERS }
}
