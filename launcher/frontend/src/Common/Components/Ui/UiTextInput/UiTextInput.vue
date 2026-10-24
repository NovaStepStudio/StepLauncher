<template>
  <label class="ui-text">
    <span v-if="label" class="ui-text-label">{{ label }}</span>
    <span v-if="secret" class="ui-text-input-wrap">
      <input
        class="ui-text-input"
        :type="showSecret ? 'text' : 'password'"
        :value="modelValue"
        :placeholder="placeholder"
        :disabled="disabled"
        @input="onInput"
        @change="onChange"
      />
      <button
        type="button"
        class="ui-text-reveal"
        :aria-label="showSecret ? 'Ocultar contraseña' : 'Mostrar contraseña'"
        :title="showSecret ? 'Ocultar contraseña' : 'Mostrar contraseña'"
        :disabled="disabled"
        tabindex="-1"
        @click="toggleSecret"
      >
        <component :is="showSecret ? EyeOffIcon : EyeIcon" :size="16" :stroke-width="2" aria-hidden="true" />
      </button>
    </span>
    <input
      v-else
      class="ui-text-input"
      type="text"
      :value="modelValue"
      :placeholder="placeholder"
      :disabled="disabled"
      @input="onInput"
      @change="onChange"
    />
    <span v-if="hint" class="ui-text-hint">{{ hint }}</span>
  </label>
</template>

<script setup lang="ts">
import EyeIcon from '@animated-color-icons/lucide-vue/Eye.vue'
import EyeOffIcon from '@animated-color-icons/lucide-vue/EyeOff.vue'
import { useUiTextInput, type UiTextInputProps } from './UiTextInput'

// Cableado mínimo: props + v-model para la plantilla.
withDefaults(defineProps<UiTextInputProps>(), {
  label: '',
  placeholder: '',
  hint: '',
  secret: false,
  disabled: false,
})
const emit = defineEmits<{
  (event: 'update:modelValue', value: string): void
  (event: 'change', value: string): void
}>()
const { onInput, onChange, showSecret, toggleSecret } = useUiTextInput(emit)
</script>
<style src="./Styles/UiTextInput.scss" scoped lang="scss"></style>
