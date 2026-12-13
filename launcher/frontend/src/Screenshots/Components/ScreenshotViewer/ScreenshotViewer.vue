<template>
  <div class="shot-viewer" role="dialog" aria-modal="true" aria-label="Visor de capturas">
    <div
      ref="stageRef"
      class="shot-viewer-stage"
      tabindex="0"
      :aria-label="current !== null ? `Captura ${index + 1} de ${items.length}: ${current.name}` : 'Visor de capturas'"
      @keydown="onStageKey"
      @wheel="onStageWheel"
    >
      <img
        v-if="fullUrl !== null"
        :key="current?.id ?? 'shot'"
        class="shot-viewer-image"
        :src="fullUrl"
        :alt="current?.name ?? 'Captura del juego'"
        :style="imageStyle"
        @load="onImageLoad"
      />
      <div v-else-if="fullLoading" class="shot-viewer-loading" role="status" aria-label="Cargando captura">
        <span class="shot-viewer-skel" aria-hidden="true" />
        <p class="shot-viewer-hint">Cargando captura…</p>
      </div>
      <div v-else-if="fullError" class="shot-viewer-feedback" role="alert">
        <p class="shot-viewer-hint">No se pudo leer esta captura.</p>
        <UiButton variant="ghost" @click="retryLoad">Reintentar</UiButton>
      </div>
    </div>

    <!-- Flechas laterales flotantes (navegación rápida) -->
    <div class="shot-viewer-side is-prev">
      <UiButton variant="icon" aria-label="Captura anterior" :disabled="!hasPrev" @click="$emit('navigate', index - 1)">
        <PrevIcon :size="20" :stroke-width="2" aria-hidden="true" />
      </UiButton>
    </div>
    <div class="shot-viewer-side is-next">
      <UiButton variant="icon" aria-label="Captura siguiente" :disabled="!hasNext" @click="$emit('navigate', index + 1)">
        <NextIcon :size="20" :stroke-width="2" aria-hidden="true" />
      </UiButton>
    </div>

    <!-- Ficha flotante superior (qué se está viendo + cerrar) -->
    <div class="shot-viewer-top">
      <div class="shot-viewer-info">
        <p class="shot-viewer-name">{{ current?.name ?? 'Captura' }}</p>
        <p v-if="current !== null" class="shot-viewer-meta" role="status">
          <template v-if="showMeta">
            {{ displayShotDate(current.time) }} · {{ formatShotSize(current.size) }} · {{ index + 1 }} de {{ items.length }}
          </template>
          <template v-else>{{ index + 1 }} de {{ items.length }}</template>
        </p>
      </div>
      <UiButton variant="icon" aria-label="Cerrar visor" @click="$emit('close')">
        <XIcon :size="18" :stroke-width="2" aria-hidden="true" />
      </UiButton>
    </div>

    <!-- Muelle flotante inferior (navegar + zoom + fondo) -->
    <div class="shot-viewer-dock" role="toolbar" aria-label="Controles del visor">
      <UiButton variant="icon" aria-label="Reducir zoom" :disabled="zoom <= minZoom" @click="zoomOut">
        <ZoomOutIcon :size="16" :stroke-width="2" aria-hidden="true" />
      </UiButton>
      <span class="shot-viewer-zoom-label" role="status">{{ zoomLabel }}</span>
      <UiButton variant="icon" aria-label="Ampliar zoom" :disabled="zoom >= maxZoom" @click="zoomIn">
        <ZoomInIcon :size="16" :stroke-width="2" aria-hidden="true" />
      </UiButton>
      <UiButton variant="icon" aria-label="Restablecer al 100 %" title="Restablecer al 100 %" @click="zoomFit">
        <FitIcon :size="16" :stroke-width="2" aria-hidden="true" />
      </UiButton>
      <span class="shot-viewer-sep" aria-hidden="true" />
      <UiButton v-if="allowBackground" variant="primary" :disabled="applying || current === null" @click="applyAsBackground">
        <WallpaperIcon :size="16" :stroke-width="2" aria-hidden="true" />
        {{ applying ? 'Aplicando…' : 'Aplicar como fondo' }}
      </UiButton>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import PrevIcon from '@animated-color-icons/lucide-vue/ChevronLeft.vue'
import NextIcon from '@animated-color-icons/lucide-vue/ChevronRight.vue'
import XIcon from '@animated-color-icons/lucide-vue/X.vue'
import ZoomInIcon from '@animated-color-icons/lucide-vue/ZoomIn.vue'
import ZoomOutIcon from '@animated-color-icons/lucide-vue/ZoomOut.vue'
import FitIcon from '@animated-color-icons/lucide-vue/Maximize.vue'
import WallpaperIcon from '@animated-color-icons/lucide-vue/Image.vue'
import { UiButton } from '@/Common/Components/Ui/Index'
import { SHOT_ZOOM_MAX, SHOT_ZOOM_MIN, useScreenshotViewer, type ScreenshotViewerProps } from './ScreenshotViewer'

// Cableado mínimo: imagen, zoom, navegación y fondo hacia el panel.
const props = withDefaults(defineProps<ScreenshotViewerProps>(), {
  showMeta: true,
  allowBackground: true,
})
const emit = defineEmits<{
  (event: 'close'): void
  (event: 'navigate', index: number): void
}>()
const {
  current,
  fullUrl,
  fullLoading,
  fullError,
  retryLoad,
  onImageLoad,
  zoom,
  zoomLabel,
  imageStyle,
  hasPrev,
  hasNext,
  zoomIn,
  zoomOut,
  zoomFit,
  onStageWheel,
  applying,
  applyAsBackground,
  loadCurrent,
  displayShotDate,
  formatShotSize,
} = useScreenshotViewer(props)
const minZoom = SHOT_ZOOM_MIN
const maxZoom = SHOT_ZOOM_MAX

// Escenario enfocable (las flechas y el zoom por teclado piden foco).
const stageRef = ref<HTMLElement | null>(null)

// Teclado del visor (Escape lo lleva la pila global del panel).
function onStageKey(event: KeyboardEvent): void {
  if (event.key === 'ArrowLeft' && hasPrev.value) {
    event.preventDefault()
    emit('navigate', props.index - 1)
  } else if (event.key === 'ArrowRight' && hasNext.value) {
    event.preventDefault()
    emit('navigate', props.index + 1)
  } else if (event.key === '+' || event.key === '=') {
    event.preventDefault()
    zoomIn()
  } else if (event.key === '-') {
    event.preventDefault()
    zoomOut()
  } else if (event.key === '0') {
    event.preventDefault()
    zoomFit()
  }
}

// Recarga la imagen al navegar (el índice lo mueve el panel).
watch(
  () => props.index,
  () => {
    void loadCurrent()
  },
)

onMounted(() => {
  void loadCurrent()
  stageRef.value?.focus({ preventScroll: true })
})
</script>
<style src="./Styles/ScreenshotViewer.scss" scoped lang="scss"></style>
