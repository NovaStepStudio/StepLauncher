<template>
  <div class="instance-detail">
    <!-- Cargando -->
    <div v-if="loading" class="instance-detail-feedback" role="status" aria-label="Cargando instancia">
      <span class="instance-detail-spinner" aria-hidden="true" />
      <p class="instance-hint">Abriendo la instancia…</p>
    </div>

    <!-- Error -->
    <div v-else-if="loadError !== ''" class="instance-detail-feedback" role="alert">
      <p class="instance-hint">{{ loadError }}</p>
      <UiButton variant="ghost" @click="retry">Reintentar</UiButton>
    </div>

    <template v-else-if="detail !== null">
      <!-- Héroe: banner, identidad, acciones y el editor único de datos -->
      <InstanceHero
        :detail="detail"
        :icon-url="iconUrl"
        :banner-url="bannerUrl"
        :shots-count="shots.length"
        :mods-count="modsCount"
        :loader-label="loaderLabel"
        :play-version="playVersion"
        :play-label="playLabel"
        :play-disabled="playBlocked"
        @play="play"
        @open-folder="openFolder"
        @saved="reload"
      />

      <!-- Pestañas -->
      <div class="instance-tabs" role="tablist" aria-label="Secciones de la instancia">
        <span class="instance-tabs-indicator" :style="indicatorStyle" aria-hidden="true" />
        <button
          v-for="meta in tabs"
          :key="meta.id"
          type="button"
          role="tab"
          class="instance-tab"
          :class="{ 'is-active': tab === meta.id }"
          :aria-selected="tab === meta.id"
          @click="selectTab(meta.id)"
        >
          <component :is="tabIcon(meta.id)" class="instance-tab-icon" :size="15" :stroke-width="2" aria-hidden="true" />
          {{ meta.label }}
          <span v-if="meta.count > 0" class="instance-tab-badge">{{ meta.count }}</span>
        </button>
      </div>

      <!-- Contenido de la pestaña -->
      <div :key="`${name}-${tab}`" class="instance-detail-pane" role="tabpanel">
        <InstanceOverview
          v-if="tab === 'play'"
          :versions="versions"
          :play-version="playVersion"
          :play-label="playLabel"
          :play-disabled="playBlocked"
          :busy-hint="busyHint"
          :mods-count="modsCount"
          :shots-count="shots.length"
          :loader="loader"
          :play-time="detail.playTime"
          :last-played="detail.lastPlayed"
          @play="play"
          @open-downloads="openDownloads"
          @update:play-version="savePlayVersion"
        />

        <InstanceVersions
          v-else-if="tab === 'versions'"
          :versions="versions"
          :play-version="playVersion"
          :play-label="playLabel"
          :play-disabled="playBlocked"
          :loader="loader"
          :download="instanceDownload"
          :armed-remove-version="armedRemoveVersion"
          @add="openDownloads"
          @play="play"
          @play-version="playSpecificVersion"
          @remove="removeVersion"
          @update:play-version="savePlayVersion"
          @pause="pauseShared"
          @resume="resumeShared"
          @cancel="cancelShared"
        />

        <InstanceMods
          v-else-if="tab === 'mods'"
          :name="name"
          :has-loader="loader !== null"
        />

        <!-- Capturas: la misma galería paginada del dominio Screenshots -->
        <section v-else-if="tab === 'shots'" class="instance-block" aria-label="Capturas de la instancia">
          <ShotGallery
            :items="shots"
            title="Capturas"
            :empty-title="shotsLoading ? 'Leyendo capturas…' : 'Sin capturas'"
            empty-hint="Pulsa F2 dentro de Minecraft: se guardan en la carpeta de esta instancia."
            embedded
            :page-size="12"
            search-placeholder="Buscar captura…"
            label="Capturas de la instancia"
          />
        </section>

        <div v-else-if="tab === 'settings'" class="instance-combined">
          <InstanceLaunch
            :settings="detail.settings"
            :saving="savingConfig"
            @save="saveLaunch"
            @reset="resetLaunch"
          />
          <InstanceMore
            :name="name"
            backup-path=""
            @open-folder="openFolder"
            @cloned="reload"
            @deleted="onDeleted"
          />
        </div>
      </div>

      <p v-if="configError !== ''" class="instance-error" role="alert">{{ configError }}</p>
    </template>

    <!-- Añadir versiones con el panel compartido de descargas (trae los
         modloaders: aquí ya no se elige ninguno) -->
    <DownloadsPanel
      v-if="downloadsOpen"
      :instance-name="name"
      :owned-ids="versions"
      @close="closeDownloads"
    />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import BoxesIcon from '@animated-color-icons/lucide-vue/Boxes.vue'
import CameraIcon from '@animated-color-icons/lucide-vue/Camera.vue'
import DownloadIcon from '@animated-color-icons/lucide-vue/Download.vue'
import PlayIcon from '@animated-color-icons/lucide-vue/Play.vue'
import SlidersIcon from '@animated-color-icons/lucide-vue/SlidersHorizontal.vue'
import WrenchIcon from '@animated-color-icons/lucide-vue/Wrench.vue'
import { UiButton } from '@/Common/Components/Ui/Index'
import DownloadsPanel from '@/Downloads/Downloads.vue'
import ShotGallery from '@/Screenshots/Components/ShotGallery/ShotGallery.vue'
import InstanceHero from '../InstanceHero/InstanceHero.vue'
import InstanceLaunch from '../InstanceLaunch/InstanceLaunch.vue'
import InstanceMods from '../InstanceMods/InstanceMods.vue'
import InstanceMore from '../InstanceMore/InstanceMore.vue'
import InstanceOverview from '../InstanceOverview/InstanceOverview.vue'
import InstanceVersions from '../InstanceVersions/InstanceVersions.vue'
import type { InstanceDetailTab } from '../../Types'
import { useInstanceDetail, type InstanceDetailProps } from './InstanceDetail'

// Cableado mínimo: instancia abierta y avisos hacia el panel.
const props = defineProps<InstanceDetailProps>()
const emit = defineEmits<{
  (event: 'back'): void
  (event: 'deleted', name: string): void
}>()
const {
  detail,
  tab,
  tabs,
  tabIndex,
  tabCount,
  selectTab,
  loading,
  loadError,
  retry,
  reload,
  iconUrl,
  bannerUrl,
  versions,
  playVersion,
  loader,
  loaderLabel,
  playLabel,
  playBlocked,
  busyHint,
  play,
  playSpecificVersion,
  savePlayVersion,
  openFolder,
  shots,
  shotsLoading,
  modsCount,
  downloadsOpen,
  openDownloads,
  closeDownloads,
  instanceDownload,
  pauseShared,
  resumeShared,
  cancelShared,
  armedRemoveVersion,
  removeVersion,
  savingConfig,
  configError,
  saveLaunch,
  resetLaunch,
} = useInstanceDetail(props)

// Icono de cada pestaña (los contadores los pone el padre).
const TAB_ICONS = {
  play: PlayIcon,
  versions: DownloadIcon,
  mods: BoxesIcon,
  shots: CameraIcon,
  settings: SlidersIcon,
  more: WrenchIcon,
} as const

// Devuelve el icono de una pestaña.
function tabIcon(id: InstanceDetailTab) {
  return TAB_ICONS[id]
}

// El indicador se desliza bajo la pestaña activa (un ancho por pestaña).
const indicatorStyle = computed<Record<string, string>>(() => ({
  width: `calc(100% / ${Math.max(1, tabCount.value)})`,
  transform: `translateX(${Math.max(0, tabIndex.value) * 100}%)`,
}))

// Avisa al panel de que la instancia ya no existe.
function onDeleted(): void {
  emit('deleted', props.name)
}
</script>
<style src="./Styles/InstanceDetail.scss" scoped lang="scss"></style>