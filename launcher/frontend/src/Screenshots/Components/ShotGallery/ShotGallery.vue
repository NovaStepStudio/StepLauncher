<template>
  <div
    class="shot-gallery"
    :class="{ 'is-embedded': embedded }"
    :aria-label="label !== '' ? label : 'Galería de capturas'"
  >
    <!-- Cabecera + filtros (se oculta si no hay título ni herramientas) -->
    <div v-if="hasHeader || showFilters" ref="topRef" class="shot-gallery-bar">
      <div class="shot-gallery-titles">
        <p v-if="title !== ''" class="shot-gallery-title">{{ title }}</p>
        <p v-if="subtitle !== ''" class="shot-gallery-subtitle">{{ subtitle }}</p>
      </div>
      <div v-if="showFilters" class="shot-gallery-tools">
        <UiTextInput
          :model-value="query"
          :placeholder="searchPlaceholder !== '' ? searchPlaceholder : 'Buscar captura…'"
          aria-label="Buscar captura por nombre"
          @update:model-value="setQuery"
        />
        <UiSelect
          :model-value="sort"
          :options="sortOptions"
          aria-label="Ordenar capturas"
          @update:model-value="setSort"
        />
        <UiSelect
          :model-value="pageSizeValue"
          :options="pageSizeOptions"
          aria-label="Capturas por página"
          @update:model-value="setPageSize"
        />
      </div>
    </div>

    <!-- Sin capturas (o sin resultados con el filtro actual) -->
    <div v-if="!hasShots" class="shot-gallery-empty" role="status">
      <ImageIcon class="shot-gallery-empty-icon" :size="26" :stroke-width="1.6" aria-hidden="true" />
      <p class="shot-gallery-hint">
        {{ entries.length === 0 ? emptyTitle : 'Sin resultados para esa búsqueda.' }}
      </p>
      <p v-if="entries.length === 0" class="shot-gallery-hint">{{ emptyHint }}</p>
      <UiButton v-else variant="ghost" @click="clearFilters">Limpiar búsqueda</UiButton>
    </div>

    <!-- Rejilla de miniaturas. En incrustada la celda es un div plano (sin
         motion: nada de cascada ni solapes); la normal conserva su entrada
         escalonada con UiMotion. -->
    <div v-else class="shot-gallery-grid">
      <component
        :is="cellTag"
        v-for="(item, index) in paged"
        :key="item.id"
        class="shot-gallery-cell"
        :index="Math.min(index, 7)"
      >
        <button
          type="button"
          class="shot-gallery-card"
          :aria-label="`Ver ${item.name}`"
          @click="openShot(item)"
        >
          <span class="shot-gallery-thumb">
            <img
              v-if="thumbUrlFor(item) !== ''"
              class="shot-gallery-thumb-image"
              :src="thumbUrlFor(item)"
              :alt="item.name"
              loading="lazy"
              draggable="false"
            />
            <span v-else class="shot-gallery-thumb-skel" aria-hidden="true" />
          </span>
          <span class="shot-gallery-card-body">
            <span class="shot-gallery-card-name">{{ item.name }}</span>
            <span v-if="showMeta" class="shot-gallery-card-meta">
              {{ displayShotDate(item.time) }} · {{ formatShotSize(item.size) }}
            </span>
          </span>
        </button>
      </component>
    </div>

    <!-- Paginador (solo si hay más de una página) -->
    <div v-if="totalPages > 1" class="shot-gallery-pager">
      <UiButton variant="ghost" :disabled="page <= 1" @click="prevPage(topRef)">
        ‹ Anterior
      </UiButton>
      <span class="shot-gallery-page-label" role="status">
        Página {{ page }} de {{ totalPages }}
      </span>
      <UiButton variant="ghost" :disabled="page >= totalPages" @click="nextPage(topRef)">
        Siguiente ›
      </UiButton>
    </div>

    <!-- Visor de la captura elegida (navega sobre todo lo filtrado) -->
    <ScreenshotViewer
      v-if="viewerIndex !== null"
      :items="sorted"
      :index="viewerIndex"
      :static-images="staticImages"
      :static-full-images="staticFullImages"
      :show-meta="showMeta"
      :allow-background="allowBackground"
      @close="closeViewer"
      @navigate="navigateViewer"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import ImageIcon from '@animated-color-icons/lucide-vue/Image.vue'
import { UiButton, UiMotion, UiSelect, UiTextInput } from '@/Common/Components/Ui/Index'
import ScreenshotViewer from '../ScreenshotViewer/ScreenshotViewer.vue'
import { useShotGallery, type ShotGalleryProps } from './ShotGallery'

// Cableado mínimo: lista, filtros, paginador y visor.
// Ojo con los props booleanos: Vue los convierte a false si no llegan, así que
// los que queremos true por defecto van en withDefaults (si no, la barra de
// herramientas desaparecería sin avisar).
const props = withDefaults(defineProps<ShotGalleryProps>(), {
  title: '',
  subtitle: '',
  filters: true,
  embedded: false,
  pageSize: 8,
  searchPlaceholder: '',
  label: '',
  showMeta: true,
  allowBackground: true,
})
const {
  query,
  sort,
  sorted,
  paged,
  hasShots,
  hasHeader,
  page,
  totalPages,
  pageSizeValue,
  pageSizeOptions,
  sortOptions,
  setPageSize,
  setQuery,
  setSort,
  clearFilters,
  thumbUrlFor,
  viewerIndex,
  openShot,
  closeViewer,
  navigateViewer,
  nextPage,
  prevPage,
  displayShotDate,
  formatShotSize,
} = useShotGallery(props)

// Lista completa del anfitrión (para distinguir vacío de "sin resultados").
const entries = computed(() => props.items)
// Muestra la barra de herramientas.
const showFilters = computed<boolean>(() => props.filters !== false)
// Título visible (vacío = sin título).
const title = computed<string>(() => props.title)
// Subtítulo visible (vacío = sin subtítulo).
const subtitle = computed<string>(() => props.subtitle)
// Modo incrustado (compacto, dentro de otro panel).
const embedded = computed<boolean>(() => props.embedded)
// Placeholder del buscador.
const searchPlaceholder = computed<string>(() => props.searchPlaceholder)
// Imágenes estáticas del anfitrion (id → URL) para ítems de ejemplo.
const staticImages = computed<Record<string, string> | undefined>(() => props.staticImages)
// Versión completa de las imágenes estáticas para el visor.
const staticFullImages = computed<Record<string, string> | undefined>(() => props.staticFullImages)
// Metadatos de fecha/tamaño en las tarjetas.
const showMeta = computed<boolean>(() => props.showMeta)
// Acción de "Aplicar como fondo" en el visor.
const allowBackground = computed<boolean>(() => props.allowBackground)
// Etiqueta accesible del bloque.
const label = computed<string>(() => props.label)

// Tag de cada celda: div plano en incrustada (sin motion) y UiMotion en la
// galería normal (conserva su entrada escalonada).
const cellTag = computed<string | typeof UiMotion>(() =>
  embedded.value ? 'div' : UiMotion,
)

// Ancla de la rejilla (sube al cambiar de página).
const topRef = ref<HTMLElement | null>(null)
</script>
<style src="./Styles/ShotGallery.scss" scoped lang="scss"></style>