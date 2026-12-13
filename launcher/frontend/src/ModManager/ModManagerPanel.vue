<template>
  <div class="modmanager-screen" role="dialog" aria-modal="true" aria-label="Gestión de mods">
    <header class="modmanager-topbar">
      <div class="modmanager-heading">
        <UiButton
          variant="icon"
          :aria-label="selectedMod === null ? 'Cerrar gestión de mods' : 'Volver al listado de mods'"
          @click="selectedMod === null ? requestClose() : closeDetail()"
        >
          <BackIcon :size="18" :stroke-width="2" aria-hidden="true" />
        </UiButton>
        <template v-if="selectedMod !== null">
          <span class="modmanager-heading-icon" aria-hidden="true">
            <img
              v-if="remoteProject !== null && remoteProject.iconUrl !== ''"
              :src="remoteProject.iconUrl"
              alt=""
              loading="lazy"
              draggable="false"
            />
            <img
              v-else-if="iconFor(selectedMod) !== ''"
              :src="iconFor(selectedMod)"
              alt=""
              loading="lazy"
              draggable="false"
            />
            <span v-else>{{ detailTitle.charAt(0).toUpperCase() }}</span>
          </span>
          <div class="modmanager-titles">
            <p class="modmanager-overline">Mod instalado</p>
            <h2 class="modmanager-title">{{ detailTitle }}</h2>
            <p class="modmanager-subtitle">{{ detailSubtitle }}</p>
          </div>
        </template>
        <template v-else>
          <div class="modmanager-titles">
            <p class="modmanager-overline">Gestión del juego</p>
            <h2 class="modmanager-title">Mods instalados</h2>
          </div>
          <span class="modmanager-count" role="status">{{ total }} mods</span>
        </template>
      </div>
      <div class="modmanager-topbar-actions">
        <template v-if="selectedMod === null">
          <UiButton variant="icon" aria-label="Actualizar" title="Actualizar" :disabled="loading" @click="refresh">
            <RefreshIcon :size="18" :stroke-width="2" aria-hidden="true" />
          </UiButton>
          <UiButton variant="icon" aria-label="Cerrar gestión de mods" @click="requestClose">
            <XIcon :size="18" :stroke-width="2" aria-hidden="true" />
          </UiButton>
        </template>
        <template v-else>
          <UiButton variant="ghost" v-if="canOpenModrinth" @click="openModrinth">
            <ExternalLinkIcon :size="15" :stroke-width="2" aria-hidden="true" />
            <span>Ver en Modrinth</span>
          </UiButton>
          <UiButton variant="icon" aria-label="Cerrar gestión de mods" @click="requestClose">
            <XIcon :size="18" :stroke-width="2" aria-hidden="true" />
          </UiButton>
        </template>
      </div>
    </header>

    <div class="modmanager-body" v-if="selectedMod === null">
      <section class="modmanager-filters">
      <div class="modmanager-target">
        <label class="modmanager-label" for="modmanager-target">Destino</label>
        <UiSelect
          id="modmanager-target"
          :model-value="target"
          :options="targetOptions"
          placeholder="Destino"
          aria-label="Destino de los mods"
          @update:model-value="target = $event"
        />
      </div>

      <div class="modmanager-search">
        <UiTextInput
          :model-value="query"
          placeholder="Buscar mods instalados…"
          aria-label="Buscar mods instalados"
          @update:model-value="query = $event"
        />
      </div>

      <UiSelect
        :model-value="pageSize"
        :options="pageSizeOptions"
        aria-label="Cantidad de mods por página"
        @update:model-value="pageSize = $event"
      />
    </section>

    <div
      v-if="loading && pagedMods.length > 0 && errorMessage === ''"
      class="modmanager-loadingbar"
      role="status"
      aria-live="polite"
      aria-label="Leyendo el destino"
    >
      <div class="modmanager-loadingbar-track" aria-hidden="true">
        <div class="modmanager-loadingbar-fill" />
      </div>
      <span class="modmanager-loadingbar-text">Leyendo el destino…</span>
    </div>

    <p v-if="errorMessage !== ''" class="modmanager-error" role="alert">{{ errorMessage }}</p>
    <div
      v-if="loading && pagedMods.length === 0 && errorMessage === ''"
      class="modmanager-skeleton"
      role="status"
      aria-label="Cargando mods instalados"
    >
      <span v-for="index in 6" :key="index" class="modmanager-skel-row" aria-hidden="true" />
    </div>
    <p v-else-if="loading && pagedMods.length === 0" class="modmanager-hint" role="status">Leyendo el destino…</p>

    <template v-else-if="pagedMods.length > 0">
      <ul class="modmanager-list" role="list">
        <li v-for="mod in pagedMods" :key="keyOf(mod)" class="modmanager-row-wrap" role="listitem">
          <div class="modmanager-row" @click="openDetail(mod)">
            <span class="modmanager-icon" aria-hidden="true">
              <img v-if="iconFor(mod) !== ''" :src="iconFor(mod)" alt="" loading="lazy" draggable="false" />
              <span v-else>{{ (mod.modrinthTitle || mod.title || mod.name).charAt(0).toUpperCase() }}</span>
            </span>
            <span class="modmanager-text">
              <strong>{{ mod.modrinthTitle || mod.title || mod.name }}</strong>
              <span>{{ sizeLabel(mod) }} · {{ mod.name }}</span>
            </span>
            <UiSwitch
              :model-value="mod.enabled"
              :aria-label="`${mod.enabled ? 'Apagar' : 'Encender'} ${mod.title || mod.name}`"
              @update:model-value="toggle(mod)"
              @click.stop
            />
            <UiButton v-if="!isAndroid" variant="ghost" title="Abrir en el explorador" @click.stop="reveal(mod)">
              <FolderIcon :size="15" :stroke-width="2" aria-hidden="true" />
              <span>Abrir</span>
            </UiButton>
            <UiButton
              variant="ghost"
              :class="{ 'modmanager-armed': armedRemove === keyOf(mod) }"
              title="Borrar el mod"
              @click.stop="remove(mod)"
            >
              <TrashIcon :size="15" :stroke-width="2" aria-hidden="true" />
              <span>{{ armedRemove === keyOf(mod) ? 'Confirmar' : 'Borrar' }}</span>
            </UiButton>
            <UiButton variant="ghost" title="Duplicar el mod" @click.stop="duplicateRow(mod)">
              <ExternalLinkIcon :size="15" :stroke-width="2" aria-hidden="true" />
              <span>Duplicar</span>
            </UiButton>
            <UiButton variant="ghost" title="Mover el mod" @click.stop="startMove(mod)">
              <FolderIcon :size="15" :stroke-width="2" aria-hidden="true" />
              <span>Mover</span>
            </UiButton>
          </div>
          <div v-if="movingKey === keyOf(mod)" class="modmanager-movebar" @click.stop>
            <UiSelect
              :model-value="moveTarget"
              :options="moveOptions"
              placeholder="Mover a…"
              aria-label="Destino al que mover el mod"
              @update:model-value="moveTarget = $event"
            />
            <UiButton variant="ghost" :disabled="moveTarget === ''" @click="moveRow(mod)">Mover</UiButton>
            <UiButton variant="ghost" @click="cancelMove">Cancelar</UiButton>
          </div>
        </li>
      </ul>

      <nav v-if="totalPages > 1" class="modmanager-paginator" role="navigation" aria-label="Paginación de mods">
        <UiButton variant="ghost" :disabled="currentPage <= 1" @click="prevPage">‹</UiButton>
        <span class="modmanager-page-label" role="status">Página {{ currentPage }} de {{ totalPages }}</span>
        <UiButton variant="ghost" :disabled="currentPage >= totalPages" @click="nextPage">›</UiButton>
      </nav>

      <p v-if="disabledCount > 0" class="modmanager-note" role="status">
        {{ disabledCount }} mod{{ disabledCount === 1 ? '' : 's' }} apagado{{ disabledCount === 1 ? '' : 's' }}.
      </p>
    </template>

    <p v-else class="modmanager-hint" role="status">
      {{ loading ? 'Leyendo el destino…' : 'Sin mods instalados en este destino.' }}
    </p>
    </div>

    <div class="modmanager-body" v-else>
      <section v-if="selectedMod !== null" class="modmanager-detail-wrap">
        <div class="modmanager-detail-grid">
          <div class="modmanager-detail-content">
            <div
              v-if="remoteProject !== null || remoteLoading"
              class="modmanager-detail-tabs"
              role="tablist"
              aria-label="Secciones del mod"
            >
              <button
                type="button"
                class="modmanager-detail-tab"
                :class="{ 'is-active': detailTab === 'description' }"
                :aria-selected="detailTab === 'description'"
                @click="selectDetailTab('description')"
              >
                Descripción
              </button>
              <button
                v-if="remoteProject === null || (remoteProject.gallery?.length ?? 0) > 0"
                type="button"
                class="modmanager-detail-tab"
                :class="{ 'is-active': detailTab === 'gallery' }"
                :aria-selected="detailTab === 'gallery'"
                @click="selectDetailTab('gallery')"
              >
                Galería
              </button>
            </div>

            <article class="modmanager-card modmanager-about">
              <header v-if="detailTab === 'description'" class="modmanager-card-head">
                <h3 class="modmanager-card-title">Acerca de {{ detailTitle }}</h3>
                <span v-if="remoteLoading" class="modmanager-card-note">Cargando ficha…</span>
                <span v-else-if="remoteError !== ''" class="modmanager-card-note">{{ remoteError }}</span>
              </header>

              <div v-if="detailTab === 'description'">
                <div v-if="detailMarkdownHtml !== ''" class="mod-markdown" @click="onMarkdownClick" v-html="detailMarkdownHtml" />
                <p v-else class="modmanager-hint" role="status">
                  Sin descripción disponible para este mod.
                </p>
              </div>

              <template v-else-if="detailTab === 'gallery'">
                <div v-if="remoteLoading" class="modmanager-hint" role="status">Cargando galería…</div>
                <ShotGallery
                  v-else
                  title="Galería del proyecto"
                  :items="detailGalleryItems"
                  empty-title="Este proyecto no tiene galería."
                  empty-hint="El autor no subió capturas a Modrinth."
                  embedded
                  label="Galería del mod"
                  :filters="false"
                  :page-size="8"
                  :show-meta="false"
                  :allow-background="true"
                  :static-images="detailGalleryThumbs"
                  :static-full-images="detailGalleryFulls"
                />
              </template>
            </article>

            <p
              v-if="detailMarkdownHtml === '' && detailGalleryItems.length === 0 && !remoteLoading && detailDescription === '' && selectedMod.modrinthTitle === '' && selectedMod.categories.length === 0"
              class="modmanager-hint"
              role="status"
            >
              Sin metadatos de Modrinth guardados localmente para este mod.
            </p>
          </div>

          <aside class="modmanager-side">
            <section v-if="detailFacts.length > 0" class="modmanager-side-card modmanager-side-card-wide">
              <h3 class="modmanager-side-title">Ficha</h3>
              <dl class="modmanager-facts">
                <div v-for="fact in detailFacts" :key="fact.label">
                  <dt>{{ fact.label }}</dt>
                  <dd>{{ fact.value }}</dd>
                </div>
              </dl>
            </section>

            <section
              v-if="selectedMod.modrinthLoader !== '' || selectedMod.categories.length > 0"
              class="modmanager-side-card"
            >
              <h3 class="modmanager-side-title">Compatibilidad</h3>
              <div v-if="selectedMod.modrinthLoader !== ''" class="modmanager-tags">
                <span class="modmanager-tag">{{ modrinthLoaderLabel(selectedMod.modrinthLoader) }}</span>
              </div>
              <div v-if="selectedMod.categories.length > 0" class="modmanager-tags">
                <span
                  v-for="category in selectedMod.categories"
                  :key="category"
                  class="modmanager-tag is-muted"
                >
                  {{ category }}
                </span>
              </div>
            </section>

            <section
              class="modmanager-side-card"
              :class="{
                'modmanager-side-card-wide':
                  !(selectedMod.modrinthLoader !== '' || selectedMod.categories.length > 0),
              }"
            >
              <h3 class="modmanager-side-title">Acciones</h3>
              <div class="modmanager-actions">
                <UiSwitch
                  :model-value="selectedMod.enabled"
                  label="Activo"
                  @update:model-value="toggle(selectedMod)"
                  @click.stop
                />
                <UiButton v-if="!isAndroid" variant="ghost" @click="reveal(selectedMod)">Abrir carpeta</UiButton>
                <UiButton
                  variant="ghost"
                  :class="{ 'modmanager-armed': armedRemove === keyOf(selectedMod) }"
                  @click="remove(selectedMod)"
                >
                  {{ armedRemove === keyOf(selectedMod) ? 'Confirmar borrado' : 'Borrar' }}
                </UiButton>
              </div>
            </section>

            <section class="modmanager-side-card modmanager-side-card-wide">
              <h3 class="modmanager-side-title">Enlaces</h3>
              <div class="modmanager-links">
                <button
                  v-for="link in remoteLinks"
                  :key="link.url"
                  type="button"
                  class="modmanager-link"
                  @click="openExternalUrl(link.url)"
                >
                  <span>{{ link.label }}</span>
                  <ExternalLinkIcon :size="14" :stroke-width="2" aria-hidden="true" />
                </button>
                <button
                  v-if="canOpenModrinth"
                  type="button"
                  class="modmanager-link"
                  @click="openModrinth"
                >
                  <span>Modrinth (más actualizado)</span>
                  <ExternalLinkIcon :size="14" :stroke-width="2" aria-hidden="true" />
                </button>
                <button type="button" class="modmanager-link" @click="browseMods">
                  <span>Abrir navegador de Mods</span>
                  <ExternalLinkIcon :size="14" :stroke-width="2" aria-hidden="true" />
                </button>
              </div>
            </section>
          </aside>
        </div>
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
import BackIcon from '@animated-color-icons/lucide-vue/ChevronLeft.vue'
import ExternalLinkIcon from '@animated-color-icons/lucide-vue/ExternalLink.vue'
import FolderIcon from '@animated-color-icons/lucide-vue/FolderOpen.vue'
import RefreshIcon from '@animated-color-icons/lucide-vue/RotateCcw.vue'
import TrashIcon from '@animated-color-icons/lucide-vue/Trash2.vue'
import XIcon from '@animated-color-icons/lucide-vue/X.vue'
import { UiButton, UiSelect, UiSwitch, UiTextInput } from '@/Common/Components/Ui/Index'
import { isAndroid } from '@/Common/Composables/Platform'
import { modrinthLoaderLabel } from '@/Mods/Index'
import ShotGallery from '@/Screenshots/Components/ShotGallery/ShotGallery.vue'
import { useModManagerPanel } from './ModManagerPanel'

// Cableado mínimo: cierre hacia el menú y estado del panel.
const emit = defineEmits<{ (event: 'close'): void; (event: 'browse-mods', projectId?: string): void }>()
const {
  target,
  targetOptions,
  loading,
  errorMessage,
  query,
  pageSize,
  currentPage,
  totalPages,
  pagedMods,
  total,
  disabledCount,
  armedRemove,
  keyOf,
  iconFor,
  sizeLabel,
  refresh,
  toggle,
  remove,
  reveal,
  prevPage,
  nextPage,
  selectedMod,
  openDetail,
  closeDetail,
  detailTitle,
  detailSubtitle,
  detailDescription,
  detailFacts,
  detailTab,
  selectDetailTab,
  detailMarkdownHtml,
  detailGalleryItems,
  detailGalleryThumbs,
  detailGalleryFulls,
  remoteProject,
  remoteLoading,
  remoteError,
  remoteLinks,
  openExternalUrl,
  onMarkdownClick,
  canOpenModrinth,
  openModrinth,
  movingKey,
  moveTarget,
  moveOptions,
  moveRow,
  startMove,
  cancelMove,
  duplicateRow,
} = useModManagerPanel(() => emit('close'))

// Tamaños por página (value string para UiSelect).
const pageSizeOptions = [
  { value: '10', label: '10 por página' },
  { value: '25', label: '25 por página' },
  { value: '50', label: '50 por página' },
  { value: '100', label: '100 por página' },
]

function requestClose(): void {
  emit('close')
}

function browseMods(): void {
  const mod = selectedMod.value
  emit('browse-mods', mod?.projectId || mod?.slug || '')
}
</script>

<style src="./Styles/ModManagerPanel.scss" scoped lang="scss"></style>
