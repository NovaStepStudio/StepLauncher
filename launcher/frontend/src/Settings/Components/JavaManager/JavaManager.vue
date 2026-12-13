<template>
  <div class="java-manager">
    <!-- Descarga activa o recién terminada: tarjeta propia, no mezclada con
         la lista de compilaciones ni con la confirmación. -->
    <article
      v-if="jobActive"
      class="java-download-card"
      :class="{
        'is-running': running,
        'is-done': jobState === 'installed',
        'is-error': jobState === 'error' || jobState === 'cancelled',
      }"
      role="status"
      aria-label="Descarga de Java"
    >
      <div class="java-download-head">
        <span class="java-download-logo" aria-hidden="true">
          <img v-if="jobLogo !== ''" class="java-download-logo-img" :src="jobLogo" alt="" />
          <DownloadIcon v-else :size="18" :stroke-width="2" />
        </span>
        <div class="java-download-text">
          <span class="java-download-kicker">{{ phaseLabel }}</span>
          <p class="java-download-title">{{ jobTitle }}</p>
          <p class="java-download-message">{{ jobMessage }}</p>
        </div>
        <span class="java-download-percent">
          <template v-if="indeterminate">···</template>
          <template v-else>{{ percent }}<small>%</small></template>
        </span>
      </div>
      <div
        class="java-progress-track"
        :class="{
          'is-indeterminate': running && (indeterminate || percent <= 0),
          'is-done': jobState === 'installed',
          'is-error': jobState === 'error',
        }"
        role="progressbar"
        :aria-valuenow="percent"
        aria-valuemin="0"
        aria-valuemax="100"
        :aria-label="`Progreso de ${jobTitle}`"
      >
        <div
          class="java-progress-fill"
          :style="running && percent > 0 ? { width: `${percent}%` } : undefined"
        />
      </div>
      <div class="java-download-foot">
        <span v-if="running">
          {{ indeterminate ? 'Estamos preparando el Java; ya falta poco.' : 'Puedes seguir usando el launcher mientras termina.' }}
        </span>
        <span v-else-if="jobState === 'installed'">
          La instalación ya está disponible en «Instalados».
        </span>
        <span v-else>La descarga no se completó.</span>
        <div class="java-download-actions">
          <UiButton v-if="running" variant="ghost" @click="onCancelDownload">
            Cancelar descarga
          </UiButton>
          <UiButton v-else variant="ghost" @click="dismissJob">Cerrar</UiButton>
        </div>
      </div>
    </article>

    <!-- Pestañas y estado de la plataforma de descarga -->
    <div class="java-topbar">
      <div class="java-tabs" role="tablist" aria-label="Secciones de Java">
        <button
          v-for="entry in JAVA_TABS"
          :key="entry.id"
          type="button"
          role="tab"
          class="java-tab"
          :class="{ 'is-active': tab === entry.id }"
          :aria-selected="tab === entry.id"
          @click="selectTab(entry.id)"
        >
          <PackageIcon
            v-if="entry.id === 'installed'"
            :size="15"
            :stroke-width="2"
            aria-hidden="true"
          />
          <DownloadIcon v-else :size="15" :stroke-width="2" aria-hidden="true" />
          <span>{{ entry.label }}</span>
          <!-- La pestaña de descarga avisa si no hay internet (los
               proveedores no responden sin red). -->
          <UiBadge
            v-if="entry.id === 'download' && offline"
            kind="offline"
            compact
          />
          <span v-if="entry.id === 'installed' && installs.length > 0" class="java-tab-count">
            {{ installs.length }}
          </span>
        </button>
      </div>

      <div class="java-stats">
        <span v-if="platformLabel !== ''" class="java-stat">
          <CpuIcon :size="14" :stroke-width="2" aria-hidden="true" />
          {{ platformLabel }}
        </span>
        <span class="java-stat">
          <PackageIcon :size="14" :stroke-width="2" aria-hidden="true" />
          {{ installs.length }} {{ installs.length === 1 ? 'instalado' : 'instalados' }}
        </span>
      </div>
    </div>

    <!-- Instalados: los Javas que ya descargó el launcher -->
    <section
      v-if="tab === 'installed'"
      class="java-panel"
      role="tabpanel"
      aria-label="Javas instalados"
    >
      <div class="java-toolbar">
        <UiTextInput
          :model-value="installedQuery"
          label="Buscar"
          placeholder="Versión, proveedor o ruta"
          @update:model-value="setInstalledQuery"
        />
        <UiSelect
          :model-value="installedProvider"
          label="Proveedor"
          :options="installedProviderOptions"
          @update:model-value="onInstalledProvider"
        />
        <UiSelect
          :model-value="String(installedPageSize)"
          label="Por página"
          :options="JAVA_PAGE_SIZE_OPTIONS"
          @update:model-value="setInstalledPageSize"
        />
      </div>

      <div class="java-summary">
        <span>{{ installedRange }}</span>
        <span class="java-summary-total">{{ installedTotalSize }} en total</span>
      </div>

      <div v-if="installs.length === 0" class="java-empty">
        <span class="java-empty-icon" aria-hidden="true">
          <HardDriveIcon :size="24" :stroke-width="1.7" />
        </span>
        <p class="java-empty-text">Todavía no has descargado ningún Java.</p>
        <UiButton variant="ghost" @click="selectTab('download')">
          <DownloadIcon :size="16" :stroke-width="2" aria-hidden="true" />
          Descargar uno
        </UiButton>
      </div>

      <div v-else-if="installedFiltered.length === 0" class="java-empty">
        <span class="java-empty-icon" aria-hidden="true">
          <SearchIcon :size="24" :stroke-width="1.7" />
        </span>
        <p class="java-empty-text">Ningún Java coincide con los filtros.</p>
        <UiButton variant="ghost" @click="clearInstalledFilters">Limpiar filtros</UiButton>
      </div>

      <div v-else class="java-install-grid">
        <article
          v-for="install in installedPageItems"
          :key="install.id"
          class="java-install-card"
          :class="{ 'is-in-use': isInUse(install) }"
        >
          <header class="java-install-head">
            <span class="java-install-identity">
              <span class="java-install-logo" aria-hidden="true">
                <img
                  v-if="installedLogo(install) !== ''"
                  class="java-install-logo-img"
                  :src="installedLogo(install)"
                  alt=""
                />
              </span>
              <span class="java-install-title">
                <span class="java-install-provider">{{ install.providerLabel }}</span>
                <span class="java-install-version">{{ install.version }}</span>
              </span>
            </span>
            <span class="java-install-badges">
              <span v-if="isInUse(install)" class="java-pill java-pill-in-use">
                <CheckIcon :size="11" :stroke-width="3" aria-hidden="true" />
                En uso
              </span>
              <span class="java-pill">Java {{ install.major }}</span>
            </span>
          </header>

          <dl class="java-facts">
            <div class="java-fact">
              <dt>Sistema</dt>
              <dd>{{ osLabel(install.os) }} · {{ install.arch }}</dd>
            </div>
            <div class="java-fact">
              <dt>Tipo</dt>
              <dd>{{ install.imageType }}</dd>
            </div>
            <div class="java-fact">
              <dt>Instalado</dt>
              <dd>{{ formatDate(install.installedAt) }}</dd>
            </div>
            <div class="java-fact">
              <dt>Tamaño</dt>
              <dd>{{ formatSize(install.sizeBytes) }}</dd>
            </div>
          </dl>

          <p class="java-path" :title="install.javaPath">{{ install.javaPath }}</p>

          <div class="java-install-actions">
            <UiButton variant="primary" :disabled="isInUse(install)" @click="onUse(install)">
              <CheckIcon :size="16" :stroke-width="2" aria-hidden="true" />
              {{ isInUse(install) ? 'Java en uso' : 'Usar este Java' }}
            </UiButton>
            <UiButton v-if="!isAndroid" variant="ghost" @click="onOpen(install)">
              <FolderIcon :size="16" :stroke-width="2" aria-hidden="true" />
              Carpeta
            </UiButton>
            <UiButton
              :variant="pendingRemove === install.id ? 'danger' : 'ghost'"
              @click="onRemove(install)"
            >
              <TrashIcon :size="16" :stroke-width="2" aria-hidden="true" />
              {{ pendingRemove === install.id ? '¿Eliminar?' : 'Eliminar' }}
            </UiButton>
          </div>
        </article>
      </div>

      <nav v-if="installedFiltered.length > 0 && installedPageCount > 1" class="java-pager" aria-label="Páginas de Javas instalados">
        <button
          type="button"
          class="java-page java-page-nav"
          :disabled="installedPage <= 1"
          aria-label="Página anterior"
          @click="goInstalledPage(installedPage - 1)"
        >
          <ChevronLeftIcon :size="15" :stroke-width="2" aria-hidden="true" />
        </button>
        <template v-for="(entry, index) in installedPageEntries" :key="`installed-${index}`">
          <span v-if="entry === 'gap'" class="java-page-gap">…</span>
          <button
            v-else
            type="button"
            class="java-page"
            :class="{ 'is-active': entry === installedPage }"
            :aria-current="entry === installedPage ? 'page' : undefined"
            @click="goInstalledPage(entry)"
          >
            {{ entry }}
          </button>
        </template>
        <button
          type="button"
          class="java-page java-page-nav"
          :disabled="installedPage >= installedPageCount"
          aria-label="Página siguiente"
          @click="goInstalledPage(installedPage + 1)"
        >
          <ChevronRightIcon :size="15" :stroke-width="2" aria-hidden="true" />
        </button>
      </nav>
    </section>

    <!-- Descargar: proveedor arriba y compilaciones debajo, con espacio -->
    <section v-else class="java-panel java-download" role="tabpanel" aria-label="Descargar Java">
      <header class="java-origin-head">
        <div class="java-block-title-wrap">
          <h4 class="java-block-title">Origen</h4>
          <p class="java-block-hint">
            Elige de dónde descargar. Todas las compilaciones se verifican antes
            de guardarse en el launcher.
          </p>
        </div>
        <button
          v-if="currentProvider !== null"
          type="button"
          class="java-link"
          @click="openCurrentProviderSite"
        >
          <ExternalLinkIcon :size="14" :stroke-width="2" aria-hidden="true" />
          Sitio de {{ currentProvider.label }}
        </button>
      </header>

      <div class="java-provider-grid">
        <JavaProviderCard
          v-for="entry in providers"
          :key="entry.id"
          :provider="entry"
          :selected="entry.id === providerID"
          @pick="onProvider($event.id)"
        />
      </div>

      <section class="java-builds">
        <header class="java-builds-head">
          <div class="java-builds-title">
            <h4 class="java-block-title">Compilaciones</h4>
            <p class="java-builds-hint">
              {{ currentProvider?.label ?? 'Proveedor' }} · {{ releaseRange }}
            </p>
          </div>
          <div class="java-builds-tools">
            <UiSelect
              v-if="currentProvider?.supportsMajor === true"
              :model-value="major"
              label="Versión de Java"
              :options="majorOptions"
              @update:model-value="onMajor"
            />
            <UiSelect
              :model-value="String(releasePageSize)"
              label="Por página"
              :options="JAVA_PAGE_SIZE_OPTIONS"
              @update:model-value="setReleasePageSize"
            />
            <UiButton variant="ghost" :disabled="loadingReleases" @click="onSearch">
              <RotateIcon :size="15" :stroke-width="2" aria-hidden="true" />
              {{ loadingReleases ? 'Cargando…' : 'Actualizar' }}
            </UiButton>
          </div>
        </header>

        <p v-if="releaseError !== ''" class="java-error">{{ releaseError }}</p>

        <!-- Confirmación con las especificaciones de la compilación -->
        <div v-if="selected !== null" class="java-confirm" role="group" aria-label="Confirmar descarga">
          <header class="java-confirm-head">
            <span class="java-confirm-logo" aria-hidden="true">
              <img v-if="selectedLogo !== ''" :src="selectedLogo" alt="" />
              <PackageIcon v-else :size="20" :stroke-width="2" />
            </span>
            <div class="java-confirm-title-wrap">
              <span class="java-confirm-kicker">Vas a descargar</span>
              <h5 class="java-confirm-title">
                {{ selected.providerLabel }}
                <span class="java-confirm-version">{{ selected.version }}</span>
              </h5>
              <div class="java-confirm-chips">
                <span class="java-pill">Java {{ selected.major > 0 ? selected.major : '—' }}</span>
                <span class="java-pill java-pill-muted">{{ selected.imageType }}</span>
                <span class="java-pill java-pill-muted">
                  {{ osLabel(selected.os) }} {{ selected.arch }}
                </span>
              </div>
            </div>
            <button type="button" class="java-link" @click="cancelSelection">Volver</button>
          </header>

          <dl class="java-specs">
            <div v-for="row in confirmRows" :key="row.label" class="java-spec">
              <dt class="java-spec-label">{{ row.label }}</dt>
              <dd class="java-spec-value">{{ row.value }}</dd>
            </div>
          </dl>

          <p class="java-confirm-note">{{ confirmNote }}</p>

          <div class="java-confirm-actions">
            <UiButton variant="primary" :disabled="busy" @click="onInstallConfirm">
              <DownloadIcon :size="16" :stroke-width="2" aria-hidden="true" />
              {{ busy ? 'Empezando…' : 'Descargar e instalar' }}
            </UiButton>
            <UiButton variant="ghost" :disabled="busy" @click="cancelSelection">
              Cancelar
            </UiButton>
          </div>
        </div>

        <template v-else>
          <div v-if="loadingReleases" class="java-loading" role="status">
            <span class="java-loading-dot" aria-hidden="true" />
            Consultando compilaciones de {{ currentProvider?.label ?? 'Java' }}…
          </div>

          <div v-else-if="releasePageItems.length === 0" class="java-empty">
            <span class="java-empty-icon" aria-hidden="true">
              <SearchIcon :size="24" :stroke-width="1.7" />
            </span>
            <p class="java-empty-text">{{ emptyReleaseMessage }}</p>
            <UiButton variant="ghost" @click="onSearch">Volver a intentar</UiButton>
          </div>

          <div v-else class="java-release-list">
            <button
              v-for="(release, index) in releasePageItems"
              :key="release.id"
              type="button"
              class="java-release"
              :class="{ 'is-latest': isLatest(index) }"
              @click="onChoose(release)"
            >
              <span class="java-release-major">
                <span class="java-release-major-value">
                  {{ release.major > 0 ? release.major : '—' }}
                </span>
                <span v-if="isLts(release.major)" class="java-release-major-lts">LTS</span>
              </span>
              <span class="java-release-main">
                <span class="java-release-title">
                  <span class="java-release-version">{{ release.version }}</span>
                  <span v-if="isLatest(index)" class="java-release-latest">Más reciente</span>
                </span>
                <span class="java-release-meta">
                  {{ osLabel(release.os) }} {{ release.arch }} · {{ release.imageType }}
                </span>
              </span>
              <span class="java-release-facts">
                <span>{{ formatDate(release.releasedAt) }}</span>
                <span class="java-release-size">{{ formatSize(release.sizeBytes) }}</span>
              </span>
              <span class="java-release-cta">
                Elegir
                <ChevronRightIcon :size="15" :stroke-width="2" aria-hidden="true" />
              </span>
            </button>
          </div>

          <nav v-if="releasePageCount > 1" class="java-pager" aria-label="Páginas de compilaciones">
            <button
              type="button"
              class="java-page java-page-nav"
              :disabled="releasePage <= 1"
              aria-label="Página anterior"
              @click="goReleasePage(releasePage - 1)"
            >
              <ChevronLeftIcon :size="15" :stroke-width="2" aria-hidden="true" />
            </button>
            <template v-for="(entry, index) in releasePageEntries" :key="`release-${index}`">
              <span v-if="entry === 'gap'" class="java-page-gap">…</span>
              <button
                v-else
                type="button"
                class="java-page"
                :class="{ 'is-active': entry === releasePage }"
                :aria-current="entry === releasePage ? 'page' : undefined"
                @click="goReleasePage(entry)"
              >
                {{ entry }}
              </button>
            </template>
            <button
              type="button"
              class="java-page java-page-nav"
              :disabled="releasePage >= releasePageCount"
              aria-label="Página siguiente"
              @click="goReleasePage(releasePage + 1)"
            >
              <ChevronRightIcon :size="15" :stroke-width="2" aria-hidden="true" />
            </button>
          </nav>
        </template>
      </section>
    </section>
  </div>
</template>

<script setup lang="ts">
import CheckIcon from '@animated-color-icons/lucide-vue/Check.vue'
import ChevronLeftIcon from '@animated-color-icons/lucide-vue/ChevronLeft.vue'
import ChevronRightIcon from '@animated-color-icons/lucide-vue/ChevronRight.vue'
import CpuIcon from '@animated-color-icons/lucide-vue/Cpu.vue'
import DownloadIcon from '@animated-color-icons/lucide-vue/Download.vue'
import ExternalLinkIcon from '@animated-color-icons/lucide-vue/ExternalLink.vue'
import FolderIcon from '@animated-color-icons/lucide-vue/FolderOpen.vue'
import HardDriveIcon from '@animated-color-icons/lucide-vue/HardDrive.vue'
import PackageIcon from '@animated-color-icons/lucide-vue/Package.vue'
import RotateIcon from '@animated-color-icons/lucide-vue/RotateCcw.vue'
import SearchIcon from '@animated-color-icons/lucide-vue/Search.vue'
import TrashIcon from '@animated-color-icons/lucide-vue/Trash2.vue'
import { UiBadge, UiButton, UiSelect, UiTextInput } from '@/Common/Components/Ui/Index'
import { isAndroid } from '@/Common/Composables/Platform'
import type { JavaInstallation } from '@/Common/NativeWails/Index'
import JavaProviderCard from './Components/JavaProviderCard/JavaProviderCard.vue'
import {
  JAVA_PAGE_SIZE_OPTIONS,
  JAVA_TABS,
  useJavaManager,
} from './JavaManager'

// Props: el panel decide qué hacer al usar una instalación, avisa cuando
// se instala o elimina una y marca el Java que está en uso.
const props = defineProps<{
  onUse?: (installation: JavaInstallation) => void
  onInstalled?: (installation: JavaInstallation) => void
  onRemoved?: (installation: JavaInstallation) => void
  currentPath?: string
}>()

// Cableado mínimo: estado del gestor de Javas.
const {
  tab,
  installs,
  providers,
  providerID,
  major,
  loadingReleases,
  releaseError,
  selected,
  currentProvider,
  majorOptions,
  running,
  percent,
  indeterminate,
  offline,
  jobActive,
  jobState,
  jobMessage,
  jobTitle,
  jobLogo,
  busy,
  pendingRemove,
  platformLabel,
  confirmRows,
  selectedLogo,
  confirmNote,
  phaseLabel,
  installedProvider,
  installedQuery,
  installedPageSize,
  installedPage,
  installedFiltered,
  installedPageItems,
  installedPageCount,
  installedRange,
  installedPageEntries,
  installedTotalSize,
  installedProviderOptions,
  releasePageSize,
  releasePage,
  releasePageItems,
  releasePageCount,
  releaseRange,
  releasePageEntries,
  emptyReleaseMessage,
  selectTab,
  onProvider,
  onMajor,
  onSearch,
  onChoose,
  cancelSelection,
  onInstallConfirm,
  onCancelDownload,
  dismissJob,
  onUse,
  onOpen,
  onRemove,
  openCurrentProviderSite,
  installedLogo,
  isInUse,
  isLts,
  isLatest,
  goReleasePage,
  setReleasePageSize,
  onInstalledProvider,
  setInstalledQuery,
  setInstalledPageSize,
  goInstalledPage,
  clearInstalledFilters,
  formatDate,
  formatSize,
  osLabel,
} = useJavaManager(props)
</script>
<style src="./Styles/JavaManager.scss" scoped lang="scss"></style>
