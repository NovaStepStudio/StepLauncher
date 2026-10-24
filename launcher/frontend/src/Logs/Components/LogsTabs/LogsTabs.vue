<template>
  <div class="logs-tabs" role="tablist" aria-label="Origen de los registros">
    <button
      type="button"
      role="tab"
      class="logs-tab"
      :class="{ 'is-active': tab === 'processes' }"
      :aria-selected="tab === 'processes'"
      @click="select('processes')"
    @keydown="onKeydown('processes', $event)"
    >
      <span>Procesos</span>
      <span v-if="runningCount > 0" class="logs-tab-badge">{{ runningCount }}</span>
    </button>
    <button
      type="button"
      role="tab"
      class="logs-tab"
      :class="{ 'is-active': tab === 'game' }"
      :aria-selected="tab === 'game'"
      @click="select('game')"
    @keydown="onKeydown('game', $event)"
    >
      <span>Logs del Juego</span>
      <span v-if="gameCount > 0" class="logs-tab-badge">{{ gameCount }}</span>
    </button>
    <button
      type="button"
      role="tab"
      class="logs-tab"
      :class="{ 'is-active': tab === 'launcher' }"
      :aria-selected="tab === 'launcher'"
      @click="select('launcher')"
    @keydown="onKeydown('launcher', $event)"
    >
      <span>Logs del Launcher</span>
      <span v-if="launcherCount > 0" class="logs-tab-badge">{{ launcherCount }}</span>
    </button>
  </div>
</template>

<script setup lang="ts">
import { useLogsTabs, type LogsTabsProps } from './LogsTabs'
import type { LogsTab } from '@/Logs/Types'

// Cableado mínimo: la pestaña activa y el cambio de pestaña.
const props = defineProps<LogsTabsProps>()

const emit = defineEmits<{
  (event: 'select', tab: LogsTab): void
}>()

const { select, onKeydown } = useLogsTabs(props, emit)
</script>
<style src="./Styles/LogsTabs.scss" scoped lang="scss"></style>
