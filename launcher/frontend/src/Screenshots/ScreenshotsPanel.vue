<template>
  <div class="shots-screen" role="dialog" aria-modal="true" aria-label="Capturas del juego">
    <!-- Barra superior de pantalla completa (no es un modal) -->
    <header class="shots-topbar">
      <div class="shots-heading">
        <UiButton variant="icon" aria-label="Volver al menú" @click="requestClose">
          <BackIcon :size="18" :stroke-width="2" aria-hidden="true" />
        </UiButton>
        <div class="shots-titles">
          <p class="shots-overline">Galería del juego</p>
          <h2 class="shots-title">Capturas</h2>
        </div>
        <span v-if="state === 'ready'" class="shots-count" role="status">
          {{ entries.length }} {{ entries.length === 1 ? 'captura' : 'capturas' }}
        </span>
      </div>
      <div class="shots-topbar-actions">
        <UiButton variant="icon" aria-label="Actualizar capturas" title="Actualizar" @click="refresh">
          <RefreshIcon :size="18" :stroke-width="2" aria-hidden="true" />
        </UiButton>
        <UiButton variant="icon" aria-label="Cerrar capturas" @click="requestClose">
          <XIcon :size="18" :stroke-width="2" aria-hidden="true" />
        </UiButton>
      </div>
    </header>

    <!-- Cargando: esqueleto con la forma de la rejilla -->
    <div v-if="state === 'loading'" class="shots-scroll">
      <div class="shots-page" role="status" aria-label="Cargando capturas">
        <div class="shots-toolbar" aria-hidden="true">
          <div class="shots-skel shots-skel-line" />
          <div class="shots-skel shots-skel-tools" />
        </div>
        <div class="shots-grid" aria-hidden="true">
          <div v-for="n in 8" :key="n" class="shots-skel-card">
            <div class="shots-skel shots-skel-thumb" />
            <div class="shots-skel shots-skel-text" />
            <div class="shots-skel shots-skel-text-short" />
          </div>
        </div>
      </div>
    </div>

    <!-- Error con reintento -->
    <div v-else-if="state === 'error'" class="shots-scroll">
      <div class="shots-feedback" role="alert">
        <p class="shots-hint">{{ errorMessage }}</p>
        <UiButton variant="ghost" @click="retry">Reintentar</UiButton>
      </div>
    </div>

    <!-- Pantalla completa: la galería compartida con filtros, rejilla,
         paginador y visor (el mismo bloque que usa cada instancia) -->
    <div v-else class="shots-scroll shots-view">
      <div class="shots-page">
        <ShotGallery
          :items="entries"
          subtitle="Tus momentos en Minecraft"
          empty-title="Aún no hay capturas."
          empty-hint="Pulsa F2 dentro de Minecraft para guardar tu primera captura."
          label="Capturas del juego"
        />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import BackIcon from '@animated-color-icons/lucide-vue/ChevronLeft.vue'
import XIcon from '@animated-color-icons/lucide-vue/X.vue'
import RefreshIcon from '@animated-color-icons/lucide-vue/RotateCcw.vue'
import { UiButton } from '@/Common/Components/Ui/Index'
import ShotGallery from './Components/ShotGallery/ShotGallery.vue'
import { useScreenshotsPanel } from './ScreenshotsPanel'

// Cableado mínimo: cierre hacia el menú y estado del panel.
const emit = defineEmits<{
  (event: 'close'): void
}>()
const { entries, state, errorMessage, refresh, retry } = useScreenshotsPanel(() => emit('close'))

// Cierra el panel.
function requestClose(): void {
  emit('close')
}
</script>
<style src="./Styles/ScreenshotsPanel.scss" scoped lang="scss"></style>