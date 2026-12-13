// Lógica de la intro Cénit: una línea se dibuja y STEP sube con ella.
import { onMounted, onUnmounted, ref } from 'vue'

export function useIntroCenit(emitFinished: () => void) {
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
    }, 160)
    finishTimer = window.setTimeout(emitFinished, 2500)
  })

  onUnmounted(() => {
    if (readyTimer !== undefined) window.clearTimeout(readyTimer)
    if (finishTimer !== undefined) window.clearTimeout(finishTimer)
  })

  return { ready }
}
