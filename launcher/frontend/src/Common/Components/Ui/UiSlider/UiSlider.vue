<template>
  <div class="ui-slider">
    <div class="ui-slider-head">
      <span v-if="label" class="ui-slider-label">{{ label }}</span>
      <span class="ui-slider-value">{{ displayValue }}</span>
    </div>
    <div
      :ref="setTrackRef"
      class="ui-slider-wave-track"
      :class="{ 'is-flowing': isFlowing }"
      :style="{ '--fill': `${fillPercent}%` }"
    >
      <!-- Línea base recta (parte sin rellenar) -->
      <div class="ui-slider-wave-base" aria-hidden="true" />
      <!-- Puntitos en cada paso (solo si son contados) -->
      <div v-if="tickPercents !== null" class="ui-slider-ticks" aria-hidden="true">
        <span
          v-for="(tick, tickIndex) in tickPercents"
          :key="tickIndex"
          class="ui-slider-tick"
          :style="{ left: `${tick}%` }"
        />
      </div>
      <!-- La línea es la ola procedural: se pinta en el canvas, nunca se estira.
        Nace recta a la izquierda y muere recta en el cabezal (línea → punto). -->
      <div class="ui-slider-wave-fill" aria-hidden="true">
        <canvas class="ui-slider-wave-canvas" :ref="setCanvasRef" />
      </div>
      <input
        class="ui-slider-input"
        type="range"
        :value="modelValue"
        :min="minValue"
        :max="maxValue"
        :step="step"
        :disabled="disabled"
        @input="onInput"
        @change="onChange"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { useUiSlider, type UiSliderProps } from './UiSlider'

// Cableado mínimo: props + v-model para la plantilla.
const props = withDefaults(defineProps<UiSliderProps>(), {
  label: '',
  min: 0,
  max: 100,
  step: 1,
  unit: '',
  disabled: false,
})
const emit = defineEmits<{
  (event: 'update:modelValue', value: number): void
  (event: 'change', value: number): void
}>()
const {
  minValue,
  maxValue,
  fillPercent,
  tickPercents,
  isFlowing,
  setTrackRef,
  setCanvasRef,
  displayValue,
  onInput,
  onChange,
} = useUiSlider(props, emit)
</script>
<style src="./Styles/UiSlider.scss" scoped lang="scss"></style>
