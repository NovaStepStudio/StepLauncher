<template>
  <ul v-if="games.length > 0" class="logs-processes" role="list">
    <li v-for="game in games" :key="game.id" class="logs-process">
      <button
        type="button"
        class="logs-process-main"
        :class="{ 'is-active': activeId === game.id }"
        :aria-pressed="activeId === game.id"
        @click="select(game.id)"
      >
        <span class="logs-process-title">{{ gameTitle(game) }}</span>
        <span class="logs-process-meta">
          <span class="logs-process-pid">PID {{ game.pid }}</span>
          <span class="logs-process-state">{{ gameStatus(game.status) }}</span>
          <span v-if="gameStart(game) !== ''" class="logs-process-time">
            {{ gameStart(game) }}
          </span>
        </span>
      </button>
      <span class="logs-process-stop">
        <UiButton
          variant="icon"
          :aria-label="`Forzar el cierre de ${gameTitle(game)}`"
          title="Forzar cierre"
          @click="forceStop(game.id)"
        >
          <PowerIcon :size="15" :stroke-width="2" aria-hidden="true" />
        </UiButton>
      </span>
    </li>
  </ul>
  <p v-else class="logs-empty">No hay partidas en marcha.</p>
</template>

<script setup lang="ts">
import PowerIcon from '@animated-color-icons/lucide-vue/Power.vue'
import { UiButton } from '@/Common/Components/Ui/Index'
import { useLogsProcesses, type LogsProcessesProps } from './LogsProcesses'

// Cableado mínimo: la lista, la selección y el cierre forzado.
defineProps<LogsProcessesProps>()

const emit = defineEmits<{
  (event: 'select', id: string): void
  (event: 'force-stop', id: string): void
}>()

const { gameTitle, gameStatus, gameStart, select, forceStop } = useLogsProcesses({
  select: (id: string) => emit('select', id),
  forceStop: (id: string) => emit('force-stop', id),
})
</script>
<style src="./Styles/LogsProcesses.scss" scoped lang="scss"></style>
