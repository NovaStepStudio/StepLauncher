// Lógica de la intro Sintonía: un dial con 24 graduaciones y una aguja que
// gira hasta su marca. Sin bucles infinitos: una sola secuencia por montaje.
import { onMounted, onUnmounted, ref } from 'vue'

const TICK_COUNT = 24

export function useIntroSintonia(emitFinished: () => void) {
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
    finishTimer = window.setTimeout(emitFinished, 2600)
  })

  onUnmounted(() => {
    if (readyTimer !== undefined) window.clearTimeout(readyTimer)
    if (finishTimer !== undefined) window.clearTimeout(finishTimer)
  })

  return {
    ready,
    ticks: Array.from({ length: TICK_COUNT }, (_, index) => index + 1),
  }
}
