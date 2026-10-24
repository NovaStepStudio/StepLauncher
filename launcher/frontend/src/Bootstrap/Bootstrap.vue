<template>
  <div
    class="bootstrap"
    :class="{ 'is-leaving': phase === 'leaving' }"
  >
    <div class="bootstrap-panel">
      <!-- Escenario central: la intro siempre queda en el centro -->
      <div class="bootstrap-stage">
        <!-- Intro casino: logo + 12 bloques que bajan hasta STEPLAUNCHER -->
        <BootstrapIntro @finished="onIntroFinished" />
      </div>

      <!-- Zona inferior: el texto vive abajo para no mover las letras -->
      <!-- Reserva fija: mantiene el sitio aunque el texto flote más arriba -->
      <div class="bootstrap-feedback-spacer" aria-hidden="true" />
      <div class="bootstrap-feedback-zone">
        <!-- Feedback real: solo aparece tras la intro -->
        <div v-if="phase !== 'intro'" class="bootstrap-feedback">
          <div class="bootstrap-meta">
            <p class="bootstrap-status">{{ status }}</p>
            <p class="bootstrap-percent">{{ progress }} %</p>
          </div>
        </div>
        <p v-else class="bootstrap-hint">Cargando StepLauncher…</p>
      </div>
    </div>
    <!-- Barra pegada abajo del todo, a todo el ancho -->
    <div
      v-if="phase !== 'intro'"
      class="bootstrap-bar"
      role="progressbar"
      :aria-valuenow="progress"
      aria-valuemin="0"
      aria-valuemax="100"
      :aria-label="status"
    >
      <div class="bootstrap-fill" :style="{ width: `${progress}%` }" />
    </div>
  </div>
</template>

<script setup lang="ts">
import BootstrapIntro from './Components/BootstrapIntro/BootstrapIntro.vue'
import { useBootstrap } from './Bootstrap'

// Cableado mínimo: applied monta el menú detrás, done quita el panel.
const emit = defineEmits<{
  (event: 'applied'): void
  (event: 'done'): void
}>()
const { phase, status, progress, onIntroFinished } = useBootstrap(
  () => emit('done'),
  () => emit('applied'),
)
</script>
<style src="./Styles/Bootstrap.scss" scoped lang="scss"></style>
