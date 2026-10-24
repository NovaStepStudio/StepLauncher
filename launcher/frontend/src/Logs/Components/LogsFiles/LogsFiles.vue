<template>
  <ul v-if="files.length > 0" class="logs-files" role="list">
    <li v-for="file in files" :key="file.id">
      <button
        type="button"
        class="logs-file"
        :class="{ 'is-active': activeId === file.id }"
        :aria-pressed="activeId === file.id"
        @click="select(file.id)"
      >
        <span class="logs-file-title">
          {{ file.name }}
          <span v-if="showCurrent && file.current" class="logs-file-live">en vivo</span>
        </span>
        <span class="logs-file-meta">
          <span>{{ fileMeta(file) }}</span>
          <!-- El registro vivo todavía no tiene tamaño cerrado en disco. -->
          <span v-if="!(showCurrent && file.current)">{{ formatLogSize(file.size) }}</span>
        </span>
      </button>
    </li>
  </ul>
  <p v-else class="logs-empty">{{ emptyText }}</p>
</template>

<script setup lang="ts">
import { useLogsFiles, type LogsFilesProps } from './LogsFiles'
import { formatLogSize } from '@/Logs/Format'

// Cableado mínimo: la lista, la selección y el formato del tamaño.
defineProps<LogsFilesProps>()

const emit = defineEmits<{
  (event: 'select', id: string): void
}>()

const { fileMeta, select } = useLogsFiles({
  select: (id: string) => emit('select', id),
})
</script>
<style src="./Styles/LogsFiles.scss" scoped lang="scss"></style>
