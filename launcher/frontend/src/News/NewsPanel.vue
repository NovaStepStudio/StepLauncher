<template>
  <div class="news-screen" role="dialog" aria-modal="true" aria-label="Noticias de Minecraft">
    <!-- Barra superior de pantalla completa (no es un modal) -->
    <header class="news-topbar">
      <div class="news-heading">
        <UiButton variant="icon" aria-label="Volver al menú" @click="requestClose">
          <BackIcon :size="18" :stroke-width="2" aria-hidden="true" />
        </UiButton>
        <div class="news-titles">
          <p class="news-overline">Centro de noticias</p>
          <h2 class="news-title">Noticias de Minecraft</h2>
        </div>
        <span v-if="state === 'ready'" class="news-count" role="status">
          {{ sorted.length }} resultados
        </span>
        <!-- Modo desarrollo: avisa de que las versiones salen de News/ local -->
        <span
          v-if="development"
          class="news-count news-dev-tag"
          title="Changelogs en Markdown leídos de launcher/News/"
          >dev · News local</span
        >
      </div>
      <div class="news-topbar-actions">
        <UiButton variant="icon" aria-label="Actualizar noticias" title="Actualizar" @click="refresh">
          <RefreshIcon :size="18" :stroke-width="2" aria-hidden="true" />
        </UiButton>
        <UiButton variant="icon" aria-label="Cerrar noticias" @click="requestClose">
          <XIcon :size="18" :stroke-width="2" aria-hidden="true" />
        </UiButton>
      </div>
    </header>

    <!-- Cargando: esqueleto con la forma del contenido -->
    <div v-if="state === 'loading'" class="news-scroll">
      <div class="news-page" role="status" aria-label="Cargando noticias">
        <div class="news-hero" aria-hidden="true">
          <div class="news-skel news-skel-hero-main" />
          <div class="news-skel news-skel-hero-wide" />
          <div class="news-skel news-skel-hero-small" />
          <div class="news-skel news-skel-hero-small" />
        </div>
        <div class="news-toolbar" aria-hidden="true">
          <div class="news-skel news-skel-line" />
          <div class="news-skel news-skel-search" />
        </div>
        <div class="news-grid" aria-hidden="true">
          <div v-for="n in 8" :key="n" class="news-skel-card">
            <div class="news-skel news-skel-card-image" />
            <div class="news-skel news-skel-text" />
            <div class="news-skel news-skel-text-short" />
          </div>
        </div>
      </div>
    </div>

    <!-- Error con reintento -->
    <div v-else-if="state === 'error'" class="news-scroll">
      <div class="news-feedback" role="alert">
        <p class="news-hint">{{ errorMessage }}</p>
        <UiButton variant="ghost" @click="retry">Reintentar</UiButton>
      </div>
    </div>

    <!-- Noticias desactivadas -->
    <div v-else-if="!newsVisible" class="news-scroll">
      <div class="news-feedback" role="status">
        <p class="news-hint">Las noticias están desactivadas.</p>
        <p class="news-hint">Actívalas en Ajustes > General o en Apariencia > Menú principal.</p>
      </div>
    </div>

    <!-- Sin resultados con los filtros actuales -->
    <div v-else-if="sorted.length === 0" class="news-scroll">
      <div class="news-feedback" role="status">
        <p class="news-hint">Sin resultados para esos filtros.</p>
        <UiButton variant="ghost" @click="clearFilters">Limpiar filtros</UiButton>
      </div>
    </div>

    <!-- Pantalla completa: héroe + barra + filtros + rejilla -->
    <div v-else class="news-scroll news-view">
      <div class="news-page">
        <!-- Héroe como la oficial: grande + ancha + dos pequeñas -->
        <div v-if="heroMain !== null" class="news-hero">
          <a
            v-if="heroMain !== null"
            class="news-hero-main"
            :href="heroMain.readMoreLink !== '' ? heroMain.readMoreLink : undefined"
            :role="articleRole(heroMain)"
            :tabindex="articleTabIndex(heroMain)"
            :aria-label="articleLabel(heroMain)"
            rel="noopener"
            @click.prevent="openArticleItem(heroMain)"
            @auxclick.prevent="openArticleItem(heroMain)"
            @keydown.enter.prevent="openArticleItem(heroMain)"
            @keydown.space.prevent="openArticleItem(heroMain)"
          >
            <img
              v-if="heroMain.bannerUrl !== ''"
              class="news-hero-main-image"
              :src="heroMain.bannerUrl"
              :alt="heroMain.title"
              loading="lazy"
            />
            <span class="news-hero-main-body">
              <span class="news-eyebrow">{{ heroMain.badge }} · {{ displayDate(heroMain) }}</span>
              <span class="news-hero-main-title">{{ heroMain.title }}</span>
              <span class="news-hero-main-text">{{ heroMain.text }}</span>
              <span v-if="heroMain.readMoreLink !== ''" class="news-hero-cta">Leer más <span class="news-external" aria-hidden="true">↗</span></span>
              <button
                v-if="heroMain.patchType !== undefined"
                type="button"
                class="news-link news-doc-toggle"
                @click.stop="openPatchItem(heroMain)"
              >
                Ver notas
                <ChevronIcon
                  class="news-release-chevron"
                  :size="14"
                  :stroke-width="2"
                  aria-hidden="true"
                />
              </button>
              <button
                v-else-if="heroMain.kind === 'release'"
                type="button"
                class="news-link news-doc-toggle"
                @click.stop="openReleaseItem(heroMain)"
              >
                Ver notas
                <ChevronIcon
                  class="news-release-chevron"
                  :size="14"
                  :stroke-width="2"
                  aria-hidden="true"
                />
              </button>
            </span>
          </a>
          <a
            v-if="heroWide !== null"
            class="news-hero-wide"
            :href="heroWide.readMoreLink !== '' ? heroWide.readMoreLink : undefined"
            :role="articleRole(heroWide)"
            :tabindex="articleTabIndex(heroWide)"
            :aria-label="articleLabel(heroWide)"
            rel="noopener"
            @click.prevent="openArticleItem(heroWide)"
            @auxclick.prevent="openArticleItem(heroWide)"
            @keydown.enter.prevent="openArticleItem(heroWide)"
            @keydown.space.prevent="openArticleItem(heroWide)"
          >
            <img
              v-if="heroWide.bannerUrl !== ''"
              class="news-hero-wide-image"
              :src="heroWide.bannerUrl"
              :alt="heroWide.title"
              loading="lazy"
            />
            <span class="news-hero-wide-body">
              <span class="news-eyebrow">{{ heroWide.badge }} · {{ displayDate(heroWide) }}</span>
              <span class="news-hero-wide-title">{{ heroWide.title }}</span>
              <span class="news-hero-wide-text">{{ heroWide.text }}</span>
              <span v-if="heroWide.readMoreLink !== ''" class="news-link">Leer más <span class="news-external" aria-hidden="true">↗</span></span>
              <button
                v-if="heroWide.patchType !== undefined"
                type="button"
                class="news-link news-doc-toggle"
                @click.stop="openPatchItem(heroWide)"
              >
                Ver notas
                <ChevronIcon
                  class="news-release-chevron"
                  :size="14"
                  :stroke-width="2"
                  aria-hidden="true"
                />
              </button>
              <button
                v-else-if="heroWide.kind === 'release'"
                type="button"
                class="news-link news-doc-toggle"
                @click.stop="openReleaseItem(heroWide)"
              >
                Ver notas
                <ChevronIcon
                  class="news-release-chevron"
                  :size="14"
                  :stroke-width="2"
                  aria-hidden="true"
                />
              </button>
            </span>
          </a>
          <a
            v-for="item in heroSmall"
            :key="item.id"
            class="news-hero-small"
            :href="item.readMoreLink !== '' ? item.readMoreLink : undefined"
            :role="articleRole(item)"
            :tabindex="articleTabIndex(item)"
            :aria-label="articleLabel(item)"
            rel="noopener"
            @click.prevent="openArticleItem(item)"
            @auxclick.prevent="openArticleItem(item)"
            @keydown.enter.prevent="openArticleItem(item)"
            @keydown.space.prevent="openArticleItem(item)"
          >
            <img
              v-if="item.cardUrl !== ''"
              class="news-hero-small-image"
              :src="item.cardUrl"
              :alt="item.title"
              loading="lazy"
            />
            <span class="news-hero-small-body">
              <span class="news-hero-small-title">{{ item.title }}</span>
              <span v-if="item.readMoreLink !== ''" class="news-link">Leer más <span class="news-external" aria-hidden="true">↗</span></span>
              <button
                v-if="item.patchType !== undefined"
                type="button"
                class="news-link news-doc-toggle"
                @click.stop="openPatchItem(item)"
              >
                Ver notas
                <ChevronIcon
                  class="news-release-chevron"
                  :size="14"
                  :stroke-width="2"
                  aria-hidden="true"
                />
              </button>
              <button
                v-else-if="item.kind === 'release'"
                type="button"
                class="news-link news-doc-toggle"
                @click.stop="openReleaseItem(item)"
              >
                Ver notas
                <ChevronIcon
                  class="news-release-chevron"
                  :size="14"
                  :stroke-width="2"
                  aria-hidden="true"
                />
              </button>
            </span>
          </a>
        </div>

        <!-- Barra: fuentes + buscador + orden + filtros -->
        <div id="news-grid-top" class="news-toolbar">
          <h3 class="news-subtitle">{{ subtitle }}</h3>
          <div class="news-tools">
            <UiTextInput
              :model-value="query"
              placeholder="Buscar noticias…"
              @update:model-value="setQuery"
            />
            <UiSelect :model-value="sort" :options="sortOptions" @update:model-value="setSort" />
            <UiButton variant="ghost" aria-label="Mostrar filtros" @click="toggleFilters">
              <FilterIcon :size="16" :stroke-width="2" aria-hidden="true" />
              Filtros<template v-if="activeFilterCount > 0"> ({{ activeFilterCount }})</template>
            </UiButton>
          </div>
        </div>

        <!-- Filtros activos (se quitan uno por uno) -->
        <div v-if="activeFilterCount > 0" class="news-active">
          <button
            v-for="game in [...selectedGames]"
            :key="`g-${game}`"
            type="button"
            class="news-active-tag"
            :aria-label="`Quitar filtro ${gameLabel(game)}`"
            @click="toggleGame(game)"
          >
            {{ gameLabel(game) }}
            <XIcon :size="13" :stroke-width="2.4" aria-hidden="true" />
          </button>
          <button
            v-for="edition in [...selectedEditions]"
            :key="`e-${edition}`"
            type="button"
            class="news-active-tag"
            :aria-label="`Quitar filtro ${edition}`"
            @click="toggleEdition(edition)"
          >
            {{ edition }}
            <XIcon :size="13" :stroke-width="2.4" aria-hidden="true" />
          </button>
          <button
            v-for="type in [...selectedPatchTypes]"
            :key="`t-${type}`"
            type="button"
            class="news-active-tag"
            :aria-label="`Quitar filtro ${patchTypeLabel(type)}`"
            @click="togglePatchType(type)"
          >
            {{ patchTypeLabel(type) }}
            <XIcon :size="13" :stroke-width="2.4" aria-hidden="true" />
          </button>
          <button type="button" class="news-active-clear" @click="clearFilters">
            Limpiar todo
          </button>
        </div>

        <!-- Rejilla única: tarjetas de artículos y filas de versiones.
             El flujo denso (`grid-auto-flow: dense` en el scss) hace que las
             tarjetas rellenen los huecos que deja cada fila de versión
             (100% del ancho), así ninguna queda sola con vacío al lado.
             La tarjeta de versión no cambia. -->
        <div class="news-grid">
          <template v-for="item in pagedGrid" :key="item.id">
            <article v-if="item.kind === 'release' && item.bannerUrl === ''" class="news-release">
              <button
                type="button"
                class="news-release-head"
                :aria-label="`Leer notas de ${item.title}`"
                @click="openReleaseItem(item)"
              >
                <span class="news-release-version">{{ item.badge }}</span>
                <span class="news-release-main">
                  <span class="news-release-title">{{ item.title }}</span>
                  <span class="news-release-text">{{ item.text }}</span>
                </span>
                <span class="news-date">{{ displayDate(item) }}</span>
                <ChevronIcon
                  class="news-release-chevron"
                  :size="16"
                  :stroke-width="2"
                  aria-hidden="true"
                />
              </button>
            </article>
            <a
              v-else
              class="news-card"
              :href="item.readMoreLink !== '' ? item.readMoreLink : undefined"
              :role="articleRole(item)"
              :tabindex="articleTabIndex(item)"
              :aria-label="articleLabel(item)"
              rel="noopener"
              @click.prevent="openArticleItem(item)"
              @auxclick.prevent="openArticleItem(item)"
              @keydown.enter.prevent="openArticleItem(item)"
              @keydown.space.prevent="openArticleItem(item)"
            >
            <img
              v-if="item.cardUrl !== ''"
              class="news-card-image"
              :src="item.cardUrl"
              :alt="item.title"
              loading="lazy"
            />
            <span class="news-card-body">
              <span class="news-card-title">{{ item.title }}</span>
              <span class="news-card-text">{{ item.text }}</span>
              <span class="news-card-foot">
                <span class="news-date">{{ displayDate(item) }}</span>
                <span v-if="item.readMoreLink !== ''" class="news-link">Leer más <span class="news-external" aria-hidden="true">↗</span></span>
                <button
                  v-if="item.patchType !== undefined"
                  type="button"
                  class="news-link news-doc-toggle"
                  @click.stop="openPatchItem(item)"
                >
                  Ver notas
                  <ChevronIcon
                    class="news-release-chevron"
                    :size="14"
                    :stroke-width="2"
                    aria-hidden="true"
                  />
                </button>
                <button
                  v-else-if="item.kind === 'release'"
                  type="button"
                  class="news-link news-doc-toggle"
                  @click.stop="openReleaseItem(item)"
                >
                  Ver notas
                  <ChevronIcon
                    class="news-release-chevron"
                    :size="14"
                    :stroke-width="2"
                    aria-hidden="true"
                  />
                </button>
              </span>
            </span>
            </a>
          </template>
        </div>

        <!-- Paginador -->
        <div v-if="totalPages > 1" class="news-pager">
          <UiButton variant="ghost" :disabled="page <= 1" @click="prevPage">
            ‹ Anterior
          </UiButton>
          <span class="news-page-label" role="status">Página {{ page }} de {{ totalPages }}</span>
          <UiButton variant="ghost" :disabled="page >= totalPages" @click="nextPage">
            Siguiente ›
          </UiButton>
        </div>
      </div>
    </div>

    <!-- Filtros laterales (como la oficial: juegos y ediciones por casillas) -->
    <div v-if="filtersOpen" class="news-drawer-scrim" @click="closeFilters" />
    <aside v-if="filtersOpen" class="news-drawer" aria-label="Filtros de noticias">
      <header class="news-drawer-head">
        <h3 class="news-drawer-title">Filtros</h3>
        <UiButton variant="icon" aria-label="Cerrar filtros" @click="closeFilters">
          <XIcon :size="18" :stroke-width="2" aria-hidden="true" />
        </UiButton>
      </header>
      <div class="news-drawer-body">
        <section class="news-filter-group" aria-label="Fuentes de noticias">
          <p class="news-filter-label">Fuentes</p>
          <UiSwitch
            :model-value="enabledFeeds.has('news')"
            label="Noticias y Novedades"
            @update:model-value="setFeedEnabled('news', $event)"
          />
          <UiSwitch
            :model-value="enabledFeeds.has('patch')"
            label="Parches de Minecraft: Java Edition"
            @update:model-value="setFeedEnabled('patch', $event)"
          />
          <UiSwitch
            :model-value="enabledFeeds.has('releases')"
            label="StepLauncher Actualizaciones"
            @update:model-value="setFeedEnabled('releases', $event)"
          />
        </section>
        <section class="news-filter-group" aria-label="Cantidad de contenido">
          <p class="news-filter-label">Contenido</p>
          <UiSelect :model-value="pageSizeValue" :options="pageSizeOptions" @update:model-value="setPageSize" />
        </section>
        <section v-if="availableGames.length > 1" class="news-filter-group">
          <p class="news-filter-label">Juegos</p>
          <UiSwitch
            v-for="game in availableGames"
            :key="game"
            :model-value="selectedGames.has(game)"
            :label="gameLabel(game)"
            @update:model-value="setGameFilter(game, $event)"
          />
        </section>
        <section v-if="availableEditions.length > 1" class="news-filter-group">
          <p class="news-filter-label">Ediciones</p>
          <UiSwitch
            v-for="edition in availableEditions"
            :key="edition"
            :model-value="selectedEditions.has(edition)"
            :label="edition"
            @update:model-value="setEditionFilter(edition, $event)"
          />
        </section>
        <section v-if="availablePatchTypes.length > 1" class="news-filter-group">
          <p class="news-filter-label">Tipo</p>
          <UiSwitch
            v-for="type in availablePatchTypes"
            :key="type"
            :model-value="selectedPatchTypes.has(type)"
            :label="patchTypeLabel(type)"
            @update:model-value="setPatchTypeFilter(type, $event)"
          />
        </section>
      </div>
      <footer class="news-drawer-foot">
        <UiButton variant="ghost" @click="clearFilters">Limpiar todo</UiButton>
        <UiButton variant="primary" @click="closeFilters">Ver {{ sorted.length }} resultados</UiButton>
      </footer>
    </aside>

    <!-- Lector de notas (parches y versiones, pantalla completa) -->
    <PatchReader
      v-if="openReader !== null"
      :item="openReader"
      :kicker="openReader.kind === 'release' ? 'Notas de la versión' : 'Notas del parche'"
      :html="readerDocs[openReader.id] ?? ''"
      :loading="readerLoading[openReader.id] === true"
      @close="closeReader"
    />
  </div>
</template>

<script setup lang="ts">
import BackIcon from '@animated-color-icons/lucide-vue/ChevronLeft.vue'
import XIcon from '@animated-color-icons/lucide-vue/X.vue'
import RefreshIcon from '@animated-color-icons/lucide-vue/RotateCcw.vue'
import FilterIcon from '@animated-color-icons/lucide-vue/SlidersHorizontal.vue'
import ChevronIcon from '@animated-color-icons/lucide-vue/ChevronDown.vue'
import { UiButton, UiSelect, UiSwitch, UiTextInput } from '@/Common/Components/Ui/Index'
import PatchReader from './Components/PatchReader/PatchReader.vue'
import { useNewsPanel } from './NewsPanel'

// Cableado mínimo: cierre hacia el menú y estado del panel.
const emit = defineEmits<{
  (event: 'close'): void
}>()
const {
  state,
  errorMessage,
  enabledFeeds,
  subtitle,
  query,
  sort,
  sortOptions,
  selectedGames,
  selectedEditions,
  selectedPatchTypes,
  filtersOpen,
  availableGames,
  availableEditions,
  availablePatchTypes,
  sorted,
  heroMain,
  heroWide,
  heroSmall,
  pagedGrid,
  page,
  totalPages,
  pageSizeValue,
  pageSizeOptions,
  setPageSize,
  activeFilterCount,
  newsVisible,
  openReader,
  readerDocs,
  readerLoading,
  displayDate,
  gameLabel,
  patchTypeLabel,
  development,
  refresh,
  retry,
  setFeedEnabled,
  setQuery,
  setSort,
  toggleGame,
  toggleEdition,
  togglePatchType,
  setGameFilter,
  setEditionFilter,
  setPatchTypeFilter,
  clearFilters,
  toggleFilters,
  closeFilters,
  openPatchItem,
  openReleaseItem,
  closeReader,
  openArticleItem,
  articleRole,
  articleTabIndex,
  articleLabel,
  prevPage,
  nextPage,
} = useNewsPanel(() => emit('close'))

// Cierra el panel.
function requestClose(): void {
  emit('close')
}
</script>
<style src="./Styles/NewsPanel.scss" scoped lang="scss"></style>
