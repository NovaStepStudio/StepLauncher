// Lógica de la intro Bastidor: dos raíles entran desde fuera y enmarcan
// la palabra step. Termina sola para que el bootstrap siga con la carga.
import { onMounted, onUnmounted, ref } from 'vue'

export function useIntroBastidor(emitFinished: () => void) {
  const ready = ref<boolean>(false)
  let readyTimer: number | undefined
  let finishTimer: number | undefined

  onMounted(() => {
    const animationsOff = document.documentElement.dataset['anim'] === 'off'
    ready.value = animationsOff
    if (animationsOff) {
      finishTimer = window.setTimeout(emitFinished, 120)
      return
    }
    readyTimer = window.setTimeout(() => {
      ready.value = true
    }, 180)
    finishTimer = window.setTimeout(emitFinished, 2800)
  })

  onUnmounted(() => {
    if (readyTimer !== undefined) window.clearTimeout(readyTimer)
    if (finishTimer !== undefined) window.clearTimeout(finishTimer)
  })

  return { ready }
}
