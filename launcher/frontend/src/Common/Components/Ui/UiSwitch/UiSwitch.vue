<template>
  <button
    type="button"
    class="ui-switch"
    role="switch"
    :aria-checked="modelValue"
    :aria-label="label"
    :disabled="disabled"
    @click="toggle"
  >
    <span class="ui-switch-track" aria-hidden="true">
      <span class="ui-switch-knob" />
    </span>
    <span v-if="label" class="ui-switch-label">{{ label }}</span>
  </button>
</template>

<script setup lang="ts">
import { useUiSwitch, type UiSwitchProps } from './UiSwitch'

// Cableado mínimo: props + v-model para la plantilla.
const props = withDefaults(defineProps<UiSwitchProps>(), {
  label: '',
  disabled: false,
})
const emit = defineEmits<{
  (event: 'update:modelValue', value: boolean): void
}>()
const { toggle } = useUiSwitch(props, emit)
</script>
<style src="./Styles/UiSwitch.scss" scoped lang="scss"></style>
