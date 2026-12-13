<template>
  <div class="welcome" role="dialog" aria-modal="true" aria-label="Configuración inicial de StepLauncher">
    <!-- Panel translúcido: el menú real se sigue viendo detrás (rail lateral,
         tarjeta de cuenta y barra de lanzamiento quedan a la vista). -->
    <section class="welcome-panel" :class="{ 'is-leaving': leaving }">
      <!-- Cabecera: marca, nombre y contador de paso -->
      <header class="welcome-head">
        <span class="welcome-mark" aria-hidden="true">
          <SparklesIcon :size="20" :stroke-width="2" />
        </span>
        <div class="welcome-brand">
          <p class="welcome-overline">Configuración inicial</p>
          <h2 class="welcome-appname">StepLauncher</h2>
        </div>
        <span class="welcome-counter" role="status">
          Paso {{ stepIndex + 1 }} de {{ total }}
        </span>
      </header>

      <!-- Grafo de pasos: se puede saltar a los ya visitados -->
      <WelcomeSteps :current="stepIndex" :reachable="reachable" @select="goTo" />

      <!-- Cuerpo: solo el paso visible (la clave remonta y corre su entrada) -->
      <div class="welcome-body">
        <div :key="stepIndex" class="welcome-stage">
          <StepWelcome v-if="step.id === 'welcome'" />
          <StepIntro v-else-if="step.id === 'intro'" />
          <StepPersonalize v-else-if="step.id === 'personalize'" />
          <StepConfigure v-else-if="step.id === 'configure'" />
          <StepAccount v-else-if="step.id === 'account'" @completed="next" />
          <StepAlmost v-else-if="step.id === 'almost'" />
          <StepDone v-else-if="step.id === 'done'" @finish="finish" @jump="goToId" />
        </div>
      </div>

      <!-- Pie: saltar el recorrido y moverse entre pasos -->
      <footer class="welcome-foot">
        <UiButton variant="ghost" :disabled="leaving" @click="finish">Omitir</UiButton>
        <div class="welcome-nav">
          <UiButton variant="ghost" :disabled="isFirst || leaving" @click="back">
            <BackIcon :size="16" :stroke-width="2" aria-hidden="true" />
            Atrás
          </UiButton>
          <UiButton v-if="!isLast" variant="primary" :disabled="leaving" @click="next">
            Continuar
            <NextIcon :size="16" :stroke-width="2" aria-hidden="true" />
          </UiButton>
        </div>
      </footer>
    </section>
  </div>
</template>

<script setup lang="ts">
import SparklesIcon from '@animated-color-icons/lucide-vue/Sparkles.vue'
import BackIcon from '@animated-color-icons/lucide-vue/ChevronLeft.vue'
import NextIcon from '@animated-color-icons/lucide-vue/ChevronRight.vue'
import { UiButton } from '@/Common/Components/Ui/Index'
import WelcomeSteps from './Components/WelcomeSteps/WelcomeSteps.vue'
import StepWelcome from './Components/StepWelcome/StepWelcome.vue'
import StepIntro from './Components/StepIntro/StepIntro.vue'
import StepPersonalize from './Components/StepPersonalize/StepPersonalize.vue'
import StepConfigure from './Components/StepConfigure/StepConfigure.vue'
import StepAccount from './Components/StepAccount/StepAccount.vue'
import StepAlmost from './Components/StepAlmost/StepAlmost.vue'
import StepDone from './Components/StepDone/StepDone.vue'
import { useWelcome } from './Welcome'

// Cableado mínimo: paso visible y navegación del recorrido.
const emit = defineEmits<{
  (event: 'finished'): void
}>()
const { stepIndex, reachable, step, total, isFirst, isLast, leaving, goTo, goToId, next, back, finish } =
  useWelcome(() => emit('finished'))
</script>
<style src="./Styles/Welcome.scss" scoped lang="scss"></style>