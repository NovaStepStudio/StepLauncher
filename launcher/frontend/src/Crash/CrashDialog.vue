<template>
  <div class="crash-overlay" @click.self="requestClose">
    <section
      class="crash-panel"
      role="dialog"
      aria-modal="true"
      aria-label="Error de Minecraft"
    >
      <header class="crash-head">
        <div class="crash-heading">
          <p class="crash-eyebrow">Informe de cierre</p>
          <h2 class="crash-title">{{ dialogTitle }}</h2>
          <p v-if="crashDate !== ''" class="crash-subtitle">{{ crashDate }}</p>
        </div>
        <UiButton variant="icon" aria-label="Cerrar informe" @click="requestClose">
          <XIcon :size="18" :stroke-width="2" aria-hidden="true" />
        </UiButton>
      </header>

      <!-- Pestañas: resumen, logs e historial -->
      <div class="crash-tabs" role="tablist" aria-label="Contenido del informe">
        <button
          type="button"
          role="tab"
          :aria-selected="activeTab === 'summary'"
          class="crash-tab"
          :class="{ 'is-active': activeTab === 'summary' }"
          @click="selectTab('summary')"
        >
          Resumen
        </button>
        <button
          type="button"
          role="tab"
          :aria-selected="activeTab === 'logs'"
          class="crash-tab"
          :class="{ 'is-active': activeTab === 'logs' }"
          @click="selectTab('logs')"
        >
          Últimos logs
        </button>
        <button
          type="button"
          role="tab"
          :aria-selected="activeTab === 'history'"
          class="crash-tab"
          :class="{ 'is-active': activeTab === 'history' }"
          @click="selectTab('history')"
        >
          Historial
          <span class="crash-tab-badge">{{ crashHistory.length }}</span>
        </button>
      </div>

      <!-- Sin informe (historial recién limpiado) -->
      <div v-if="currentCrash === null" class="crash-empty">
        <p class="crash-empty-title">Sin informe que mostrar</p>
        <p class="crash-empty-text">El historial quedó vacío.</p>
      </div>

      <!-- Resumen: qué pasó, por qué y qué hacer -->
      <template v-else-if="activeTab === 'summary'">
        <!-- Titular de la causa: la explicación real del backend -->
        <div class="crash-reason" :class="{ 'is-known': causeTitle !== '' }">
          <component :is="AlertIcon" class="crash-reason-icon" :size="22" :stroke-width="2" aria-hidden="true" />
          <div class="crash-reason-body">
            <p class="crash-reason-text">{{ causeTitle !== '' ? causeTitle : reasonText }}</p>
            <p v-if="causeSummary !== ''" class="crash-reason-summary">{{ causeSummary }}</p>
          </div>
        </div>
        <div class="crash-chips">
          <span class="crash-chip">{{ categoryText }}</span>
          <span class="crash-chip">Código {{ currentCrash.exitCode }}</span>
          <span v-if="currentCrash.version !== ''" class="crash-chip">{{ currentCrash.version }}</span>
          <span v-if="confidenceText !== ''" class="crash-chip">{{ confidenceText }}</span>
        </div>

        <!-- La excepción concreta y la clase sospechosa -->
        <div v-if="causeException !== '' || causeCulprit !== ''" class="crash-detail">
          <p class="crash-section-title">Detalle del error</p>
          <p v-if="causeException !== ''" class="crash-detail-line">
            <span class="crash-detail-label">Excepción:</span>
            <code class="crash-detail-value">{{ causeException }}</code>
          </p>
          <p v-if="causeCulprit !== ''" class="crash-detail-line">
            <span class="crash-detail-label">Culpable:</span>
            <code class="crash-detail-value">{{ causeCulprit }}</code>
          </p>
        </div>

        <!-- Qué puede hacer el usuario -->
        <div v-if="adviceList.length > 0" class="crash-advice">
          <p class="crash-section-title">Qué puedes hacer</p>
          <ol class="crash-advice-list">
            <li v-for="(step, index) in adviceList" :key="index" class="crash-advice-step">{{ step }}</li>
          </ol>
        </div>

        <!-- Traza del error -->
        <div v-if="causeStack.length > 0" class="crash-detail">
          <p class="crash-section-title">Traza del error</p>
          <pre class="crash-stack">{{ causeStack.join('\n') }}</pre>
        </div>
        <div v-else-if="causeLines.length > 0" class="crash-detail">
          <p class="crash-section-title">Causa probable</p>
          <pre class="crash-stack">{{ causeLines.join('\n') }}</pre>
        </div>

        <div v-if="currentCrash.minecraftLogPath !== '' || currentCrash.jvmLogPath !== ''" class="crash-paths">
          <p class="crash-section-title">Registros</p>
          <p v-if="currentCrash.minecraftLogPath !== ''" class="crash-path">
            <span class="crash-path-label">Juego:</span>
            <span class="crash-path-value">{{ currentCrash.minecraftLogPath }}</span>
          </p>
          <p v-if="currentCrash.jvmLogPath !== ''" class="crash-path">
            <span class="crash-path-label">Java:</span>
            <span class="crash-path-value">{{ currentCrash.jvmLogPath }}</span>
          </p>
        </div>
      </template>

      <!-- Últimos logs: contenido del log + salida final del juego -->
      <template v-else-if="activeTab === 'logs'">
        <div
          v-if="crashLogText !== '' || outputText !== ''"
          class="crash-logs"
          :class="{ 'is-single': crashLogText === '' || outputText === '' }"
        >
          <div v-if="crashLogText !== ''" class="crash-logcol">
            <p class="crash-section-title">Contenido del log</p>
            <pre class="crash-log">{{ shownCrashLog }}</pre>
          </div>
          <div v-if="outputText !== ''" class="crash-logcol">
            <p class="crash-section-title">Logs finales del juego</p>
            <pre class="crash-log">{{ shownOutput }}</pre>
          </div>
        </div>
        <p v-else class="crash-hint" role="status">Sin registros para este cierre.</p>
        <p v-if="logsTruncated" class="crash-hint">Recortados: los completos están en los registros de arriba.</p>
      </template>

      <!-- Historial: revisar, borrar por fila o limpiar todo -->
      <template v-else>
        <div class="crash-history-bar">
          <p class="crash-section-title">Anteriores ({{ crashHistory.length }})</p>
          <UiButton
            v-if="crashHistory.length > 0"
            variant="ghost"
            :aria-label="armedClear ? 'Pulsa de nuevo para limpiar' : 'Limpiar historial'"
            :title="armedClear ? 'Pulsa de nuevo para confirmar' : 'Limpiar historial'"
            :class="{ 'is-armed': armedClear }"
            @click="clearAll"
          >
            {{ armedClear ? 'Pulsa de nuevo para limpiar' : 'Limpiar todo' }}
          </UiButton>
        </div>
        <p v-if="historyLoading" class="crash-hint" role="status">Cargando historial…</p>
        <p v-else-if="crashHistory.length === 0" class="crash-hint">Sin caídas guardadas.</p>
        <div v-else class="crash-history-list" role="list">
          <div
            v-for="entry in crashHistory"
            :key="entry.id"
            role="listitem"
            class="crash-history-row"
            :class="{ 'is-active': currentCrash !== null && entry.id === currentCrash.id }"
          >
            <button
              type="button"
              class="crash-history-main"
              :aria-label="`Ver cierre de ${entry.version !== '' ? entry.version : 'versión desconocida'}`"
              @click="chooseCrash(entry.id)"
            >
              <strong>{{ entry.version !== '' ? entry.version : 'Versión desconocida' }}</strong>
              <small>{{ historyLabel(entry.id) }}</small>
            </button>
            <span class="crash-history-side">
              <span class="crash-history-code">Código {{ entry.exitCode }}</span>
              <UiButton
                variant="icon"
                :aria-label="armedDeleteId === entry.id ? `Pulsa de nuevo para borrar ${entry.version}` : `Borrar ${entry.version}`"
                :title="armedDeleteId === entry.id ? 'Pulsa de nuevo para confirmar' : 'Borrar'"
                :class="{ 'is-armed': armedDeleteId === entry.id }"
                @click="removeCrash(entry.id)"
              >
                <TrashIcon :size="15" :stroke-width="2" aria-hidden="true" />
              </UiButton>
            </span>
          </div>
        </div>
      </template>

      <footer class="crash-actions">
        <UiButton variant="ghost" @click="requestClose">Cerrar</UiButton>
        <UiButton
          v-if="logFileName !== '' && !isAndroid"
          variant="ghost"
          @click="openLog"
        >
          <component :is="FileIcon" :size="16" :stroke-width="2" aria-hidden="true" />
          Ver registro completo
        </UiButton>
        <UiButton v-if="retryVersion !== ''" variant="primary" @click="playAgain">
          <component :is="PlayIcon" :size="16" :stroke-width="2" aria-hidden="true" />
          Jugar de nuevo
        </UiButton>
      </footer>
    </section>
  </div>
</template>

<script setup lang="ts">
import XIcon from '@animated-color-icons/lucide-vue/X.vue'
import PlayIcon from '@animated-color-icons/lucide-vue/Play.vue'
import AlertIcon from '@animated-color-icons/lucide-vue/TriangleAlert.vue'
import FileIcon from '@animated-color-icons/lucide-vue/FileText.vue'
import TrashIcon from '@animated-color-icons/lucide-vue/Trash2.vue'
import { UiButton } from '@/Common/Components/Ui/Index'
import { isAndroid } from '@/Common/Composables/Platform'
import { useCrashDialog } from './CrashDialog'
import { formatCrashDate, reasonLabel } from './Types'
import { crashHistory } from './Store'

// Cableado mínimo: estado del diálogo + etiquetas del historial.
const {
  currentCrash,
  historyLoading,
  activeTab,
  selectTab,
  armedDeleteId,
  armedClear,
  dialogTitle,
  crashDate,
  reasonText,
  categoryText,
  causeTitle,
  causeSummary,
  causeException,
  causeCulprit,
  causeStack,
  causeLines,
  adviceList,
  confidenceText,
  crashLogText,
  outputText,
  shownCrashLog,
  shownOutput,
  logsTruncated,
  retryVersion,
  logFileName,
  openLog,
  requestClose,
  chooseCrash,
  removeCrash,
  clearAll,
  playAgain,
} = useCrashDialog()

// Etiqueta corta de una fila del historial (motivo + fecha).
function historyLabel(id: string): string {
  const entry = crashHistory.value.find((item) => item.id === id)
  if (entry === undefined) {
    return ''
  }
  const date = formatCrashDate(entry.timestamp)
  const reason = reasonLabel(entry.reason, entry.exitCode)
  return date !== '' ? `${reason} · ${date}` : reason
}
</script>
<style src="./Styles/CrashDialog.scss" scoped lang="scss"></style>
