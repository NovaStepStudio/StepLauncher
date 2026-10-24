<template>
  <!-- Grafo de pasos: puntos numerados unidos por una línea. Solo se puede
       saltar a los pasos ya visitados; el resto se recorre con Continuar. -->
  <nav class="welcome-steps" aria-label="Pasos de la configuración inicial">
    <ol class="welcome-steps-track">
      <li v-for="(entry, index) in steps" :key="entry.id" class="welcome-steps-item">
        <button
          type="button"
          class="welcome-steps-dot"
          :class="{
            'is-active': index === current,
            'is-done': index < current,
            'is-locked': !isReachable(index),
          }"
          :disabled="!isReachable(index)"
          :aria-current="index === current ? 'step' : undefined"
          :title="entry.title"
          :aria-label="`Paso ${index + 1}: ${entry.title}`"
          @click="select(index)"
        >
          <CheckIcon v-if="index < current" :size="12" :stroke-width="3" aria-hidden="true" />
          <span v-else>{{ index + 1 }}</span>
        </button>
        <span class="welcome-steps-label" :class="{ 'is-active': index === current }">
          {{ entry.short }}
        </span>
      </li>
    </ol>
  </nav>
</template>

<script setup lang="ts">
import CheckIcon from '@animated-color-icons/lucide-vue/Check.vue'
import { useWelcomeSteps, type WelcomeStepsProps } from './WelcomeSteps'

// Cableado mínimo: puntos y salto de paso para la plantilla.
const props = defineProps<WelcomeStepsProps>()
const emit = defineEmits<{
  (event: 'select', index: number): void
}>()
const { steps, isReachable, select } = useWelcomeSteps(props, (index) => emit('select', index))
</script>
<style src="./Styles/WelcomeSteps.scss" scoped lang="scss"></style>