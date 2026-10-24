<template>
  <div class="instances-screen" role="dialog" aria-modal="true" aria-label="Instancias del juego">
    <!-- Barra superior de pantalla completa -->
    <header class="instances-topbar">
      <div class="instances-heading">
        <UiButton variant="icon" aria-label="Volver al menú" @click="requestClose">
          <BackIcon :size="18" :stroke-width="2" aria-hidden="true" />
        </UiButton>
        <div class="instances-titles">
          <p class="instances-overline">Tus espacios de juego</p>
          <h2 class="instances-title">Instancias</h2>
        </div>
        <span v-if="state === 'ready'" class="instances-count" role="status">
          {{ entries.length }} {{ entries.length === 1 ? 'instancia' : 'instancias' }}
        </span>
      </div>
      <div class="instances-topbar-actions">
        <UiButton variant="icon" aria-label="Actualizar instancias" title="Actualizar" @click="refresh">
          <RefreshIcon :size="18" :stroke-width="2" aria-hidden="true" />
        </UiButton>
        <UiButton variant="icon" aria-label="Cerrar instancias" @click="requestClose">
          <XIcon :size="18" :stroke-width="2" aria-hidden="true" />
        </UiButton>
      </div>
    </header>

    <!-- Cargando -->
    <div v-if="state === 'loading'" class="instances-scroll">
      <div class="instances-page" role="status" aria-label="Cargando instancias">
        <div class="instances-summary" aria-hidden="true">
          <div v-for="n in 4" :key="n" class="instances-skel instances-skel-chip" />
        </div>
        <div v-for="n in 6" :key="n" class="instances-skel-card" aria-hidden="true">
          <div class="instances-skel instances-skel-icon" />
          <div class="instances-skel-texts">
            <div class="instances-skel instances-skel-text" />
            <div class="instances-skel instances-skel-text-short" />
          </div>
        </div>
      </div>
    </div>

    <!-- Error -->
    <div v-else-if="state === 'error'" class="instances-scroll">
      <div class="instances-feedback" role="alert">
        <p class="instances-hint">{{ errorMessage }}</p>
        <UiButton variant="ghost" @click="retry">Reintentar</UiButton>
      </div>
    </div>

    <!-- Alta -->
    <div v-else-if="view === 'create'" class="instances-scroll">
      <div class="instances-page">
        <UiButton variant="ghost" class="instances-back" @click="backToList">
          <BackIcon :size="16" :stroke-width="2" aria-hidden="true" />
          Volver a instancias
        </UiButton>
        <InstanceForm @done="afterCreated" @cancel="backToList" />
      </div>
    </div>

    <!-- Detalle -->
    <div v-else-if="view === 'detail'" class="instances-scroll">
      <div class="instances-page is-wide">
        <UiButton variant="ghost" class="instances-back" @click="backToList">
          <BackIcon :size="16" :stroke-width="2" aria-hidden="true" />
          Volver a instancias
        </UiButton>
        <InstanceDetail :key="selectedName" :name="selectedName" @back="backToList" @deleted="afterDeleted" />
      </div>
    </div>

    <!-- Lista -->
    <div v-else class="instances-scroll">
      <div class="instances-page">
        <!-- Resumen de la colección -->
        <div v-if="entries.length > 0" class="instances-summary" aria-label="Resumen">
          <div v-for="item in summary" :key="item.label" class="instances-summary-item">
            <strong>{{ item.value }}</strong>
            <span>{{ item.label }}</span>
          </div>
        </div>

        <!-- Herramientas -->
        <div class="instances-toolbar">
          <h3 class="instances-subtitle">{{ headerSubtitle }}</h3>
          <div class="instances-tools">
            <UiTextInput
              :model-value="query"
              placeholder="Buscar instancia…"
              aria-label="Buscar instancia por nombre, título, grupo o etiqueta"
              @update:model-value="query = $event"
            />
            <UiSelect
              :model-value="groupFilter"
              :options="groupOptions"
              aria-label="Filtrar por grupo"
              @update:model-value="groupFilter = $event"
            />
            <UiSelect
              :model-value="sort"
              :options="sortOptions"
              aria-label="Ordenar instancias"
              @update:model-value="setSort"
            />
            <UiSelect
              :model-value="layout"
              :options="layoutOptions"
              aria-label="Densidad de la lista"
              @update:model-value="setLayout"
            />
            <UiButton variant="primary" @click="openCreate">
              <PlusIcon :size="16" :stroke-width="2" aria-hidden="true" />
              Crear
            </UiButton>
          </div>
        </div>

        <!-- Filtros rápidos por grupo -->
        <div v-if="groupChips.length > 0" class="instances-groups" aria-label="Filtrar por grupo">
          <button
            type="button"
            class="instances-group-chip"
            :class="{ 'is-on': groupFilter === 'all' }"
            :aria-pressed="groupFilter === 'all'"
            @click="groupFilter = 'all'"
          >
            Todas
          </button>
          <button
            v-for="chip in groupChips"
            :key="chip.name"
            type="button"
            class="instances-group-chip"
            :class="{ 'is-on': groupFilter === chip.name }"
            :aria-pressed="groupFilter === chip.name"
            @click="pickGroup(chip.name)"
          >
            {{ chip.name }}
            <span class="instances-group-count">{{ chip.count }}</span>
          </button>
        </div>

        <!-- Creaciones por modpack en curso -->
        <div v-if="provisioning.length > 0" class="instances-provisioning" role="status" aria-label="Creaciones en curso">
          <p v-for="item in provisioning" :key="item.sessionId !== '' ? item.sessionId : item.name" class="instances-provision">
            <span class="instances-provision-spinner" aria-hidden="true" />
            Creando {{ item.title.trim() !== '' ? item.title : item.name }}…
          </p>
        </div>

        <!-- Rejilla de instancias -->
        <div
          v-if="sorted.length > 0"
          class="instances-grid"
          :class="{ 'is-rows': layout === 'rows' }"
          role="list"
          aria-label="Instancias creadas"
        >
          <UiMotion
            v-for="(entry, index) in sorted"
            :key="entry.name"
            :index="Math.min(index, 7)"
          >
            <div role="listitem" class="instances-item">
              <InstanceCard
                :entry="entry"
                :icon-url="iconUrlFor(entry)"
                :banner-url="bannerUrlFor(entry)"
                :loader-label="loaderLabelFor(entry)"
                :play-version="playVersionFor(entry.name)"
                :play-label="playLabelFor(entry)"
                :play-disabled="playDisabledFor(entry)"
                :downloading="downloadForInstance(entry.name)"
                :download-percent="downloadPercentFor(entry.name)"
                :layout="layout"
                @open="openDetail(entry.name)"
                @play="playFromCard(entry.name)"
                @toggle="toggleCardFlag(entry, $event)"
              />
            </div>
          </UiMotion>
        </div>

        <!-- Sin resultados con los filtros actuales -->
        <div v-else-if="entries.length > 0" class="instances-feedback" role="status">
          <SearchIcon class="instances-feedback-icon" :size="26" :stroke-width="1.6" aria-hidden="true" />
          <p class="instances-hint">Sin resultados para esa búsqueda.</p>
          <UiButton variant="ghost" @click="clearFilters">Limpiar búsqueda</UiButton>
        </div>

        <!-- Aún sin instancias -->
        <div v-else class="instances-feedback" role="status">
          <LayoutIcon class="instances-feedback-icon" :size="26" :stroke-width="1.6" aria-hidden="true" />
          <p class="instances-hint">Aún no hay instancias.</p>
          <p class="instances-hint">
            Cada instancia es tu propia carpeta de juego: versiones, mundos, mods y
            capturas separados, compartiendo Java, librerías y recursos.
          </p>
          <UiButton variant="primary" @click="openCreate">Crear instancia</UiButton>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import BackIcon from '@animated-color-icons/lucide-vue/ChevronLeft.vue'
import LayoutIcon from '@animated-color-icons/lucide-vue/LayoutGrid.vue'
import PlusIcon from '@animated-color-icons/lucide-vue/Plus.vue'
import RefreshIcon from '@animated-color-icons/lucide-vue/RotateCcw.vue'
import SearchIcon from '@animated-color-icons/lucide-vue/Search.vue'
import XIcon from '@animated-color-icons/lucide-vue/X.vue'
import { UiButton, UiMotion, UiSelect, UiTextInput } from '@/Common/Components/Ui/Index'
import InstanceCard from './Components/InstanceCard/InstanceCard.vue'
import InstanceDetail from './Components/InstanceDetail/InstanceDetail.vue'
import InstanceForm from './Components/InstanceForm/InstanceForm.vue'
import { useInstancesPanel } from './InstancesPanel'

// Cableado mínimo: cierre hacia el menú y estado del panel.
const emit = defineEmits<{
  (event: 'close'): void
}>()
const {
  entries,
  provisioning,
  state,
  errorMessage,
  view,
  selectedName,
  query,
  groupFilter,
  groupOptions,
  groupChips,
  pickGroup,
  sort,
  setSort,
  sortOptions,
  layout,
  setLayout,
  layoutOptions,
  sorted,
  summary,
  iconUrlFor,
  bannerUrlFor,
  loaderLabelFor,
  playVersionFor,
  playFromCard,
  playLabelFor,
  playDisabledFor,
  downloadForInstance,
  downloadPercentFor,
  toggleCardFlag,
  headerSubtitle,
  refresh,
  retry,
  clearFilters,
  openCreate,
  openDetail,
  afterCreated,
  afterDeleted,
  backToList,
  requestClose,
} = useInstancesPanel(() => emit('close'))
</script>
<style src="./Styles/InstancesPanel.scss" scoped lang="scss"></style>