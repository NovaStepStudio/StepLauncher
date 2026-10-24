<template>
  <div class="ui-notifs" :class="`is-${position}`" role="status" aria-live="polite">
    <TransitionGroup name="ui-notif">
      <article
        v-for="item in items"
        :key="item.id"
        class="ui-notifs-item"
        :class="[`is-${item.type}`, { 'is-paused': hoveredId === item.id }]"
        @click="dismissNotification(item.id)"
        @mouseenter="onEnter(item.id)"
        @mouseleave="onLeave(item.id)"
      >
        <span class="ui-notifs-badge" aria-hidden="true">
          <component
            :is="typeIcon(item.type)"
            class="ui-notifs-icon"
            :size="16"
            :stroke-width="2"
            aria-hidden="true"
          />
        </span>
        <div class="ui-notifs-text">
          <strong class="ui-notifs-title">{{ item.title }}</strong>
          <p v-if="item.message !== ''" class="ui-notifs-message">{{ item.message }}</p>
        </div>
        <button
          type="button"
          class="ui-notifs-close"
          aria-label="Cerrar aviso"
          @click.stop="dismissNotification(item.id)"
        >
          <XIcon :size="14" :stroke-width="2" aria-hidden="true" />
        </button>
        <span
          class="ui-notifs-life"
          :style="{ '--life': `${item.durationMs}ms` }"
          aria-hidden="true"
        />
      </article>
    </TransitionGroup>
  </div>
</template>

<script setup lang="ts">
import XIcon from '@animated-color-icons/lucide-vue/X.vue'
import SuccessIcon from '@animated-color-icons/lucide-vue/CheckCircle2.vue'
import InfoIcon from '@animated-color-icons/lucide-vue/Info.vue'
import WarningIcon from '@animated-color-icons/lucide-vue/TriangleAlert.vue'
import DangerIcon from '@animated-color-icons/lucide-vue/CircleX.vue'
import {
  pauseNotification,
  resumeNotification,
  useUiNotifications,
  type UiNotificationType,
} from './UiNotifications'

// Cableado mínimo: pila, posición de Apariencia, pausa y salida.
const { items, position, hoveredId, dismissNotification } = useUiNotifications()

// El cursor pausa la salida; al irse, reanuda con lo restante.
function onEnter(id: number): void {
  pauseNotification(id)
}

// Reanuda la salida con lo restante.
function onLeave(id: number): void {
  resumeNotification(id)
}

// Icono según el tipo de aviso.
function typeIcon(type: UiNotificationType) {
  if (type === 'success') {
    return SuccessIcon
  }
  if (type === 'warning') {
    return WarningIcon
  }
  if (type === 'danger') {
    return DangerIcon
  }
  return InfoIcon
}
</script>
<style src="./Styles/UiNotifications.scss" scoped lang="scss"></style>
