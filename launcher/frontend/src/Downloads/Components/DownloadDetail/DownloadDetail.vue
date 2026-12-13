<template>
  <div class="download-detail">
    <div class="detail-scroll">
      <!-- Cabecera: icono + título y detalle según estado + chip único -->
      <UiMotion :index="0">
        <div class="detail-head">
          <img
            class="detail-head-icon"
            :src="installIcon"
            alt=""
            draggable="false"
          />
          <div class="detail-title">
            <strong>{{ headTitle }}</strong>
            <span class="detail-meta">{{ headMeta }}</span>
          </div>
          <span class="detail-state" :data-state="headStateKey">
            <span
              v-if="headStateKey === 'downloading' || headStateKey === 'verifying' || headStateKey === 'redownloading'"
              class="detail-dot is-live"
              aria-hidden="true"
            />
            {{ headStateLabel }}
          </span>
        </div>
      </UiMotion>

      <!-- Fases con transición (la key la re-dispara al cambiar) -->
      <div class="detail-phase" :key="phaseKey">
      <!-- Verificando: progreso a la izquierda, card en vivo a la derecha -->
      <UiMotion v-if="download.state === 'verifying'" :index="1">
        <div class="detail-verify">
          <p class="detail-verify-title">Verificando archivos<span class="detail-verify-dots" aria-hidden="true" /></p>
          <div class="detail-verify-grid">
            <div
              class="detail-mini-ring"
              role="progressbar"
              :aria-valuenow="Math.round(download.verifyPercent)"
              aria-valuemin="0"
              aria-valuemax="100"
              aria-label="Verificación de archivos"
            >
              <svg class="detail-ring-svg" viewBox="0 0 120 120" aria-hidden="true">
                <circle class="detail-ring-track" cx="60" cy="60" r="52" />
                <circle
                  class="detail-ring-fill"
                  cx="60"
                  cy="60"
                  r="52"
                  :stroke-dasharray="ringCircumference"
                  :stroke-dashoffset="verifyRingOffset"
                />
              </svg>
              <p class="detail-ring-center">
                <strong>{{ Math.round(download.verifyPercent) }}<span>%</span></strong>
              </p>
            </div>
            <div class="detail-verify-card">
              <p class="detail-verify-line is-current">
                {{ download.verifyCurrent !== '' ? download.verifyCurrent : '…' }}
              </p>
              <p v-for="(line, index) in download.log.slice(-2)" :key="index" class="detail-verify-line">
                {{ line }}
              </p>
              <p class="detail-verify-meta">
                Verificados {{ download.verifiedFiles }} de {{ download.filesDownloaded }}
              </p>
              <div class="detail-verify-bar" aria-hidden="true">
                <div class="detail-verify-fill" :style="{ width: `${download.verifyPercent}%` }" />
              </div>
            </div>
          </div>
        </div>
      </UiMotion>

      <!-- Modloader: consola propia (registro en vivo, sin anillos ni barras) -->
      <UiMotion v-else-if="isLoaderActive" :index="1">
        <div class="detail-console">
          <p class="detail-console-status">{{ loaderStatusText }}</p>
          <div
            :ref="setLoaderLogBox"
            class="detail-log detail-console-log"
            aria-label="Registro del instalador"
          >
            <p
              v-if="loaderLogLines.length === 0"
              class="detail-verify-line is-current"
            >
              {{ loaderStatusText }}
            </p>
            <p
              v-for="(line, index) in loaderLogLines"
              :key="index"
              class="detail-verify-line"
              :class="{ 'is-current': index === loaderLogLines.length - 1 }"
            >
              {{ line }}
            </p>
          </div>
        </div>
      </UiMotion>

      <!-- Terminado: versión lista, opciones y datos técnicos plegables -->
      <template v-else-if="download.state === 'completed'">
        <UiMotion :index="1">
          <div class="detail-done">
            <div class="detail-ring is-done" aria-hidden="true">
              <svg class="detail-ring-svg" viewBox="0 0 120 120">
                <circle class="detail-ring-track" cx="60" cy="60" r="52" />
                <circle
                  class="detail-ring-fill"
                  cx="60"
                  cy="60"
                  r="52"
                  :stroke-dasharray="ringCircumference"
                  :stroke-dashoffset="0"
                />
              </svg>
              <p class="detail-ring-center">
                <CheckIcon
                  class="detail-check"
                  :size="34"
                  :stroke-width="3"
                  aria-hidden="true"
                />
              </p>
            </div>
            <p class="detail-done-version">{{ download.version }}</p>
            <p class="detail-summary">Descarga completa · {{ download.loader }}</p>
            <div class="detail-stats is-done">
              <div class="detail-stat" data-enter style="--index: 0">
                <strong>{{ formatMb(download.mbTotal) }}</strong>
                <span>Tamaño</span>
              </div>
              <div class="detail-stat" data-enter style="--index: 1">
                <strong>{{ download.filesDownloaded }}/{{ download.filesTotal }}</strong>
                <span>Archivos</span>
              </div>
              <div class="detail-stat" data-enter style="--index: 2">
                <strong>{{ verifiedFactText }}</strong>
                <span>Verificados</span>
              </div>
              <div class="detail-stat" data-enter style="--index: 3">
                <strong>{{ durationText }}</strong>
                <span>Duración</span>
              </div>
            </div>
            <div class="detail-done-options">
              <UiButton variant="primary" data-enter style="--index: 0" @click="$emit('play')">
                <PlayIcon :size="16" :stroke-width="2" aria-hidden="true" />
                Iniciar versión
              </UiButton>
              <UiButton variant="ghost" data-enter style="--index: 1" @click="$emit('reinstall')">
                <DownloadIcon :size="16" :stroke-width="2" aria-hidden="true" />
                Reinstalar
              </UiButton>
              <UiButton variant="ghost" data-enter style="--index: 2" @click="$emit('back')">
                <BackIcon :size="16" :stroke-width="2" aria-hidden="true" />
                Volver atrás
              </UiButton>
            </div>
          </div>
        </UiMotion>
        <UiButton
          variant="ghost"
          class="detail-toggle"
          :aria-expanded="showDetails"
          @click="toggleDetails"
        >
          <ChevronIcon
            :size="16"
            :stroke-width="2"
            aria-hidden="true"
            class="detail-toggle-icon"
            :class="{ 'is-open': showDetails }"
          />
          {{ showDetails ? 'Ocultar datos técnicos' : 'Ver datos técnicos' }}
        </UiButton>
        <UiMotion v-if="showDetails" :index="2">
          <ul class="detail-facts">
            <li class="detail-fact" data-enter style="--index: 0">
              <span>Tamaño total</span>
              <strong>{{ formatMb(download.mbTotal) }}</strong>
            </li>
            <li class="detail-fact" data-enter style="--index: 1">
              <span>Descargado</span>
              <strong>{{ formatMb(download.mbDownloaded) }}</strong>
            </li>
            <li class="detail-fact" data-enter style="--index: 2">
              <span>Archivos descargados</span>
              <strong>{{ download.filesDownloaded }}/{{ download.filesTotal }}</strong>
            </li>
            <li class="detail-fact" data-enter style="--index: 3">
              <span>Reutilizados (ya existían)</span>
              <strong>{{ download.filesExisting }}</strong>
            </li>
            <li class="detail-fact" data-enter style="--index: 4">
              <span>No se pudieron descargar</span>
              <strong>{{ download.failedFiles }}</strong>
            </li>
            <li class="detail-fact" data-enter style="--index: 5">
              <span>Verificados</span>
              <strong>{{ verifiedFactText }}</strong>
            </li>
            <li class="detail-fact" data-enter style="--index: 6">
              <span>Duración</span>
              <strong>{{ durationText }}</strong>
            </li>
            <li class="detail-fact" data-enter style="--index: 7">
              <span>Velocidad media</span>
              <strong>{{ avgSpeedText }}</strong>
            </li>
            <li class="detail-fact" data-enter style="--index: 8">
              <span>Origen</span>
              <strong>{{ originText }}</strong>
            </li>
            <li v-if="download.loaderInstall !== null" class="detail-fact" data-enter style="--index: 9">
              <span>Modloader</span>
              <strong>{{ loaderFactText }}</strong>
            </li>
          </ul>
        </UiMotion>
      </template>

      <!-- Descarga en curso: círculo a la izquierda, datos a la derecha -->
      <template v-else>
        <UiMotion :index="1">
          <div class="detail-main">
            <div
              class="detail-ring"
              role="progressbar"
              :aria-valuenow="roundedPercent"
              aria-valuemin="0"
              aria-valuemax="100"
              :aria-label="`Descarga de ${download.version}`"
            >
              <svg class="detail-ring-svg" viewBox="0 0 120 120" aria-hidden="true">
                <circle class="detail-ring-track" cx="60" cy="60" r="52" />
                <circle
                  class="detail-ring-fill"
                  cx="60"
                  cy="60"
                  r="52"
                  :stroke-dasharray="ringCircumference"
                  :stroke-dashoffset="ringOffset"
                />
              </svg>
              <p class="detail-ring-center">
                <strong>{{ roundedPercent }}<span>%</span></strong>
              </p>
            </div>
            <div class="detail-side">
              <p class="detail-summary">
                Descargado {{ formatMb(download.mbDownloaded) }} de {{ formatMb(download.mbTotal) }}
                · {{ speedText }}
                <span v-if="download.state === 'downloading'">· {{ etaText(download) }}</span>
              </p>
              <div class="detail-stats">
                <div class="detail-stat" data-enter style="--index: 0">
                  <strong>{{ download.filesDownloaded }}/{{ download.filesTotal }}</strong>
                  <span>Archivos</span>
                </div>
                <div class="detail-stat" data-enter style="--index: 1">
                  <strong>{{ formatMb(download.mbDownloaded) }}/{{ formatMb(download.mbTotal) }}</strong>
                  <span>Megabytes</span>
                </div>
                <div class="detail-stat" data-enter style="--index: 2">
                  <strong>{{ download.queuedCount }}</strong>
                  <span>En cola</span>
                </div>
                <div class="detail-stat" data-enter style="--index: 3">
                  <strong>{{ speedText }}</strong>
                  <span>Velocidad</span>
                </div>
              </div>
              <div class="detail-compact">
                <p class="detail-section-title">
                  Progreso por elemento
                  <span class="detail-section-count">
                    {{ completedSections }}/{{ download.sectionsTotal }}
                  </span>
                </p>
                <ul v-if="download.sections.length > 0" class="detail-compact-list">
                  <li
                    v-for="(section, index) in download.sections"
                    :key="section.name"
                    class="detail-compact-row"
                    data-enter
                    :style="{ '--index': Math.min(index, 6) }"
                  >
                    <span
                      class="detail-compact-dot"
                      :class="{ 'is-done': sectionPercent(section) >= 100 }"
                      aria-hidden="true"
                    />
                    <span class="detail-compact-name">{{ sectionLabel(section.name) }}</span>
                    <span class="detail-compact-pct">{{ sectionPercent(section) }} %</span>
                  </li>
                </ul>
                <p v-else class="detail-empty">Preparando elementos…</p>
              </div>
            </div>
          </div>
        </UiMotion>

        <UiButton
          variant="ghost"
          class="detail-toggle"
          :aria-expanded="showDetails"
          @click="toggleDetails"
        >
          <ChevronIcon
            :size="16"
            :stroke-width="2"
            aria-hidden="true"
            class="detail-toggle-icon"
            :class="{ 'is-open': showDetails }"
          />
          {{ showDetails ? 'Ocultar detalles' : 'Mostrar detalles' }}
        </UiButton>

        <template v-if="showDetails">
          <!-- Archivo bajándose ahora -->
          <UiMotion :index="2">
            <section class="detail-block" aria-label="Descargando ahora">
              <p class="detail-section-title">Descargando</p>
              <div class="detail-current">
                <p class="detail-file-name">{{ currentFileLabel }}</p>
                <div
                  class="detail-file-bar"
                  role="progressbar"
                  :aria-valuenow="currentFilePercent"
                  aria-valuemin="0"
                  aria-valuemax="100"
                  :aria-label="currentFileLabel"
                >
                  <div class="detail-file-fill" :style="{ width: `${currentFilePercent}%` }" />
                </div>
                <p class="detail-current-meta">
                  <span>{{ currentSectionLabel }}</span>
                  <span>{{ currentFilePercent }} %</span>
                </p>
              </div>
            </section>
          </UiMotion>

          <!-- Progreso completo por elemento -->
          <UiMotion :index="3">
            <section class="detail-block" aria-label="Detalle por elemento">
              <p class="detail-section-title">
                Detalle por elemento
                <span class="detail-section-count">
                  {{ completedSections }}/{{ download.sectionsTotal }}
                </span>
              </p>
              <ul v-if="download.sections.length > 0" class="detail-sections">
                <li v-for="section in download.sections" :key="section.name" class="detail-section">
                  <div class="detail-section-top">
                    <span class="detail-section-name">{{ sectionLabel(section.name) }}</span>
                    <span class="detail-section-pct">{{ sectionPercent(section) }} %</span>
                  </div>
                  <div
                    class="detail-file-bar"
                    role="progressbar"
                    :aria-valuenow="sectionPercent(section)"
                    aria-valuemin="0"
                    aria-valuemax="100"
                    :aria-label="sectionLabel(section.name)"
                  >
                    <div class="detail-file-fill" :style="{ width: `${sectionPercent(section)}%` }" />
                  </div>
                  <p class="detail-section-meta">
                    {{ section.doneFiles }}/{{ section.totalFiles }} archivos
                    · {{ formatMb(section.mbDownloaded) }}/{{ formatMb(section.mbTotal) }}
                  </p>
                </li>
              </ul>
              <p v-else class="detail-empty">Preparando elementos de la descarga…</p>
            </section>
          </UiMotion>

          <!-- Cola de mensajes del backend -->
          <UiMotion v-if="download.log.length > 0" :index="4">
            <div class="detail-log">
              <p v-for="(line, index) in download.log.slice(-8)" :key="index">{{ line }}</p>
            </div>
          </UiMotion>
        </template>
      </template>
      </div>
    </div>

    <!-- Acciones fijadas al pie según el estado (el paso del modloader
         no se puede pausar ni cancelar desde el backend) -->
    <div
      v-if="(download.state === 'downloading' || download.state === 'paused' || download.state === 'cancelled' || download.state === 'error') && !isLoaderActive"
      class="detail-actions"
    >
      <UiButton
        v-if="download.state === 'downloading'"
        variant="primary"
        @click="$emit('pause')"
      >
        <PauseIcon :size="16" :stroke-width="2" aria-hidden="true" />
        Pausar
      </UiButton>
      <UiButton
        v-if="download.state === 'paused'"
        variant="primary"
        @click="$emit('resume')"
      >
        <PlayIcon :size="16" :stroke-width="2" aria-hidden="true" />
        Reanudar
      </UiButton>
      <UiButton
        v-if="download.state === 'downloading' || download.state === 'paused'"
        variant="danger"
        @click="$emit('cancel')"
      >
        <CancelIcon :size="16" :stroke-width="2" aria-hidden="true" />
        Cancelar
      </UiButton>
      <UiButton
        v-if="download.state === 'cancelled' || download.state === 'error'"
        variant="primary"
        @click="$emit('start')"
      >
        <DownloadIcon :size="16" :stroke-width="2" aria-hidden="true" />
        Reintentar
      </UiButton>
    </div>
  </div>
</template>

<script setup lang="ts">
import BackIcon from '@animated-color-icons/lucide-vue/ChevronLeft.vue'
import CheckIcon from '@animated-color-icons/lucide-vue/Check.vue'
import DownloadIcon from '@animated-color-icons/lucide-vue/Download.vue'
import PauseIcon from '@animated-color-icons/lucide-vue/Pause.vue'
import PlayIcon from '@animated-color-icons/lucide-vue/Play.vue'
import CancelIcon from '@animated-color-icons/lucide-vue/X.vue'
import ChevronIcon from '@animated-color-icons/lucide-vue/ChevronDown.vue'
import { UiButton, UiMotion } from '@/Common/Components/Ui/Index'
import { useDownloadDetail, type DownloadDetailProps } from './DownloadDetail'

// Cableado mínimo: datos, anillo de progreso y textos del dominio.
const props = defineProps<DownloadDetailProps>()
defineEmits<{
  (event: 'start'): void
  (event: 'reinstall'): void
  (event: 'pause'): void
  (event: 'resume'): void
  (event: 'cancel'): void
  (event: 'play'): void
  (event: 'back'): void
}>()
const {
  etaText,
  formatMb,
  sectionLabel,
  sectionPercent,
  showDetails,
  toggleDetails,
  installIcon,
  headTitle,
  headMeta,
  phaseKey,
  isLoaderActive,
  headStateLabel,
  headStateKey,
  loaderStatusText,
  loaderLogLines,
  setLoaderLogBox,
  loaderFactText,
  roundedPercent,
  ringCircumference,
  ringOffset,
  verifyRingOffset,
  speedText,
  currentFileLabel,
  currentFilePercent,
  currentSectionLabel,
  completedSections,
  durationText,
  avgSpeedText,
  verifiedFactText,
  originText,
} = useDownloadDetail(props)
</script>
<style src="./Styles/DownloadDetail.scss" scoped lang="scss"></style>
