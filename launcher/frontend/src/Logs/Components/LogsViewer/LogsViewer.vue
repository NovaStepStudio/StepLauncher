<template>
  <div class="logs-viewer">
    <!-- Una línea por elemento para colorear según su severidad -->
    <pre
      v-if="lines.length > 0"
      :ref="setViewerRef"
      class="logs-viewer-text"
      role="log"
      aria-live="polite"
      aria-atomic="false"
      aria-label="Contenido del registro"
      tabindex="0"
      @scroll="onScroll"
    ><span
      v-for="(line, index) in lines"
      :key="index"
      class="logs-viewer-line"
      :class="lineClass(line)"
    >{{ line.text + '\n' }}</span></pre>
    <p v-else class="logs-viewer-empty" role="status">{{ emptyText }}</p>
  </div>
</template>

<script setup lang="ts">
import { useLogsViewer, type LogsViewerProps } from './LogsViewer'

// Cableado mínimo: las líneas, el autoscroll y el elemento en pantalla.
const props = defineProps<LogsViewerProps>()

const { setViewerRef, onScroll, lineClass } = useLogsViewer(props)
</script>
<style src="./Styles/LogsViewer.scss" scoped lang="scss"></style>
