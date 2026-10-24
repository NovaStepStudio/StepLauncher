<template>
  <!-- Cabecera común de cada paso: icono, título y línea de apoyo. -->
  <header class="step-head">
    <span class="step-head-icon" aria-hidden="true">
      <component :is="icon" :size="18" :stroke-width="2" />
    </span>
    <div class="step-head-text">
      <h3 class="step-head-title">{{ title }}</h3>
      <p class="step-head-subtitle">{{ subtitle }}</p>
    </div>
  </header>
</template>

<script setup lang="ts">
import { useStepHead, type StepHeadProps } from './StepHead'

// Cableado mínimo: icono, título y subtítulo para la plantilla.
const props = defineProps<StepHeadProps>()
const { icon, title, subtitle } = useStepHead(props)
</script>
<style src="./Styles/StepHead.scss" scoped lang="scss"></style>