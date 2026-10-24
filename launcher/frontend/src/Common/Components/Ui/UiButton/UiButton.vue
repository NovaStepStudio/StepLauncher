<template>
  <button :type="type" class="ui-button" :class="buttonClass" :disabled="disabled">
    <slot />
  </button>
</template>

<script setup lang="ts">
import { useUiButton, type UiButtonProps } from './UiButton'

// Cableado mínimo: variante visual para la plantilla.
const props = withDefaults(defineProps<UiButtonProps>(), {
  variant: 'ghost',
  type: 'button',
  disabled: false,
})
const { buttonClass } = useUiButton(props)
</script>
<style src="./Styles/UiButton.scss" scoped lang="scss"></style>
