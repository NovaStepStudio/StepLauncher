<template>
  <div class="ui-select">
    <span v-if="label" class="ui-select-label">{{ label }}</span>
    <div class="ui-select-box">
      <button
        :ref="setButtonRef"
        type="button"
        class="ui-select-button al-icon-wrapper"
        :disabled="disabled"
        @click="toggle"
      >
        <span class="ui-select-current">{{ selectedLabel }}</span>
        <component
          :is="ChevronIcon"
          class="ui-select-chevron"
          :class="{ 'is-open': open }"
          :size="16"
          :stroke-width="2"
          aria-hidden="true"
        />
      </button>
      <Teleport to="body">
        <button
          v-if="open"
          type="button"
          class="ui-select-backdrop"
          aria-hidden="true"
          tabindex="-1"
          @click="close"
        />
        <ul v-if="open" :ref="setListRef" class="ui-select-list" :style="listStyle" role="listbox">
          <li v-for="option in options" :key="option.value" role="option">
            <button
              type="button"
              class="ui-select-option"
              :class="{ 'is-selected': isSelected(option.value) }"
              @click="choose(option.value)"
            >
              {{ option.label }}
            </button>
          </li>
        </ul>
      </Teleport>
    </div>
  </div>
</template>

<script setup lang="ts">
import ChevronDown from '@animated-color-icons/lucide-vue/ChevronDown.vue'
import { useUiSelect, type UiSelectProps } from './UiSelect'

// Cableado mínimo: props + v-model para la plantilla.
const props = withDefaults(defineProps<UiSelectProps>(), {
  label: '',
  placeholder: 'Elegir…',
  disabled: false,
})
const emit = defineEmits<{
  (event: 'update:modelValue', value: string): void
}>()
const { open, setButtonRef, setListRef, listStyle, selectedLabel, toggle, close, choose, isSelected } =
  useUiSelect(props, emit)
const ChevronIcon = ChevronDown
</script>
<style src="./Styles/UiSelect.scss" scoped lang="scss"></style>
