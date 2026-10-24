<template>
  <div class="ui-color">
    <!-- Fila compacta: etiqueta + muestra (solo la muestra abre el popup) -->
    <div :ref="setRowRef" class="ui-color-row">
      <span v-if="label" class="ui-color-label">{{ label }}</span>
      <button
        :ref="setSwatchRef"
        type="button"
        class="ui-color-swatch-btn"
        aria-haspopup="dialog"
        :aria-expanded="open"
        :aria-label="swatchLabel"
        :disabled="disabled"
        @click="toggleOpen"
      >
        <span class="ui-color-chip" :style="{ '--alpha-color': alphaCss }" aria-hidden="true" />
      </button>
    </div>
    <!-- Popup con el selector completo -->
    <div
      v-if="open"
      :ref="setPopRef"
      class="ui-color-pop"
      role="dialog"
      aria-label="Elegir color"
      :style="{ top: `${popTop}px`, left: `${popLeft}px` }"
    >
      <!-- Área de saturación y brillo pintada en canvas para el tono actual -->
      <div
        :ref="setAreaRef"
        class="ui-color-area"
        tabindex="0"
        role="slider"
        aria-label="Saturación y brillo"
        :aria-valuetext="hexText"
        @pointerdown="onAreaDown"
        @pointermove="onAreaMove"
        @keydown="onAreaKeys"
      >
        <canvas class="ui-color-area-canvas" :ref="setSvCanvasRef" aria-hidden="true" />
        <span
          class="ui-color-dot"
          aria-hidden="true"
          :style="{ left: `${dotLeft}%`, top: `${dotTop}%` }"
        />
      </div>
      <!-- Tono a todo ancho -->
      <div class="ui-color-striprow">
        <span class="ui-color-caption">Tono</span>
        <span class="ui-color-track">
          <canvas class="ui-color-strip" :ref="setHueCanvasRef" aria-hidden="true" />
          <input
            class="ui-color-input"
            type="range"
            min="0"
            max="360"
            step="1"
            :value="Math.round(hue)"
            :disabled="disabled"
            aria-label="Tono"
            @input="onHueInput"
          />
        </span>
      </div>
      <!-- Transparencia a todo ancho -->
      <div v-if="showAlpha" class="ui-color-striprow">
        <span class="ui-color-caption">Transparencia</span>
        <span class="ui-color-track ui-color-track-alpha">
          <canvas class="ui-color-strip" :ref="setAlphaCanvasRef" aria-hidden="true" />
          <input
            class="ui-color-input"
            type="range"
            min="0"
            max="100"
            step="1"
            :value="Math.round(alpha * 100)"
            :disabled="disabled"
            aria-label="Transparencia"
            @input="onAlphaInput"
          />
        </span>
      </div>
      <!-- HEX editable -->
      <input
        class="ui-color-hexinput"
        type="text"
        :value="hexText"
        :class="{ 'is-invalid': hexInvalid }"
        spellcheck="false"
        autocomplete="off"
        maxlength="9"
        placeholder="#e8eaf0"
        aria-label="Código hexadecimal del color"
        :disabled="disabled"
        @input="onHexInput"
      />
      <!-- Paleta rápida (hasta 10 muestras) -->
      <div v-if="swatches.length > 0" class="ui-color-palette" role="group" aria-label="Paleta">
        <button
          v-for="sample in swatches"
          :key="sample"
          type="button"
          class="ui-color-swatch"
          :class="{ 'is-current': sample.toLowerCase() === hexText.toLowerCase() }"
          :style="{ background: sample }"
          :aria-label="`Elegir ${sample}`"
          :aria-pressed="sample.toLowerCase() === hexText.toLowerCase()"
          :disabled="disabled"
          @click="pickSwatch(sample)"
        />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useUiColorInput, type UiColorInputProps } from './UiColorInput'

// Cableado mínimo: props + v-model para la plantilla.
const props = withDefaults(defineProps<UiColorInputProps>(), {
  label: '',
  palette: undefined,
  showAlpha: true,
  disabled: false,
})
const emit = defineEmits<{
  (event: 'update:modelValue', value: string): void
  (event: 'change', value: string): void
}>()
const {
  hue,
  alpha,
  hexText,
  hexInvalid,
  swatchLabel,
  open,
  popTop,
  popLeft,
  swatches,
  alphaCss,
  dotLeft,
  dotTop,
  setRowRef,
  setSwatchRef,
  setPopRef,
  setAreaRef,
  setSvCanvasRef,
  setHueCanvasRef,
  setAlphaCanvasRef,
  toggleOpen,
  onAreaDown,
  onAreaMove,
  onAreaKeys,
  onHueInput,
  onAlphaInput,
  onHexInput,
  pickSwatch,
} = useUiColorInput(props, emit)
</script>
<style src="./Styles/UiColorInput.scss" scoped lang="scss"></style>
