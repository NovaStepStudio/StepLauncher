<template>
  <div v-if="visible" class="download-widget" role="status" aria-label="Descarga en curso">
    <div class="download-widget-main">
      <p class="download-widget-title">{{ titleText }}</p>
      <div
        class="download-widget-bar"
        :class="{ 'is-busy': isBusy }"
        role="progressbar"
        :aria-valuenow="percent"
        aria-valuemin="0"
        aria-valuemax="100"
        :aria-label="titleText"
      >
        <div
          v-if="!isBusy"
          class="download-widget-fill"
          :style="{ width: `${percent}%` }"
        />
      </div>
      <p class="download-widget-meta">{{ metaText }}</p>
    </div>
    <div class="download-widget-actions">
      <UiButton variant="icon" aria-label="Ver descarga" title="Ver descarga" @click="view">
        <ViewIcon :size="16" :stroke-width="2" aria-hidden="true" />
      </UiButton>
      <UiButton
        v-if="canPause || canResume"
        variant="icon"
        :aria-label="canPause ? 'Pausar descarga' : 'Reanudar descarga'"
        :title="canPause ? 'Pausar descarga' : 'Reanudar descarga'"
        @click="togglePause"
      >
        <PauseIcon v-if="canPause" :size="16" :stroke-width="2" aria-hidden="true" />
        <PlayIcon v-else :size="16" :stroke-width="2" aria-hidden="true" />
      </UiButton>
      <UiButton variant="icon" aria-label="Cancelar descarga" title="Cancelar descarga" @click="cancel">
        <CancelIcon :size="16" :stroke-width="2" aria-hidden="true" />
      </UiButton>
    </div>
  </div>
</template>

<script setup lang="ts">
import ViewIcon from '@animated-color-icons/lucide-vue/ChevronRight.vue'
import PauseIcon from '@animated-color-icons/lucide-vue/Pause.vue'
import PlayIcon from '@animated-color-icons/lucide-vue/Play.vue'
import CancelIcon from '@animated-color-icons/lucide-vue/X.vue'
import { UiButton } from '@/Common/Components/Ui/Index'
import { useDownloadWidget } from './DownloadWidget'

// Cableado mínimo: descarga compartida y aviso para abrir el panel.
const emit = defineEmits<{
  (event: 'view', kind: 'game' | 'java'): void
}>()
const {
  visible,
  percent,
  isBusy,
  titleText,
  metaText,
  canPause,
  canResume,
  view,
  togglePause,
  cancel,
} = useDownloadWidget((kind) => emit('view', kind))
</script>
<style src="./Styles/DownloadWidget.scss" scoped lang="scss"></style>
