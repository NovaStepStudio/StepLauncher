<template>
  <div class="logs-screen" role="dialog" aria-modal="true" aria-label="Registros">
    <!-- Barra superior de pantalla completa (no es un modal) -->
    <header class="logs-topbar">
      <div class="logs-heading">
        <UiButton variant="icon" aria-label="Volver al menú" @click="requestClose">
          <BackIcon :size="18" :stroke-width="2" aria-hidden="true" />
        </UiButton>
        <div class="logs-titles">
          <p class="logs-overline">{{ tabLabel }}</p>
          <h2 class="logs-title">Registros</h2>
          <p class="logs-meta">{{ summaryText }}</p>
        </div>
      </div>
      <div class="logs-topbar-actions">
        <UiButton variant="icon" aria-label="Actualizar registros" title="Actualizar" @click="refresh">
          <RefreshIcon :size="18" :stroke-width="2" aria-hidden="true" />
        </UiButton>
        <UiButton v-if="!isAndroid" variant="icon" aria-label="Abrir registro" title="Abrir" :disabled="!canOpenFile" @click="openCurrentFile">
          <FileTextIcon :size="18" :stroke-width="2" aria-hidden="true" />
        </UiButton>
        <UiButton v-if="!isAndroid" variant="icon" aria-label="Abrir carpeta del registro" title="Abrir carpeta" :disabled="!canOpenFile" @click="openCurrentFolder">
          <FolderOpenIcon :size="18" :stroke-width="2" aria-hidden="true" />
        </UiButton>
        <UiButton variant="icon" aria-label="Borrar todos los registros" title="Borrar todos" @click="removeAllLogs">
          <TrashIcon :size="18" :stroke-width="2" aria-hidden="true" />
        </UiButton>
        <UiButton variant="icon" aria-label="Cerrar registros" @click="requestClose">
          <XIcon :size="18" :stroke-width="2" aria-hidden="true" />
        </UiButton>
      </div>
    </header>

    <!-- Ajustes de la vista: preferencias de la sesión (no se guardan) -->
    <div class="logs-toolbar" role="group" aria-label="Vista de los registros">
      <UiSwitch :model-value="autoScroll" label="Autoscroll" @update:model-value="setAutoScroll" />
      <UiSwitch
        v-if="tab !== 'launcher'"
        :model-value="showLauncherLines"
        label="Líneas del launcher"
        @update:model-value="setShowLauncherLines"
      />
      <p class="logs-toolbar-hint">La retención y la limpieza están en Ajustes › Almacenamiento › Registros.</p>
    </div>

    <!-- Pestañas: procesos, juego y launcher nunca se mezclan -->
    <LogsTabs
      :tab="tab"
      :running-count="liveGames.length"
      :game-count="gameLogs.length"
      :launcher-count="launcherLogs.length"
      :step-runtime-count="stepRuntimeLogs.length"
      :show-step-runtime="isAndroid"
      @select="selectTab"
    />

    <!-- Cargando: esqueleto con la forma de las dos columnas -->
    <div v-if="state === 'loading'" class="logs-skeleton" role="status" aria-label="Cargando registros">
      <div class="logs-skel-side" aria-hidden="true">
        <div class="logs-skel logs-skel-line" />
        <div class="logs-skel logs-skel-card" />
        <div class="logs-skel logs-skel-card" />
        <div class="logs-skel logs-skel-card" />
      </div>
      <div class="logs-skel logs-skel-log" aria-hidden="true" />
    </div>

    <!-- Error con reintento -->
    <div v-else-if="state === 'error'" class="logs-feedback" role="alert">
      <p class="logs-hint">{{ errorMessage }}</p>
      <UiButton variant="ghost" @click="retry">Reintentar</UiButton>
    </div>

    <!-- Dos columnas: la lista a la izquierda (comprimible) y el log a la derecha -->
    <div v-else class="logs-body">
      <aside class="logs-side" :class="{ 'is-collapsed': sideCollapsed }" :style="sideStyle">
        <div class="logs-side-head">
          <span class="logs-side-head-title">Lista</span>
          <UiButton variant="icon" aria-label="Comprimir panel lateral" title="Comprimir" @click="sideCollapsed = true">
            <BackIcon :size="16" :stroke-width="2" aria-hidden="true" />
          </UiButton>
        </div>
        <div class="logs-side-body">
          <!-- Pestaña de procesos: los Minecraft en marcha -->
          <template v-if="tab === 'processes'">
            <section class="logs-section">
              <p class="logs-section-title">En marcha</p>
              <LogsProcesses
                :games="liveGames"
                :active-id="liveSelectionId"
                @select="selectLive"
                @force-stop="forceStopGame"
              />
            </section>
          </template>

          <!-- Pestaña del juego: el historial de los registros de partidas -->
          <template v-else-if="tab === 'game'">
            <section class="logs-section">
              <p class="logs-section-title">Registros del juego</p>
              <LogsFiles
                :files="gameLogs"
                :active-id="gameSelectionId"
                empty-text="No hay registros de partidas guardados."
                @select="selectGameLog"
              />
            </section>
          </template>

          <!-- Pestaña de StepRuntime: registros del motor, uno por ejecución.
               En escritorio no se muestra: StepRuntime es solo de Android. -->
          <template v-else-if="isAndroid && tab === 'stepruntime'">
            <section class="logs-section">
              <p class="logs-section-title">Registros de StepRuntime</p>
              <LogsFiles
                :files="stepRuntimeLogs"
                :active-id="stepRuntimeSelectionId"
                empty-text="No hay registros de StepRuntime guardados."
                @select="selectStepRuntimeLog"
              />
            </section>
          </template>

          <!-- Pestaña del launcher: sus registros (uno por día) -->
          <template v-else>
            <section class="logs-section">
              <p class="logs-section-title">Registros del launcher</p>
              <LogsFiles
                :files="launcherLogs"
                :active-id="launcherSelectionId"
                show-current
                empty-text="No hay registros del launcher guardados."
                @select="selectLauncherLog"
              />
            </section>
          </template>
        </div>
      </aside>

      <div class="logs-resizer" @mousedown="startResize" />

      <button
        v-if="sideCollapsed"
        type="button"
        class="logs-side-toggle"
        aria-label="Mostrar panel lateral"
        @click="sideCollapsed = false"
      >
        <ChevronRightIcon :size="16" :stroke-width="2" aria-hidden="true" />
      </button>

      <section class="logs-content">
        <LogsViewer :lines="contentLines" :auto-scroll="autoScroll" :empty-text="emptyText" />
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
import BackIcon from '@animated-color-icons/lucide-vue/ChevronLeft.vue'
import ChevronRightIcon from '@animated-color-icons/lucide-vue/ChevronRight.vue'
import XIcon from '@animated-color-icons/lucide-vue/X.vue'
import RefreshIcon from '@animated-color-icons/lucide-vue/RotateCcw.vue'
import FileTextIcon from '@animated-color-icons/lucide-vue/FileText.vue'
import FolderOpenIcon from '@animated-color-icons/lucide-vue/FolderOpen.vue'
import TrashIcon from '@animated-color-icons/lucide-vue/Trash2.vue'
import { UiButton, UiSwitch } from '@/Common/Components/Ui/Index'
import { isAndroid } from '@/Common/Composables/Platform'
import LogsTabs from './Components/LogsTabs/LogsTabs.vue'
import LogsProcesses from './Components/LogsProcesses/LogsProcesses.vue'
import LogsFiles from './Components/LogsFiles/LogsFiles.vue'
import LogsViewer from './Components/LogsViewer/LogsViewer.vue'
import { useLogsPanel } from './LogsPanel'

// Cierra el panel.
const emit = defineEmits<{
  (event: 'close'): void
}>()

// Cableado mínimo: estado del panel y cierre hacia el menú.
const {
  state,
  errorMessage,
  liveGames,
  gameLogs,
  launcherLogs,
  stepRuntimeLogs,
  tab,
  tabLabel,
  summaryText,
  autoScroll,
  showLauncherLines,
  liveSelectionId,
  gameSelectionId,
  launcherSelectionId,
  stepRuntimeSelectionId,
  contentLines,
  emptyText,
  refresh,
  retry,
  selectLive,
  selectGameLog,
  selectLauncherLog,
  selectStepRuntimeLog,
  selectTab,
  forceStopGame,
  setAutoScroll,
  setShowLauncherLines,
  openCurrentFile,
  openCurrentFolder,
  removeAllLogs,
  canOpenFile,
  requestClose,
} = useLogsPanel(() => emit('close'))

// Estado local de la UI del panel.
import { ref, computed, onBeforeUnmount } from 'vue'
const sideCollapsed = ref<boolean>(false)
const sideWidth = ref<number>(23 * 16)
const sideStyle = computed<Record<string, string>>(() => ({
  width: sideCollapsed.value ? '0px' : `${sideWidth.value}px`,
}))
let resizing = false
function startResize(event: MouseEvent): void {
  resizing = true
  const startX = event.clientX
  const startWidth = sideCollapsed.value ? 0 : sideWidth.value
  sideCollapsed.value = false
  const onMove = (moveEvent: MouseEvent): void => {
    if (!resizing) return
    const next = Math.min(420, Math.max(180, startWidth + (moveEvent.clientX - startX)))
    sideWidth.value = next
  }
  const onUp = (): void => {
    resizing = false
    window.removeEventListener('mousemove', onMove)
    window.removeEventListener('mouseup', onUp)
  }
  window.addEventListener('mousemove', onMove)
  window.addEventListener('mouseup', onUp)
}
onBeforeUnmount(() => {
  // Limpieza defensiva (los listeners se quitan en onUp).
})
</script>
<style src="./Styles/LogsPanel.scss" scoped lang="scss"></style>
