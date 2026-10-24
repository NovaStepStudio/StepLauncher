<template>
  <section class="step-intro">
    <StepHead :icon="meta.icon" :title="meta.title" :subtitle="meta.subtitle" />

    <!-- Cuatro bloques: lo que hace el launcher por ti -->
    <div class="step-intro-grid">
      <article
        v-for="(card, index) in cards"
        :key="card.title"
        class="step-intro-card"
        :style="{ '--index': index }"
      >
        <span class="step-intro-icon" aria-hidden="true">
          <component :is="card.icon" :size="17" :stroke-width="1.9" />
        </span>
        <h5 class="step-intro-card-title">{{ card.title }}</h5>
        <p class="step-intro-card-text">{{ card.text }}</p>
      </article>
    </div>

    <p class="step-intro-note">
      <InfoIcon :size="14" :stroke-width="2" aria-hidden="true" />
      Todo esto ya lo trae instalado: no hace falta descargar nada para empezar.
    </p>
  </section>
</template>

<script setup lang="ts">
import InfoIcon from '@animated-color-icons/lucide-vue/Info.vue'
import StepHead from '../StepHead/StepHead.vue'
import { useStepIntro } from './StepIntro'

// Cableado mínimo: cabecera del paso y las cuatro tarjetas.
const { meta, cards } = useStepIntro()
</script>
<style src="./Styles/StepIntro.scss" scoped lang="scss"></style>