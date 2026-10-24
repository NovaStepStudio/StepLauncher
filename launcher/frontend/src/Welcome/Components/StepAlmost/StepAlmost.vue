<template>
  <section class="step-almost">
    <StepHead :icon="meta.icon" :title="meta.title" :subtitle="meta.subtitle" />

    <!-- Extra 1: bajar una versión para tenerla lista -->
    <div class="step-card">
      <p class="step-card-title">
        <DownloadIcon :size="14" :stroke-width="2" aria-hidden="true" />
        Bajar una versión de Minecraft
      </p>
      <p class="step-card-text">
        Opcional. Puedes descargarla ahora o hacerlo luego desde
        <strong>Descargas</strong>; el launcher la trae con su Java.
      </p>

      <div v-if="busy !== null" class="step-almost-busy" role="status">
        <span class="step-almost-spinner" aria-hidden="true" />
        <span class="step-almost-busy-text">
          Descargando {{ busy.version }}… {{ busy.percent }} %
        </span>
      </div>
      <template v-else>
        <UiSelect
          :model-value="chosenVersion"
          label="Versión"
          :options="versionOptions"
          placeholder="Elegir versión…"
          @update:model-value="chosenVersion = $event"
        />
        <UiButton variant="primary" :disabled="chosenVersion === ''" @click="startVersionDownload">
          <DownloadIcon :size="15" :stroke-width="2" aria-hidden="true" />
          Descargarla
        </UiButton>
      </template>
    </div>

    <!-- Extra 2: una pista de música para el launcher -->
    <div class="step-card">
      <p class="step-card-title">
        <MusicIcon :size="14" :stroke-width="2" aria-hidden="true" />
        Música de fondo
      </p>
      <p class="step-card-text">
        Opcional. Elige una pista de tu disco y sonará en bucle mientras el
        launcher está abierto (el volumen se ajusta luego en Ajustes).
      </p>

      <p v-if="trackName !== ''" class="step-almost-track" role="status">
        <MusicIcon :size="14" :stroke-width="2" aria-hidden="true" />
        <span class="step-almost-track-name">{{ trackName }}</span>
        <UiButton variant="icon" aria-label="Quitar la música" title="Quitar la música" @click="removeTrack">
          <TrashIcon :size="15" :stroke-width="2" aria-hidden="true" />
        </UiButton>
      </p>

      <UiButton variant="ghost" :disabled="pickingTrack" @click="chooseTrack">
        <MusicIcon :size="15" :stroke-width="2" aria-hidden="true" />
        {{ trackName === '' ? (pickingTrack ? 'Abriendo…' : 'Elegir una pista') : 'Cambiar la pista' }}
      </UiButton>
    </div>

    <p class="step-almost-skip">
      <InfoIcon :size="14" :stroke-width="2" aria-hidden="true" />
      Los dos son opcionales: puedes seguir sin tocar nada.
    </p>
  </section>
</template>

<script setup lang="ts">
import DownloadIcon from '@animated-color-icons/lucide-vue/Download.vue'
import MusicIcon from '@animated-color-icons/lucide-vue/Music.vue'
import TrashIcon from '@animated-color-icons/lucide-vue/Trash2.vue'
import InfoIcon from '@animated-color-icons/lucide-vue/Info.vue'
import { UiButton, UiSelect } from '@/Common/Components/Ui/Index'
import StepHead from '../StepHead/StepHead.vue'
import { useStepAlmost } from './StepAlmost'

// Cableado mínimo: versión elegida, pista puesta y sus acciones.
const {
  meta,
  versionOptions,
  chosenVersion,
  busy,
  trackName,
  pickingTrack,
  startVersionDownload,
  chooseTrack,
  removeTrack,
} = useStepAlmost()
</script>
<style src="./Styles/StepAlmost.scss" scoped lang="scss"></style>