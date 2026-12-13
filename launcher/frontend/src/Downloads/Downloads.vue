<template>
  <div class="downloads-overlay" @click.self="requestClose">
    <section
      class="downloads-panel"
      :class="{ 'is-compact': mode !== 'browser' }"
      role="dialog"
      aria-modal="true"
      aria-label="Descargar Minecraft"
    >
      <!-- Cabecera con volver (salvo en el explorador) -->
      <header class="downloads-header">
        <div class="downloads-heading">
          <UiButton
            v-if="mode !== 'browser'"
            variant="icon"
            aria-label="Volver a versiones"
            @click="goBrowser"
          >
            <BackIcon :size="18" :stroke-width="2" aria-hidden="true" />
          </UiButton>
          <h2 class="downloads-title">
            {{ panelTitle }}
          </h2>
        </div>
        <UiButton variant="icon" aria-label="Cerrar descargas" @click="requestClose">
          <XIcon :size="18" :stroke-width="2" aria-hidden="true" />
        </UiButton>
      </header>

      <!-- Explorador de versiones -->
      <div v-if="mode === 'browser'" :key="`browser-${navToken}`" :data-direction="navDirection" class="downloads-body downloads-view">
        <button
          v-if="download !== null && (download.state === 'downloading' || download.state === 'paused')"
          type="button"
          class="downloads-banner"
          @click="viewDownload"
        >
          <span class="downloads-banner-main">
            <strong>{{ download.version }} · {{ download.loader }}</strong>
            <span>{{ stateLabel(download.state) }} · {{ displayPercent(download.state, download.percent) }} % · {{ download.speedMbps.toFixed(0) }} Mbps</span>
          </span>
          <span class="downloads-banner-bar">
            <span class="downloads-banner-fill" :style="{ width: `${displayPercent(download.state, download.percent)}%` }" />
          </span>
          <span class="downloads-banner-view">Ver</span>
        </button>
        <VersionList
          :versions="versions"
          :selected-id="selectedId"
          :download="download"
          :play-label="playLabel"
          :loading="manifestStatus === 'loading'"
          :load-error="manifestStatus === 'error' ? manifestError : ''"
          :owned-ids="ownedIds"
          :scope="scope"
          :hide-play="pickOnly || instanceName !== ''"
          @open="openVersion"
          @play="playVersion"
          @retry="retryManifest"
        />
      </div>

      <!-- Configurar versión -->
      <div v-else-if="mode === 'setup' && setupSelected !== null" :key="`setup-${setupSelected.id}-${navToken}`" :data-direction="navDirection" class="downloads-body downloads-view">
        <VersionSetup
          :selected="setupSelected"
          :selected-loader="selectedLoader"
          :loader-version="loaderVersion"
          :loader-versions="loaderVersions"
          :loader-loading="loaderStatus === 'loading'"
          :loader-error="loaderStatus === 'error' ? loaderError : ''"
          :version-java="versionDetail?.java ?? ''"
          :version-java-loading="versionDetailLoading"
          :inspect="versionInspect"
          :inspect-loading="versionInspectLoading"
          :play-label="playLabel(setupSelected.id)"
          :hide-play="pickOnly || instanceName !== ''"
          :action-label="actionLabel"
          @start="startDownload"
          @play="playVersion"
          @select-loader="selectLoader"
          @update:loader-version="loaderVersion = $event"
          @retry-loaders="retryLoaders"
        />
      </div>

      <!-- Descarga dedicada -->
      <div v-else-if="mode === 'download' && download !== null" :key="`download-${download.id}-${navToken}`" :data-direction="navDirection" class="downloads-body downloads-view">
        <DownloadDetail
          :download="download"
          @start="startDownload"
          @reinstall="goSetup"
          @pause="pauseDownload()"
          @resume="resumeDownload()"
          @cancel="cancelDownload()"
          @play="playVersion(download.version)"
          @back="goBrowser()"
        />
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, onUnmounted } from 'vue'
import BackIcon from '@animated-color-icons/lucide-vue/ChevronLeft.vue'
import XIcon from '@animated-color-icons/lucide-vue/X.vue'
import { UiButton } from '@/Common/Components/Ui/Index'
import VersionList from './Components/VersionList/VersionList.vue'
import VersionSetup from './Components/VersionSetup/VersionSetup.vue'
import DownloadDetail from './Components/DownloadDetail/DownloadDetail.vue'
import { clearDownloadTarget, displayPercent, setDownloadTarget, stateLabel, useDownloads } from './Downloads'

// Props del panel: el mismo explorador sirve al juego global, a una
// instancia (descarga directa a ella) o como simple elector de versión.
const props = withDefaults(
  defineProps<{
    // Instancia destino (vacío = descarga global).
    instanceName?: string
    // Versiones que ya tiene la instancia (se marcan en la lista).
    ownedIds?: string[]
    // Solo elegir (no navega ni descarga: avisa con lo tocado).
    pickOnly?: boolean
  }>(),
  { instanceName: '', ownedIds: () => [], pickOnly: false },
)

// Cableado mínimo: cierre hacia quien lo abre y versión elegida.
const emit = defineEmits<{
  (event: 'close'): void
  (event: 'pick', id: string): void
}>()
const {
  versions,
  manifestStatus,
  manifestError,
  retryManifest,
  selectedId,
  selected,
  mode,
  navDirection,
  navToken,
  download,
  selectedLoader,
  loaderVersion,
  loaderVersions,
  loaderStatus,
  loaderError,
  retryLoaders,
  versionDetail,
  versionDetailLoading,
  versionInspect,
  versionInspectLoading,
  playLabel,
  selectLoader,
  openVersion: openSetup,
  viewDownload,
  goBrowser,
  goSetup,
  startDownload,
  pauseDownload,
  resumeDownload,
  cancelDownload,
  playVersion,
} = useDownloads(() => emit('close'))

// Destino instancia fijado mientras este panel vive (se limpia al salir).
if (props.instanceName !== '') {
  setDownloadTarget(props.instanceName)
}
onUnmounted(() => {
  if (props.instanceName !== '') {
    clearDownloadTarget()
  }
})

// Título vivo según el uso (global, instancia o elector).
const panelTitle = computed<string>(() => {
  if (props.pickOnly) {
    return 'Elegir versión'
  }
  if (props.instanceName !== '') {
    if (mode.value !== 'browser' && selected.value !== null) {
      return selected.value.id
    }
    return `Añadir a ${props.instanceName}`
  }
  return mode.value === 'browser' ? 'Descargar Minecraft' : (selected.value?.id ?? 'Descargar Minecraft')
})

// Ámbito de la lista: en una instancia lo "instalado" son solo sus versiones,
// nunca las del juego global (si no, una versión del menú parecía ya bajada
// dentro de la instancia).
const scope = computed<'global' | 'instance'>(() =>
  props.instanceName !== '' ? 'instance' : 'global',
)

// Versión a configurar: en modo instancia se marca solo si esa instancia la
// tiene (no se mezcla con la marca global del catálogo).
const setupSelected = computed(() =>
  selected.value !== null && props.instanceName !== ''
    ? { ...selected.value, installed: props.ownedIds.includes(selected.value.id) }
    : selected.value,
)

// Etiqueta de acción: en modo instancia se añade a ella.
const actionLabel = computed<string>(() =>
  props.instanceName !== '' ? `Añadir a ${props.instanceName}` : 'Descargar',
)

// Abre una versión (en modo elector solo avisa con lo tocado).
function openVersion(id: string): void {
  if (props.pickOnly) {
    emit('pick', id)
    return
  }
  openSetup(id)
}

// Cierra el panel.
function requestClose(): void {
  emit('close')
}
</script>
<style src="./Styles/Downloads.scss" scoped lang="scss"></style>
