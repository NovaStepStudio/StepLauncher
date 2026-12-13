<template>
  <div v-if="pending" class="ui-confirm-overlay" @click.self="cancelConfirm">
    <section
      class="ui-confirm"
      role="alertdialog"
      aria-modal="true"
      :aria-label="pending.title"
      :aria-description="pending.message"
    >
      <h2 class="ui-confirm-title">{{ pending.title }}</h2>
      <p class="ui-confirm-message">{{ pending.message }}</p>
      <div class="ui-confirm-actions">
        <UiButton variant="ghost" autofocus @click="cancelConfirm">
          {{ pending.cancelLabel }}
        </UiButton>
        <UiButton :variant="pending.danger ? 'danger' : 'primary'" @click="acceptConfirm">
          {{ pending.confirmLabel }}
        </UiButton>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { onUnmounted, watch } from 'vue'
import UiButton from '@/Common/Components/Ui/UiButton/UiButton.vue'
import { popEscapeHandler, pushEscapeHandler } from '@/Common/Composables/Escape'
import { acceptConfirm, cancelConfirm, useUiConfirm } from './UiConfirm'

const { pending } = useUiConfirm()

// Escape cancela SOLO mientras hay una confirmación abierta: se apila encima
// del panel que haya debajo y se retira en cuanto se resuelve.
const onEscape = (): void => cancelConfirm()
watch(
  pending,
  (value) => {
    if (value !== null) pushEscapeHandler(onEscape)
    else popEscapeHandler(onEscape)
  },
  { immediate: true },
)
onUnmounted(() => popEscapeHandler(onEscape))
</script>
<style src="./Styles/UiConfirm.scss" scoped lang="scss"></style>
