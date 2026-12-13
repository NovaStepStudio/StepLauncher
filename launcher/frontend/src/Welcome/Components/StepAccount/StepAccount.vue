<template>
  <section class="step-account">
    <StepHead :icon="meta.icon" :title="meta.title" :subtitle="meta.subtitle" />

    <!-- Ya hay cuenta: se enseña cuál es y no se vuelve a preguntar -->
    <div v-if="hasAccount" class="step-account-done" role="status">
      <span class="step-account-done-mark" aria-hidden="true">
        <CheckIcon :size="18" :stroke-width="3" />
      </span>
      <div>
        <p class="step-account-done-title">Ya tienes cuenta: {{ accountName }}</p>
        <p class="step-account-done-text">
          {{ accountServer }} · ya está elegida. Puedes cambiarla cuando quieras
          desde el botón <strong>Cuenta</strong> del menú.
        </p>
      </div>
    </div>

    <!-- Sin cuenta: elección de clase y formulario de alta -->
    <template v-else>
      <!-- Las tres clases de cuenta -->
      <div class="step-account-kinds" role="radiogroup" aria-label="Clase de cuenta">
        <button
          v-for="(kind, index) in kinds"
          :key="kind.id"
          type="button"
          role="radio"
          class="step-account-kind"
          :class="{ 'is-active': formKind === kind.id }"
          :aria-checked="formKind === kind.id"
          :style="{ '--index': index }"
          @click="choose(kind.id)"
        >
          <span class="step-account-kind-icon" aria-hidden="true">
            <component :is="kind.icon" :size="17" :stroke-width="1.9" />
          </span>
          <span class="step-account-kind-text">
            <span class="step-account-kind-head">
              <strong>{{ kind.name }}</strong>
              <span v-if="kind.recommended" class="step-account-flag">Recomendado</span>
            </span>
            <span class="step-account-kind-desc">{{ kind.text }}</span>
          </span>
        </button>
      </div>

      <!-- La oficial también se puede crear desde la web -->
      <button v-if="formKind === 'steplauncher'" type="button" class="step-account-web" @click="openWebSignup">
        <GlobeIcon :size="15" :stroke-width="2" aria-hidden="true" />
        <span class="step-account-web-text">
          <strong>Crear la cuenta en la web</strong>
          <span class="step-account-web-url">{{ authUrl }}</span>
        </span>
        <ArrowIcon :size="15" :stroke-width="2" aria-hidden="true" />
      </button>

      <!-- El formulario oficial de alta (offline, StepLauncher o servidor propio) -->
      <div class="step-account-form">
        <AccountForm :kind="formKind" @done="onAccountDone" @cancel="onAccountCancel" />
      </div>
    </template>
  </section>
</template>

<script setup lang="ts">
import CheckIcon from '@animated-color-icons/lucide-vue/Check.vue'
import GlobeIcon from '@animated-color-icons/lucide-vue/Globe.vue'
import ArrowIcon from '@animated-color-icons/lucide-vue/ArrowRight.vue'
import AccountForm from '@/Accounts/Components/AccountForm/AccountForm.vue'
import StepHead from '../StepHead/StepHead.vue'
import { useStepAccount } from './StepAccount'

// Cableado mínimo: clases de cuenta, la ya elegida y el alta.
const emit = defineEmits<{
  (event: 'completed'): void
}>()
const {
  meta,
  kinds,
  formKind,
  authUrl,
  hasAccount,
  accountName,
  accountServer,
  choose,
  openWebSignup,
  onAccountDone,
  onAccountCancel,
} = useStepAccount(() => emit('completed'))
</script>
<style src="./Styles/StepAccount.scss" scoped lang="scss"></style>