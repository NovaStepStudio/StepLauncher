<template>
  <section class="step-personalize">
    <StepHead :icon="meta.icon" :title="meta.title" :subtitle="meta.subtitle" />

    <!-- Aviso clave: no hay maqueta. Lo que hay detrás ES la vista previa. -->
    <p class="step-personalize-live">
      <EyeIcon :size="14" :stroke-width="2" aria-hidden="true" />
      Todo lo que toques aquí se ve detrás, en directo. No hay ejemplo: lo que
      ves a la izquierda es tu launcher.
    </p>

    <!-- Paletas predefinidas -->
    <div class="step-group">
      <p class="step-group-title">
        <PaletteIcon :size="14" :stroke-width="2" aria-hidden="true" />
        Paleta de colores
      </p>
      <div class="step-palettes" role="radiogroup" aria-label="Paleta de colores">
        <button
          v-for="(palette, index) in palettes"
          :key="palette.id"
          type="button"
          role="radio"
          class="step-palette"
          :class="{ 'is-active': isActive(palette) }"
          :aria-checked="isActive(palette)"
          :style="{ '--index': index }"
          @click="pick(palette)"
        >
          <span class="step-palette-dots" aria-hidden="true">
            <span
              v-for="color in palette.dots"
              :key="color"
              class="step-palette-dot"
              :style="{ background: color }"
            />
          </span>
          <span class="step-palette-name">{{ palette.name }}</span>
        </button>
      </div>
    </div>

    <!-- Color de acento suelto (el resto de tonos van en Ajustes) -->
    <div class="step-group">
      <p class="step-group-title">
        <WandIcon :size="14" :stroke-width="2" aria-hidden="true" />
        Color de acento
      </p>
      <UiColorInput
        :model-value="accent"
        label="Color de acento"
        :show-alpha="false"
        @update:model-value="previewAccent"
        @change="commitAccent"
      />
    </div>

    <!-- Movimiento y efectos -->
    <div class="step-group">
      <p class="step-group-title">
        <ZapIcon :size="14" :stroke-width="2" aria-hidden="true" />
        Movimiento y efectos
      </p>
      <div class="step-flags">
        <UiSwitch
          :model-value="animations"
          label="Animaciones de la interfaz"
          @update:model-value="setFlag('animations', $event)"
        />
        <UiSwitch
          :model-value="wave"
          label="Ola en los deslizadores"
          @update:model-value="setFlag('wave', $event)"
        />
        <UiSwitch
          :model-value="shadows"
          label="Sombras de los paneles"
          @update:model-value="setFlag('shadows', $event)"
        />
      </div>
      <UiSlider
        :model-value="animSpeed"
        label="Velocidad de animación"
        :min="0"
        :max="2"
        :step="0.25"
        unit="×"
        @update:model-value="previewSpeed"
        @change="commitSpeed"
      />
      <p class="step-group-hint">0 = instantáneo · 2 = doble de lento</p>
    </div>

    <!-- Botones de la interfaz: el editor oficial, aplicado en vivo -->
    <div class="step-group">
      <p class="step-group-title">
        <MouseIcon :size="14" :stroke-width="2" aria-hidden="true" />
        Botones de la interfaz
      </p>
      <p class="step-group-hint step-group-hint-top">
        Mueve, reordena o esconde los botones de las barras: el menú que ves
        detrás se reordena al instante.
      </p>
      <div class="step-menu-order">
        <UiMenuOrder />
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import EyeIcon from '@animated-color-icons/lucide-vue/Eye.vue'
import PaletteIcon from '@animated-color-icons/lucide-vue/Palette.vue'
import WandIcon from '@animated-color-icons/lucide-vue/Wand2.vue'
import ZapIcon from '@animated-color-icons/lucide-vue/Zap.vue'
import MouseIcon from '@animated-color-icons/lucide-vue/MousePointerClick.vue'
import { UiColorInput, UiMenuOrder, UiSlider, UiSwitch } from '@/Common/Components/Ui/Index'
import StepHead from '../StepHead/StepHead.vue'
import { useStepPersonalize } from './StepPersonalize'

// Cableado mínimo: paletas, preferencias vivas y los manejadores del paso.
const {
  meta,
  palettes,
  animations,
  wave,
  shadows,
  accent,
  animSpeed,
  isActive,
  pick,
  setFlag,
  previewAccent,
  commitAccent,
  previewSpeed,
  commitSpeed,
} = useStepPersonalize()
</script>
<style src="./Styles/StepPersonalize.scss" scoped lang="scss"></style>