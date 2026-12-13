<template>
  <div class="mod-detail">
    <!-- Barra superior de la subpantalla -->
    <header class="mod-detail-topbar">
      <div class="mod-detail-heading">
        <UiButton variant="icon" aria-label="Volver al listado de mods" @click="requestBack">
          <BackIcon :size="18" :stroke-width="2" aria-hidden="true" />
        </UiButton>
        <div class="mod-detail-icon" aria-hidden="true">
          <img
            v-if="projectIcon !== ''"
            class="mod-detail-icon-image"
            :src="projectIcon"
            alt=""
            draggable="false"
          />
          <span v-else>{{ projectInitial }}</span>
        </div>
        <div class="mod-detail-titles">
          <p class="mod-detail-overline">Detalles del contenido · {{ providerLabel }}</p>
          <h2 class="mod-detail-title">{{ projectTitle }}</h2>
          <p class="mod-detail-subtitle">{{ subtitleLabel }}</p>
        </div>
      </div>
      <div class="mod-detail-actions">
        <span class="mod-detail-category">{{ categoryLabel }}</span>
        <UiButton variant="ghost" @click="openProject">
          <ExternalLinkIcon :size="15" :stroke-width="2" aria-hidden="true" />
          <span>Abrir en {{ providerLabel }}</span>
        </UiButton>
        <UiButton variant="icon" aria-label="Cerrar detalles" @click="requestBack">
          <XIcon :size="18" :stroke-width="2" aria-hidden="true" />
        </UiButton>
      </div>
    </header>

    <!-- Pestañas (topbar) -->
    <div class="mod-detail-tabs" role="tablist" aria-label="Secciones del mod">
      <span class="mod-detail-tabs-indicator" :style="indicatorStyle" aria-hidden="true" />
      <button
        v-for="meta in tabs"
        :key="meta.id"
        type="button"
        role="tab"
        class="mod-detail-tab"
        :class="{ 'is-active': tab === meta.id }"
        :aria-selected="tab === meta.id"
        @click="selectTab(meta.id)"
      >
        {{ meta.label }}
        <span v-if="meta.count > 0" class="mod-detail-tab-badge">{{ meta.count }}</span>
      </button>
    </div>

    <!-- Cuerpo del detalle -->
    <section class="mod-detail-body">
      <!-- Descripción -->
      <template v-if="tab === 'description'">
        <div v-if="loading && project === null" class="mod-detail-skeleton" role="status" aria-label="Cargando ficha del mod">
          <span class="mod-detail-skel-line is-title" aria-hidden="true" />
          <span class="mod-detail-skel-line" aria-hidden="true" />
          <span class="mod-detail-skel-line" aria-hidden="true" />
          <span class="mod-detail-skel-line is-short" aria-hidden="true" />
          <span class="mod-detail-skel-line" aria-hidden="true" />
          <span class="mod-detail-skel-line is-short" aria-hidden="true" />
        </div>

        <div v-else-if="error !== '' && project === null" class="mod-detail-feedback" role="alert">
          <p class="mod-detail-feedback-text">{{ error }}</p>
          <UiButton variant="ghost" @click="retry">Reintentar</UiButton>
        </div>

        <div v-else class="mod-detail-description">
          <article class="mod-detail-card mod-detail-about">
            <header class="mod-detail-card-head">
              <h3 class="mod-detail-card-title">Acerca de {{ projectTitle }}</h3>
              <span v-if="updatedLabel !== ''" class="mod-detail-card-note">
                Actualizado el {{ updatedLabel }}
              </span>
            </header>
            <!-- HTML saneado en Markdown.ts; los enlaces se abren fuera del WebView. -->
            <div class="mod-markdown" @click="onMarkdownClick" v-html="descriptionHtml" />
          </article>

          <aside class="mod-detail-side">
            <section v-if="facts.length > 0" class="mod-detail-side-card">
              <h3 class="mod-detail-side-title">Ficha</h3>
              <dl class="mod-detail-facts">
                <div v-for="fact in facts" :key="fact.label">
                  <dt>{{ fact.label }}</dt>
                  <dd>{{ fact.value }}</dd>
                </div>
              </dl>
            </section>

            <section v-if="project !== null" class="mod-detail-side-card">
              <h3 class="mod-detail-side-title">Compatibilidad</h3>
              <div v-if="project.loaders.length > 0" class="mod-detail-tags">
                <span v-for="loader in project.loaders" :key="loader" class="mod-detail-tag">
                  {{ loaderLabel(loader) }}
                </span>
              </div>
              <div v-if="categories.length > 0" class="mod-detail-tags">
                <span v-for="category in categories" :key="category" class="mod-detail-tag is-muted">
                  {{ category }}
                </span>
              </div>
              <p class="mod-detail-side-label">Versiones de Minecraft</p>
              <p class="mod-detail-side-value">{{ gameVersionsLabel }}</p>
              <p class="mod-detail-side-label">Entorno</p>
              <p class="mod-detail-side-value">{{ environmentText }}</p>
            </section>

            <section v-if="links.length > 0" class="mod-detail-side-card">
              <h3 class="mod-detail-side-title">Enlaces</h3>
              <div class="mod-detail-links">
                <button
                  v-for="link in links"
                  :key="link.url"
                  type="button"
                  class="mod-detail-link"
                  @click="openLink(link.url)"
                >
                  <span>{{ link.label }}</span>
                  <ExternalLinkIcon :size="14" :stroke-width="2" aria-hidden="true" />
                </button>
              </div>
            </section>
          </aside>
        </div>
      </template>

      <!-- Galería: la MISMA galería compartida del dominio Screenshots -->
      <template v-else-if="tab === 'gallery'">
        <div v-if="loading && project === null" class="mod-detail-skeleton is-gallery" role="status" aria-label="Cargando galería">
          <span v-for="index in 8" :key="index" class="mod-detail-skel-thumb" aria-hidden="true" />
        </div>

        <div v-else-if="error !== '' && project === null" class="mod-detail-feedback" role="alert">
          <p class="mod-detail-feedback-text">{{ error }}</p>
          <UiButton variant="ghost" @click="retry">Reintentar</UiButton>
        </div>

        <ShotGallery
          v-else
          title="Galería del proyecto"
          :items="galleryItems"
          empty-title="Este proyecto no tiene galería."
          empty-hint="El autor no subió capturas."
          embedded
          label="Galería del mod"
          :filters="false"
          :page-size="12"
          :show-meta="false"
          :allow-background="true"
          :static-images="galleryStaticImages"
          :static-full-images="galleryStaticFullImages"
        />
      </template>

      <!-- Historial de cambios real -->
      <template v-else-if="tab === 'changelog'">
        <div v-if="loading" class="mod-detail-skeleton" role="status" aria-label="Cargando historial">
          <span v-for="index in 4" :key="index" class="mod-detail-skel-line" aria-hidden="true" />
          <span class="mod-detail-skel-line is-short" aria-hidden="true" />
        </div>

        <div v-else-if="versionsError !== ''" class="mod-detail-feedback" role="alert">
          <p class="mod-detail-feedback-text">{{ versionsError }}</p>
          <UiButton variant="ghost" @click="retry">Reintentar</UiButton>
        </div>

        <div v-else-if="changelogEntries.length === 0" class="mod-detail-feedback" role="status">
          <p class="mod-detail-feedback-text">Este proyecto no publicó notas de cambios.</p>
        </div>

        <template v-else>
          <div class="mod-detail-version-toolbar">
            <UiTextInput
              :model-value="changelogQuery"
              placeholder="Buscar en el historial…"
              aria-label="Buscar en el historial"
              @update:model-value="changelogQuery = $event"
            />
            <UiSelect
              :model-value="changelogGameVersion"
              :options="changelogGameVersionOptions"
              aria-label="Filtrar por versión de Minecraft"
              @update:model-value="changelogGameVersion = $event"
            />
            <UiSelect
              :model-value="changelogLoader"
              :options="changelogLoaderOptions"
              aria-label="Filtrar por loader"
              @update:model-value="changelogLoader = $event"
            />
            <UiSelect
              :model-value="changelogTypeFilter"
              :options="changelogTypeOptions"
              aria-label="Filtrar por canal"
              @update:model-value="changelogTypeFilter = $event"
            />
            <UiSelect
              :model-value="changelogPageSize"
              :options="changelogPageSizeOptions"
              aria-label="Entradas por página"
              @update:model-value="changelogPageSize = $event"
            />
          </div>

          <div class="mod-detail-version-extra">
            <UiSwitch :model-value="changelogShowSnapshots" label="Incluir snapshots" @update:model-value="changelogShowSnapshots = $event" />
          </div>

          <p class="mod-detail-version-count" role="status">
            {{ filteredChangelogVersions.length === changelogEntries.length ? filteredChangelogVersions.length : `${filteredChangelogVersions.length} de ${changelogEntries.length}` }} entradas
          </p>

          <div v-if="filteredChangelogVersions.length === 0" class="mod-detail-feedback" role="status">
            <p class="mod-detail-feedback-text">Sin entradas para esos filtros.</p>
          </div>

          <template v-else>
            <article
              v-for="entry in pagedChangelog"
              :key="entry.id"
              class="mod-detail-changelog-item"
            >
              <header class="mod-detail-changelog-head">
                <div class="mod-detail-changelog-title">
                  <span class="mod-detail-version-pill" :title="entry.versionNumber">{{ entry.versionNumber }}</span>
                  <span class="mod-detail-changelog-name">{{ entry.name }}</span>
                </div>
                <div class="mod-detail-changelog-side">
                  <span class="mod-detail-type" :class="`is-${entry.versionType}`">
                    {{ versionTypeLabel(entry.versionType) }}
                  </span>
                  <span class="mod-detail-changelog-date">{{ formatDate(entry.datePublished) }}</span>
                </div>
              </header>
              <!-- Changelog saneado en ModDetail.ts. -->
              <div class="mod-markdown is-compact" @click="onMarkdownClick" v-html="entry.html" />
            </article>

            <div
              v-if="changelogTotalPages > 1"
              class="mod-detail-pager"
              role="navigation"
              aria-label="Paginación del historial"
            >
              <UiButton variant="ghost" :disabled="changelogPage <= 1" @click="changelogPrev">‹ Anterior</UiButton>
              <span class="mod-detail-page-label" role="status">
                Página {{ changelogPage }} de {{ changelogTotalPages }}
              </span>
              <UiButton variant="ghost" :disabled="changelogPage >= changelogTotalPages" @click="changelogNext">Siguiente ›</UiButton>
            </div>
          </template>
        </template>
      </template>

      <!-- Versiones reales -->
      <template v-else>
        <div v-if="loading" class="mod-detail-skeleton" role="status" aria-label="Cargando versiones">
          <span v-for="index in 5" :key="index" class="mod-detail-skel-row" aria-hidden="true" />
        </div>

        <div v-else-if="versionsError !== ''" class="mod-detail-feedback" role="alert">
          <p class="mod-detail-feedback-text">{{ versionsError }}</p>
          <UiButton variant="ghost" @click="retry">Reintentar</UiButton>
        </div>

        <div v-else-if="versions.length === 0" class="mod-detail-feedback" role="status">
          <p class="mod-detail-feedback-text">Este proyecto todavía no publicó versiones.</p>
        </div>

        <template v-else>
          <div class="mod-detail-version-toolbar">
            <UiTextInput
              :model-value="versionQuery"
              placeholder="Buscar versión o canal…"
              aria-label="Buscar versión"
              @update:model-value="versionQuery = $event"
            />
            <UiSelect
              :model-value="versionGameVersion"
              :options="versionGameVersionOptions"
              aria-label="Filtrar por versión de Minecraft"
              @update:model-value="versionGameVersion = $event"
            />
            <UiSelect
              :model-value="versionLoader"
              :options="versionLoaderOptions"
              aria-label="Filtrar por loader"
              @update:model-value="versionLoader = $event"
            />
            <UiSelect
              :model-value="versionTypeFilter"
              :options="versionTypeOptions"
              aria-label="Filtrar por canal"
              @update:model-value="versionTypeFilter = $event"
            />
            <UiSelect
              :model-value="versionPageSize"
              :options="versionPageSizeOptions"
              aria-label="Versiones por página"
              @update:model-value="versionPageSize = $event"
            />
          </div>

          <div class="mod-detail-version-extra">
            <UiSwitch :model-value="versionShowSnapshots" label="Incluir snapshots" @update:model-value="versionShowSnapshots = $event" />
          </div>

          <p class="mod-detail-version-count" role="status">
            {{ filteredVersions.length === versions.length ? filteredVersions.length : `${filteredVersions.length} de ${versions.length}` }} versiones
          </p>

          <div v-if="filteredVersions.length === 0" class="mod-detail-feedback" role="status">
            <p class="mod-detail-feedback-text">Sin versiones para esos filtros.</p>
          </div>

          <ul v-else class="mod-detail-versions" role="list">
            <li v-for="entry in pagedVersions" :key="entry.id" class="mod-detail-version-row">
              <div class="mod-detail-version-main">
                <div class="mod-detail-version-head">
                  <p class="mod-detail-version-title">{{ entry.name }}</p>
                  <span class="mod-detail-type" :class="`is-${entry.versionType}`">
                    {{ versionTypeLabel(entry.versionType) }}
                  </span>
                </div>
                <div class="mod-detail-version-tags">
                  <span class="mod-detail-version-pill" :title="entry.versionNumber">{{ entry.versionNumber }}</span>
                  <span v-for="loader in entry.loaders.slice(0, 3)" :key="loader" class="mod-detail-version-tag">
                    {{ loaderLabel(loader) }}
                  </span>
                  <span class="mod-detail-version-tag is-muted">
                    {{ gameVersionsSummary(entry.gameVersions) }}
                  </span>
                </div>
                <p class="mod-detail-version-file">{{ fileLabel(entry) }}</p>
              </div>
              <div class="mod-detail-version-side">
                <span class="mod-detail-version-date">{{ formatDate(entry.datePublished) }}</span>
                <UiButton variant="ghost" @click="openVersion(entry)">
                  <ExternalLinkIcon :size="14" :stroke-width="2" aria-hidden="true" />
                  Ver
                </UiButton>
                <UiButton variant="primary" :disabled="!hasDownload(entry)" @click="openInstall(entry)">
                  Instalar
                </UiButton>
              </div>
            </li>
          </ul>

          <div
            v-if="versionsTotalPages > 1"
            class="mod-detail-pager"
            role="navigation"
            aria-label="Paginación de versiones"
          >
            <UiButton variant="ghost" :disabled="versionsPage <= 1" @click="versionsPrev">‹ Anterior</UiButton>
            <span class="mod-detail-page-label" role="status">
              Página {{ versionsPage }} de {{ versionsTotalPages }}
            </span>
            <UiButton variant="ghost" :disabled="versionsPage >= versionsTotalPages" @click="versionsNext">Siguiente ›</UiButton>
          </div>
        </template>
      </template>
    </section>

    <InstallModal
      :open="installModalOpen"
      :title="projectTitle"
      :is-modpack="props.mod.category === 'modpacks'"
      :icon-url="projectIcon"
      :progress="installProgress"
      @close="closeInstall"
      @install="onInstallConfirm"
    />
  </div>
</template>

<script setup lang="ts">
import BackIcon from '@animated-color-icons/lucide-vue/ChevronLeft.vue'
import ExternalLinkIcon from '@animated-color-icons/lucide-vue/ExternalLink.vue'
import XIcon from '@animated-color-icons/lucide-vue/X.vue'
import { UiButton, UiSelect, UiSwitch, UiTextInput } from '@/Common/Components/Ui/Index'
import ShotGallery from '@/Screenshots/Components/ShotGallery/ShotGallery.vue'
import InstallModal from '../InstallModal/InstallModal.vue'
import { useModDetail, type ModDetailProps } from './ModDetail'

const props = defineProps<ModDetailProps>()
const emit = defineEmits<{
  (event: 'back'): void
}>()

const {
  tab,
  tabs,
  selectTab,
  project,
  projectTitle,
  projectIcon,
  projectInitial,
  subtitleLabel,
  descriptionHtml,
  updatedLabel,
  facts,
  links,
  categories,
  gameVersionsLabel,
  environmentText,
  loading,
  error,
  versionsError,
  retry,
  galleryItems,
  galleryStaticImages,
  galleryStaticFullImages,
  changelogEntries,
  providerLabel,
  filteredChangelogVersions,
  changelogQuery,
  changelogGameVersion,
  changelogLoader,
  changelogTypeFilter,
  changelogPageSize,
  changelogShowSnapshots,
  changelogGameVersionOptions,
  changelogLoaderOptions,
  changelogTypeOptions,
  changelogPageSizeOptions,
  pagedChangelog,
  changelogPage,
  changelogTotalPages,
  changelogPrev,
  changelogNext,
  pagedVersions,
  versionsPage,
  versionsTotalPages,
  versions,
  filteredVersions,
  versionQuery,
  versionGameVersion,
  versionLoader,
  versionTypeFilter,
  versionPageSize,
  versionShowSnapshots,
  versionGameVersionOptions,
  versionLoaderOptions,
  versionTypeOptions,
  versionPageSizeOptions,
  versionsPrev,
  versionsNext,
  formatDate,
  versionTypeLabel,
  loaderLabel,
  gameVersionsSummary,
  fileLabel,
  hasDownload,
  openInstall,
  closeInstall,
  installModalOpen,
  installProgress,
  onInstallConfirm,
  openVersion,
  openProject,
  openLink,
  onMarkdownClick,
  requestBack,
  categoryLabel,
  indicatorStyle,
} = useModDetail(props, () => emit('back'))
</script>
<style src="./Styles/ModDetail.scss" scoped lang="scss"></style>
