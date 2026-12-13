<template>
  <div class="mods-screen" role="dialog" aria-modal="true" aria-label="Mods">
    <!-- Barra superior de pantalla completa (se oculta al abrir el detalle) -->
    <header v-if="selectedMod === null" class="mods-topbar">
      <div class="mods-heading">
        <UiButton variant="icon" aria-label="Volver al menú" @click="requestClose">
          <BackIcon :size="18" :stroke-width="2" aria-hidden="true" />
        </UiButton>
        <div class="mods-titles">
          <p class="mods-overline">Descubre contenido</p>
          <h2 class="mods-title">Mods</h2>
        </div>
        <span class="mods-count">{{ resultLabel }}</span>
      </div>
      <div class="mods-topbar-actions">
        <UiButton variant="icon" aria-label="Cerrar mods" @click="requestClose">
          <XIcon :size="18" :stroke-width="2" aria-hidden="true" />
        </UiButton>
      </div>
    </header>

    <!-- Cuerpo: filtros a la izquierda + contenido a la derecha -->
    <div v-if="selectedMod === null" class="mods-body">
      <!-- Filtros: tipos como mosaico y loaders como chips -->
      <aside class="mods-sidebar" aria-label="Filtros de mods">
        <header class="mods-sidebar-head">
          <div class="mods-sidebar-heading">
            <span class="mods-sidebar-icon" aria-hidden="true">
              <FilterIcon :size="15" :stroke-width="2" />
            </span>
            <div class="mods-sidebar-titles">
              <p class="mods-sidebar-kicker">Explorar</p>
              <h3 class="mods-sidebar-title">Filtros</h3>
            </div>
          </div>
          <button
            type="button"
            class="mods-clear"
            :disabled="!hasActiveFilters"
            @click="clearFilters"
          >
            Limpiar
          </button>
        </header>

        <section class="mods-filter-group">
          <div class="mods-filter-head">
            <span>Proveedor</span>
            <span class="mods-filter-count">{{ providerLabel }}</span>
          </div>
          <div class="mods-provider-switch" role="group" aria-label="Proveedor de contenido">
            <button
              v-for="option in MOD_PROVIDERS"
              :key="option.value"
              type="button"
              class="mods-provider-btn"
              :class="{ 'is-on': provider === option.value, 'is-soon': !option.available }"
              :aria-pressed="provider === option.value"
              :aria-disabled="!option.available"
              :disabled="!option.available"
              :title="option.available ? option.label : `${option.label}: próximamente`"
              @click="setProvider(option.value)"
            >
              <img
                class="mods-provider-logo"
                :src="option.icon"
                alt=""
                aria-hidden="true"
                draggable="false"
              />
              <span class="mods-provider-label">{{ option.label }}</span>
              <span v-if="!option.available" class="mods-provider-badge">Pronto</span>
            </button>
          </div>
        </section>

        <section class="mods-filter-group">
          <div class="mods-filter-head">
            <span>Tipo de contenido</span>
            <span v-if="selectedCategories.length > 0" class="mods-filter-count">
              {{ selectedCategories.length }}
            </span>
          </div>
          <div class="mods-category-grid">
            <button
              v-for="option in MOD_CATEGORY_OPTIONS"
              :key="option.value"
              type="button"
              class="mods-category-tile"
              :class="{ 'is-on': selectedCategories.includes(option.value) }"
              :aria-pressed="selectedCategories.includes(option.value)"
              @click="toggleCategory(option.value)"
            >
              <span class="mods-category-tile-icon" aria-hidden="true">
                <component :is="categoryIcon(option.value)" :size="18" :stroke-width="1.9" />
              </span>
              <span class="mods-category-tile-label">{{ option.label }}</span>
              <CheckIcon
                v-if="selectedCategories.includes(option.value)"
                class="mods-category-check"
                :size="13"
                :stroke-width="2.5"
                aria-hidden="true"
              />
            </button>
          </div>
        </section>

        <section class="mods-filter-group">
          <div class="mods-filter-head">
            <span>Versión de Minecraft</span>
            <span v-if="gameVersion !== 'all'" class="mods-filter-count">{{ gameVersion }}</span>
          </div>
          <UiSelect
            :model-value="gameVersion"
            :options="gameVersionOptions"
            placeholder="Todas las versiones"
            aria-label="Filtrar por versión de Minecraft"
            @update:model-value="setGameVersion"
          />
          <UiSwitch
            :model-value="showSnapshots"
            label="Mostrar snapshots"
            @update:model-value="setShowSnapshots"
          />
        </section>

        <section class="mods-filter-group">
          <div class="mods-filter-head">
            <span>Loader</span>
            <span v-if="selectedLoader !== 'all'" class="mods-filter-count">
              {{ selectedLoader }}
            </span>
          </div>
          <div class="mods-loader-list">
            <button
              v-for="option in loaderChoices"
              :key="option.value"
              type="button"
              class="mods-loader-chip"
              :class="{ 'is-on': selectedLoader === option.value }"
              :aria-pressed="selectedLoader === option.value"
              @click="selectedLoader = option.value"
            >
              <LayersIcon
                v-if="option.value === 'all'"
                class="mods-loader-icon"
                :size="16"
                :stroke-width="2"
                aria-hidden="true"
              />
              <img
                v-else
                class="mods-loader-icon"
                :src="option.icon"
                alt=""
                aria-hidden="true"
                draggable="false"
              />
              <span class="mods-loader-label">{{ option.label }}</span>
            </button>
          </div>
        </section>

        <p class="mods-sidebar-note">
          La búsqueda y los filtros se aplican en vivo sobre el catálogo de {{ providerLabel }}.
        </p>
      </aside>

      <!-- Contenido principal -->
      <section :ref="setContentElement" class="mods-content">
        <div class="mods-toolbar">
          <div class="mods-search">
            <UiTextInput
              :model-value="query"
              placeholder="Buscar mods, autores o descripciones…"
              aria-label="Buscar mods"
              @update:model-value="query = $event"
            />
          </div>

          <div class="mods-toolbar-selects">
            <UiSelect
              :model-value="sort"
              :options="MOD_SORT_OPTIONS"
              placeholder="Orden"
              aria-label="Ordenar mods"
              @update:model-value="setSort"
            />

            <UiSelect
              :model-value="pageSize"
              :options="pageSizeOptions"
              placeholder="Por página"
              aria-label="Cantidad de mods por página"
              @update:model-value="setPageSize"
            />
          </div>

          <div class="mods-view" role="group" aria-label="Cambiar vista">
            <button
              type="button"
              class="mods-view-btn"
              :class="{ 'is-on': layout === 'grid' }"
              :aria-pressed="layout === 'grid'"
              @click="setLayout('grid')"
            >
              <LayoutGridIcon :size="14" :stroke-width="2" aria-hidden="true" />
              Grilla
            </button>
            <button
              type="button"
              class="mods-view-btn"
              :class="{ 'is-on': layout === 'rows' }"
              :aria-pressed="layout === 'rows'"
              @click="setLayout('rows')"
            >
              <RowsIcon :size="14" :stroke-width="2" aria-hidden="true" />
              Filas
            </button>
          </div>
        </div>

        <div class="mods-results-bar">
          <span class="mods-result-count" role="status">{{ rangeLabel }}</span>
          <span v-if="activeFiltersLabel !== ''" class="mods-active-count">
            {{ activeFiltersLabel }}
          </span>
        </div>

        <div
          v-if="pagedMods.length > 0"
          class="mods-grid"
          :class="{ 'is-rows': layout === 'rows', 'is-loading': loading }"
          role="list"
          :aria-busy="loading"
          :aria-label="`Mods de ${providerLabel}`"
        >
          <UiMotion
            v-for="(mod, index) in pagedMods"
            :key="mod.id"
            :index="Math.min(index, 7)"
          >
            <div role="listitem" class="mods-grid-item">
              <ModCard :mod="mod" :layout="layout" @view-more="openDetail(mod)" />
            </div>
          </UiMotion>
        </div>

        <div v-else-if="error !== ''" class="mods-empty" role="alert">
          <p class="mods-hint">{{ error }}</p>
          <UiButton variant="ghost" @click="retry">Reintentar</UiButton>
        </div>

        <div v-else-if="loading" class="mods-grid is-skeleton" role="status" aria-label="Cargando mods">
          <div v-for="index in 8" :key="index" class="mods-skeleton-card" aria-hidden="true">
            <span class="mods-skeleton-icon" />
            <span class="mods-skeleton-body">
              <span class="mods-skeleton-line is-title" />
              <span class="mods-skeleton-line" />
              <span class="mods-skeleton-line is-short" />
            </span>
          </div>
        </div>

        <div v-else class="mods-empty" role="status">
          <SearchIcon class="mods-empty-icon" :size="26" :stroke-width="1.6" aria-hidden="true" />
          <p class="mods-hint">Sin resultados para esa búsqueda o esos filtros.</p>
          <UiButton v-if="hasActiveFilters" variant="ghost" @click="clearFilters">Limpiar filtros</UiButton>
        </div>

        <nav
          v-if="totalCount > 0 && pagedMods.length > 0"
          class="mods-paginator"
          aria-label="Paginación de mods"
        >
          <button
            type="button"
            class="mods-page-btn"
            :disabled="currentPage <= 1"
            aria-label="Página anterior"
            @click="prevPage"
          >
            ‹
          </button>
          <button
            v-for="(page, index) in pageNumbers"
            :key="`${page}-${index}`"
            type="button"
            class="mods-page-btn"
            :class="{ 'is-current': page === currentPage }"
            :disabled="page === 'ellipsis'"
            :aria-current="page === currentPage ? 'page' : undefined"
            @click="page !== 'ellipsis' && setPage(page)"
          >
            {{ page === 'ellipsis' ? '…' : page }}
          </button>
          <button
            type="button"
            class="mods-page-btn"
            :disabled="currentPage >= totalPages"
            aria-label="Página siguiente"
            @click="nextPage"
          >
            ›
          </button>
        </nav>
      </section>
    </div>

    <ModDetail
      v-if="selectedMod !== null"
      :mod="selectedMod"
      @back="closeDetail"
    />
  </div>
</template>

<script setup lang="ts">
import { watch } from 'vue'
import BackIcon from '@animated-color-icons/lucide-vue/ChevronLeft.vue'
import CheckIcon from '@animated-color-icons/lucide-vue/Check.vue'
import FilterIcon from '@animated-color-icons/lucide-vue/Filter.vue'
import XIcon from '@animated-color-icons/lucide-vue/X.vue'
import SearchIcon from '@animated-color-icons/lucide-vue/Search.vue'
import LayoutGridIcon from '@animated-color-icons/lucide-vue/LayoutGrid.vue'
import RowsIcon from '@animated-color-icons/lucide-vue/Rows3.vue'
import PuzzleIcon from '@animated-color-icons/lucide-vue/Puzzle.vue'
import SparklesIcon from '@animated-color-icons/lucide-vue/Sparkles.vue'
import PackageIcon from '@animated-color-icons/lucide-vue/Package.vue'
import ImageIcon from '@animated-color-icons/lucide-vue/Image.vue'
import LayersIcon from '@animated-color-icons/lucide-vue/Layers.vue'
import { UiButton, UiMotion, UiSelect, UiSwitch, UiTextInput } from '@/Common/Components/Ui/Index'
import ModCard from './Components/ModCard/ModCard.vue'
import ModDetail from './Components/ModDetail/ModDetail.vue'
import { useModsPanel } from './ModsPanel'
import type { ModCategory } from './Types'

const props = defineProps<{ initialProjectId?: string }>()

const emit = defineEmits<{ (event: 'close'): void }>()

const {
  query,
  selectedCategories,
  sort,
  selectedLoader,
  layout,
  pageSize,
  provider,
  providerLabel,
  gameVersion,
  showSnapshots,
  setShowSnapshots,
  loaderChoices,
  pageSizeOptions,
  gameVersionOptions,
  MOD_CATEGORY_OPTIONS,
  MOD_SORT_OPTIONS,
  MOD_PROVIDERS,
  pagedMods,
  totalPages,
  currentPage,
  pageNumbers,
  totalCount,
  resultLabel,
  rangeLabel,
  activeFiltersLabel,
  hasActiveFilters,
  setContentElement,
  loading,
  error,
  retry,
  toggleCategory,
  setSort,
  setLayout,
  setPageSize,
  setProvider,
  setGameVersion,
  setPage,
  prevPage,
  nextPage,
  clearFilters,
  requestClose,
  selectedMod,
  openDetail,
  openDetailById,
  closeDetail,
} = useModsPanel(() => emit('close'))

// Si se proporcionó un proyecto inicial, se abre directamente su ficha.
watch(() => props.initialProjectId, (projectId) => {
  if (projectId && projectId.trim() !== '') {
    openDetailById(projectId.trim())
  }
}, { immediate: true })

// Icono de cada tipo de contenido del mosaico.
function categoryIcon(value: ModCategory) {
  switch (value) {
    case 'mods':
      return PuzzleIcon
    case 'shaders':
      return SparklesIcon
    case 'modpacks':
      return PackageIcon
    case 'resourcepacks':
      return ImageIcon
  }
}
</script>
<style src="./Styles/ModsPanel.scss" scoped lang="scss"></style>
