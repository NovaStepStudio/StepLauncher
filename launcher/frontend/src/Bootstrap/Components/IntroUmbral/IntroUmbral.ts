// Lógica de la intro Umbral: dos paneles se abren y dejan ver step.
import { onMounted, onUnmounted, ref } from 'vue'

export function useIntroUmbral(emitFinished: () => void) {
  const open = ref<boolean>(false)
  let openTimer: number | undefined
  let finishTimer: number | undefined

  onMounted(() => {
    const animationsOff = document.documentElement.dataset['anim'] === 'off'
    open.value = animationsOff
    if (animationsOff) {
      finishTimer = window.setTimeout(emitFinished, 120)
      return
    }
    openTimer = window.setTimeout(() => {
      open.value = true
    }, 200)
    finishTimer = window.setTimeout(emitFinished, 2600)
  })

  onUnmounted(() => {
    if (openTimer !== undefined) window.clearTimeout(openTimer)
    if (finishTimer !== undefined) window.clearTimeout(finishTimer)
  })

  return { open }
}
