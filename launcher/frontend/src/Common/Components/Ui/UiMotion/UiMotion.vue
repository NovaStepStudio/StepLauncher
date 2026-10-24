<template>
  <div
    :ref="setRootRef"
    class="ui-motion"
    :class="{ 'is-visible': visible }"
    :style="{ '--index': index }"
  >
    <slot />
  </div>
</template>

<script setup lang="ts">
import { useUiMotion, type UiMotionProps } from './UiMotion'

// Cableado mínimo: índice de escalonado para la plantilla.
withDefaults(defineProps<UiMotionProps>(), {
  index: 0,
})
const { setRootRef, visible } = useUiMotion()
</script>
<style src="./Styles/UiMotion.scss" scoped lang="scss"></style>
