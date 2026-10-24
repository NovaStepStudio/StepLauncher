<template>
  <section class="step-done">
    <!-- Remate: emblema que entra con un pop corto -->
    <div class="step-done-mark" aria-hidden="true">
      <CheckIcon :size="32" :stroke-width="2.4" />
    </div>

    <p class="step-done-eyebrow">Todo listo</p>
    <h4 class="step-done-title">¡Listo, a jugar!</h4>
    <p class="step-done-lead">
      Ya puedes usar StepLauncher. El botón <strong>Jugar</strong> de abajo abre
      Minecraft con la cuenta que elegiste, y todo lo que dejamos aquí puedes
      cambiarlo cuando quieras desde <strong>Ajustes</strong>.
    </p>

    <!-- Resumen: lo que se dejó hecho. Al pulsar salta a su apartado. -->
    <ul class="step-done-summary">
      <li v-for="(row, index) in summary" :key="row.step" :style="{ '--index': index }">
        <button type="button" class="step-done-row" @click="emit('jump', row.step)">
          <component :is="row.icon" :size="15" :stroke-width="2" aria-hidden="true" />
          <span class="step-done-row-text">
            <strong>{{ row.title }}</strong>
            <span>{{ row.detail }}</span>
          </span>
        </button>
      </li>
    </ul>

    <!-- Despedida: cierra la pantalla y entrega el launcher -->
    <UiButton variant="primary" class="step-done-cta" @click="emit('finish')">
      <PlayIcon :size="17" :stroke-width="2" aria-hidden="true" />
      Empezar a usar el launcher
    </UiButton>
  </section>
</template>

<script setup lang="ts">
import CheckIcon from '@animated-color-icons/lucide-vue/Check.vue'
import PlayIcon from '@animated-color-icons/lucide-vue/Play.vue'
import { UiButton } from '@/Common/Components/Ui/Index'
import { useStepDone } from './StepDone'

// Cableado mínimo: el resumen de lo configurado y la despedida.
const emit = defineEmits<{
  (event: 'finish'): void
  (event: 'jump', step: string): void
}>()
const { summary } = useStepDone()
</script>
<style src="./Styles/StepDone.scss" scoped lang="scss"></style>