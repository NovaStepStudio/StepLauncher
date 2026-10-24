<template>
  <div class="version-picker-overlay" @click.self="requestClose">
    <section
      class="version-picker-panel"
      role="dialog"
      aria-modal="true"
      aria-label="Elige la versión"
    >
      <header class="version-picker-head">
        <div class="version-picker-heading">
          <p class="version-picker-eyebrow">{{ activeTab === 'versions' ? 'Versión a jugar' : activeTab === 'profiles' ? 'Forma de jugar' : 'Fallos guardados' }}</p>
          <h2 class="version-picker-title">Elige la versión</h2>
          <p class="version-picker-subtitle">{{ headerSubtitle }}</p>
        </div>
        <UiButton variant="icon" aria-label="Cerrar" @click="requestClose">
          <XIcon :size="18" :stroke-width="2" aria-hidden="true" />
        </UiButton>
      </header>

      <!-- Pestañas: juego directo o perfiles creados -->
      <div class="version-picker-tabs" role="tablist" aria-label="Origen de la versión">
        <span
          class="version-picker-indicator"
          :class="{
            'is-profiles': activeTab === 'profiles',
            'is-crashes': activeTab === 'crashes',
            'is-three': hasCrashes,
          }"
          aria-hidden="true"
        />
        <button
          type="button"
          role="tab"
          :aria-selected="activeTab === 'versions'"
          class="version-picker-tab"
          :class="{ 'is-active': activeTab === 'versions' }"
          @click="selectTab('versions')"
        >
          <GamepadIcon class="version-picker-tab-icon" :size="15" :stroke-width="2" aria-hidden="true" />
          Versiones
          <span class="version-picker-badge">{{ installed.length }}</span>
        </button>
        <button
          type="button"
          role="tab"
          :aria-selected="activeTab === 'profiles'"
          class="version-picker-tab"
          :class="{ 'is-active': activeTab === 'profiles' }"
          @click="selectTab('profiles')"
        >
          <LayersIcon class="version-picker-tab-icon" :size="15" :stroke-width="2" aria-hidden="true" />
          Perfiles
          <span class="version-picker-badge">{{ profiles.length }}</span>
        </button>
        <button
          v-if="hasCrashes"
          type="button"
          role="tab"
          :aria-selected="activeTab === 'crashes'"
          class="version-picker-tab"
          :class="{ 'is-active': activeTab === 'crashes' }"
          @click="selectTab('crashes')"
        >
          <CrashIcon class="version-picker-tab-icon" :size="15" :stroke-width="2" aria-hidden="true" />
          Crashes
          <span class="version-picker-badge">{{ crashHistory.length }}</span>
        </button>
      </div>

      <!-- Pestaña Versiones: juego directo con las instaladas -->
      <template v-if="activeTab === 'versions'">
        <div v-if="installed.length > 0" class="version-picker-toolbar">
          <div class="version-picker-search">
            <UiTextInput
              :model-value="query"
              placeholder="Buscar versión…"
              aria-label="Buscar versión instalada"
              @update:model-value="query = $event"
            />
          </div>
          <div class="version-picker-filter">
            <UiSelect
              :model-value="typeFilter"
              :options="typeOptions"
              aria-label="Filtrar por tipo"
              @update:model-value="typeFilter = $event"
            />
          </div>
          <UiButton
            variant="icon"
            :aria-label="sortNewest ? 'Ordenar de más antigua a más nueva' : 'Ordenar de más nueva a más antigua'"
            :title="sortNewest ? 'Nuevas primero' : 'Antiguas primero'"
            @click="toggleSort"
          >
            <SortIcon :size="16" :stroke-width="2" aria-hidden="true" />
          </UiButton>
        </div>

        <div
          v-if="sortedVersions.length > 0"
          class="version-picker-list"
          role="listbox"
          aria-label="Versiones instaladas"
          @keydown="handleListKeydown"
        >
          <UiMotion
            v-for="(entry, index) in sortedVersions"
            :key="entry.id"
            :index="Math.min(index, 8)"
          >
            <button
              type="button"
              role="option"
              :aria-selected="entry.id === selectedId"
              class="version-picker-row"
              :class="{ 'is-selected': entry.id === selectedId }"
              @click="choose(entry.id)"
              @mouseenter="setHovered(entry.id)"
              @mouseleave="setHovered(null)"
              @focus="setHovered(entry.id)"
              @blur="setHovered(null)"
            >
              <span class="version-picker-dot" :data-type="entry.type" aria-hidden="true" />
              <span class="version-picker-main">
                <strong>{{ entry.id }}</strong>
                <span>{{ versionMeta(entry) }}</span>
              </span>
              <span v-if="entry.id === selectedId" class="version-picker-used">En uso</span>
              <ChevronRightIcon
                v-else
                class="version-picker-reveal"
                :size="16"
                :stroke-width="2"
                aria-hidden="true"
              />
            </button>
          </UiMotion>
        </div>
        <div v-else-if="installed.length > 0" class="version-picker-empty">
          <SearchIcon class="version-picker-empty-icon" :size="22" :stroke-width="1.8" aria-hidden="true" />
          <p class="version-picker-empty-title">Sin resultados</p>
          <p class="version-picker-empty-text">Nada coincide con esa búsqueda.</p>
        </div>
        <div v-else class="version-picker-empty">
          <PackageIcon class="version-picker-empty-icon" :size="22" :stroke-width="1.8" aria-hidden="true" />
          <p class="version-picker-empty-title">Sin versiones instaladas</p>
          <p class="version-picker-empty-text">Descarga una para poder jugar.</p>
        </div>

        <footer class="version-picker-foot">
          <div class="version-picker-current">
            <span class="version-picker-dot" :data-type="previewVersion?.type ?? ''" aria-hidden="true" />
            <span class="version-picker-current-text">
              <strong>{{ previewVersion?.id ?? 'Sin versión' }}</strong>
              <span>{{ previewVersion !== null ? previewVersionMeta : 'Descarga una para poder jugar' }}</span>
            </span>
          </div>
          <div class="version-picker-actions">
            <UiButton variant="ghost" @click="$emit('downloads')">
              <DownloadIcon :size="16" :stroke-width="2" aria-hidden="true" />
              Descargar versiones
            </UiButton>
          </div>
        </footer>
      </template>

      <!-- Pestaña Perfiles: los creados de antemano -->
      <template v-else-if="activeTab === 'profiles'">
        <template v-if="formOpen">
          <ProfileForm
            :initial="editingProfile"
            :taken-names="profiles.map((entry) => entry.name)"
            @done="afterFormSaved"
            @cancel="closeForm"
          />
        </template>
        <template v-else>
        <div v-if="profiles.length > 0" class="version-picker-toolbar version-picker-toolbar-profiles">
          <div class="version-picker-search">
            <UiTextInput
              :model-value="profileQuery"
              placeholder="Buscar perfil…"
              aria-label="Buscar perfil de juego"
              @update:model-value="profileQuery = $event"
            />
          </div>
          <div class="version-picker-filter">
            <UiSelect
              :model-value="profileFilter"
              :options="profileOptions"
              aria-label="Filtrar por modloader"
              @update:model-value="profileFilter = $event"
            />
          </div>
        </div>

        <p v-if="profilesLoading" class="version-picker-status">Cargando perfiles…</p>
        <div v-else-if="profilesError !== ''" class="version-picker-empty">
          <p class="version-picker-empty-title">No se pudieron cargar</p>
          <p class="version-picker-empty-text">{{ profilesError }}</p>
          <UiButton variant="ghost" @click="retryProfiles">Reintentar</UiButton>
        </div>
        <div
          v-else-if="sortedProfiles.length > 0"
          class="version-picker-list"
          role="listbox"
          aria-label="Perfiles de juego"
          @keydown="handleListKeydown"
        >
          <UiMotion
            v-for="(profile, index) in sortedProfiles"
            :key="profile.name"
            :index="Math.min(index, 8)"
          >
            <div
              role="option"
              :aria-selected="profile.name === selectedProfile"
              class="version-picker-profilerow"
              :class="{ 'is-selected': profile.name === selectedProfile }"
            >
              <button
                type="button"
                class="version-picker-choose"
                :aria-label="`Jugar con el perfil ${profile.name}`"
                @click="chooseProfile(profile)"
                @mouseenter="setHoveredProfile(profile.name)"
                @mouseleave="setHoveredProfile(null)"
                @focus="setHoveredProfile(profile.name)"
                @blur="setHoveredProfile(null)"
              >
                <img
                  v-if="profileDisplayIcon(profile) !== ''"
                  class="version-picker-icon"
                  :src="profileDisplayIcon(profile)"
                  :alt="profile.name"
                  draggable="false"
                />
                <span v-else class="version-picker-dot" aria-hidden="true" />
                <span class="version-picker-main">
                  <strong>{{ profile.name }}</strong>
                  <span>{{ profile.version }} · {{ loaderLabel(profile.modLoader) }}</span>
                </span>
                <span v-if="profile.name === selectedProfile" class="version-picker-used">En uso</span>
              </button>
              <span class="version-picker-side">
                <UiButton
                  variant="icon"
                  :aria-label="`Editar ${profile.name}`"
                  :title="`Editar ${profile.name}`"
                  @click="openEditForm(profile)"
                >
                  <EditIcon :size="16" :stroke-width="2" aria-hidden="true" />
                </UiButton>
                <UiButton
                  variant="icon"
                  :aria-label="confirmDeleteName === profile.name ? `Pulsa de nuevo para borrar ${profile.name}` : `Borrar ${profile.name}`"
                  :title="confirmDeleteName === profile.name ? 'Pulsa de nuevo para confirmar' : 'Borrar perfil'"
                  :class="{ 'is-armed': confirmDeleteName === profile.name }"
                  @click="removeProfile(profile)"
                >
                  <TrashIcon :size="16" :stroke-width="2" aria-hidden="true" />
                </UiButton>
              </span>
            </div>
          </UiMotion>
        </div>
        <div v-else-if="profiles.length > 0" class="version-picker-empty">
          <SearchIcon class="version-picker-empty-icon" :size="22" :stroke-width="1.8" aria-hidden="true" />
          <p class="version-picker-empty-title">Sin resultados</p>
          <p class="version-picker-empty-text">Nada coincide con esa búsqueda.</p>
        </div>
        <div v-else class="version-picker-empty">
          <LayersIcon class="version-picker-empty-icon" :size="22" :stroke-width="1.8" aria-hidden="true" />
          <p class="version-picker-empty-title">Sin perfiles creados</p>
          <p class="version-picker-empty-text">Crea uno para guardar tu forma de jugar.</p>
        </div>

        <footer class="version-picker-foot">
          <div class="version-picker-current">
            <img
              v-if="previewProfile !== null && profileDisplayIcon(previewProfile) !== ''"
              class="version-picker-icon"
              :src="profileDisplayIcon(previewProfile)"
              :alt="previewProfile.name"
              draggable="false"
            />
            <span v-else class="version-picker-dot" aria-hidden="true" />
            <span class="version-picker-current-text">
              <strong>{{ previewProfile?.name ?? 'Sin perfil' }}</strong>
              <span v-if="previewProfile !== null">{{ previewProfile.version }} · {{ loaderLabel(previewProfile.modLoader) }}</span>
              <span v-else>Juego directo con la versión elegida</span>
            </span>
          </div>
          <div class="version-picker-actions">
            <UiButton variant="ghost" @click="openCreateForm">
              <PlusIcon :size="16" :stroke-width="2" aria-hidden="true" />
              Crear perfil
            </UiButton>
          </div>
        </footer>
        </template>
      </template>

      <!-- Pestaña Crashes: caídas guardadas (solo si hay) -->
      <template v-else-if="activeTab === 'crashes'">
        <div class="version-picker-crashbar">
          <p class="version-picker-crash-title">Anteriores ({{ crashHistory.length }})</p>
          <UiButton
            v-if="crashHistory.length > 0"
            variant="ghost"
            :aria-label="armedClearCrashes ? 'Pulsa de nuevo para limpiar' : 'Limpiar historial'"
            :title="armedClearCrashes ? 'Pulsa de nuevo para confirmar' : 'Limpiar historial'"
            :class="{ 'is-armed': armedClearCrashes }"
            @click="clearAllCrashes"
          >
            <TrashIcon :size="16" :stroke-width="2" aria-hidden="true" />
            {{ armedClearCrashes ? 'Pulsa de nuevo para limpiar' : 'Limpiar todo' }}
          </UiButton>
        </div>
        <div v-if="crashHistory.length === 0" class="version-picker-empty">
          <CrashIcon class="version-picker-empty-icon" :size="22" :stroke-width="1.8" aria-hidden="true" />
          <p class="version-picker-empty-title">Sin fallos guardados</p>
          <p class="version-picker-empty-text">El historial quedó vacío.</p>
        </div>
        <div v-else class="version-picker-list" role="listbox" aria-label="Historial de crashes">
          <UiMotion
            v-for="(entry, index) in crashHistory"
            :key="entry.id"
            :index="Math.min(index, 8)"
          >
            <button
              type="button"
              role="option"
              :aria-selected="false"
              class="version-picker-row"
              :aria-label="`Ver cierre de ${entry.version !== '' ? entry.version : 'versión desconocida'}`"
              @click="openCrash(entry.id)"
            >
              <span class="version-picker-dot is-crash" aria-hidden="true" />
              <span class="version-picker-main">
                <strong>{{ entry.version !== '' ? entry.version : 'Versión desconocida' }}</strong>
                <span>{{ crashSubtitle(entry) }}</span>
              </span>
              <span class="version-picker-badge">Código {{ entry.exitCode }}</span>
            </button>
          </UiMotion>
        </div>
      </template>
    </section>
  </div>
</template>

<script setup lang="ts">
import ChevronRightIcon from '@animated-color-icons/lucide-vue/ChevronRight.vue'
import DownloadIcon from '@animated-color-icons/lucide-vue/Download.vue'
import EditIcon from '@animated-color-icons/lucide-vue/Pencil.vue'
import GamepadIcon from '@animated-color-icons/lucide-vue/Gamepad2.vue'
import LayersIcon from '@animated-color-icons/lucide-vue/Layers.vue'
import PackageIcon from '@animated-color-icons/lucide-vue/Package.vue'
import PlusIcon from '@animated-color-icons/lucide-vue/Plus.vue'
import SearchIcon from '@animated-color-icons/lucide-vue/Search.vue'
import SortIcon from '@animated-color-icons/lucide-vue/ArrowUpDown.vue'
import TrashIcon from '@animated-color-icons/lucide-vue/Trash2.vue'
import CrashIcon from '@animated-color-icons/lucide-vue/TriangleAlert.vue'
import XIcon from '@animated-color-icons/lucide-vue/X.vue'
import { UiButton, UiMotion, UiSelect, UiTextInput } from '@/Common/Components/Ui/Index'
import ProfileForm from './Components/ProfileForm/ProfileForm.vue'
import { useVersionPicker } from './VersionPicker'

// Cableado mínimo: pestañas, instaladas, filtros, vista previa y avisos hacia el menú.
const emit = defineEmits<{
  (event: 'close'): void
  (event: 'downloads'): void
}>()
const {
  activeTab,
  selectTab,
  hasCrashes,
  crashHistory,
  openCrash,
  crashSubtitle,
  armedClearCrashes,
  clearAllCrashes,
  requestClose,
  installed,
  sortedVersions,
  selectedId,
  query,
  typeFilter,
  typeOptions,
  choose,
  versionMeta,
  profiles,
  sortedProfiles,
  selectedProfile,
  profileQuery,
  profileFilter,
  profileOptions,
  profilesLoading,
  profilesError,
  retryProfiles,
  chooseProfile,
  loaderLabel,
  formOpen,
  editingProfile,
  confirmDeleteName,
  openCreateForm,
  openEditForm,
  afterFormSaved,
  removeProfile,
  closeForm,
  sortNewest,
  toggleSort,
  setHovered,
  setHoveredProfile,
  previewVersion,
  previewVersionMeta,
  previewProfile,
  headerSubtitle,
  handleListKeydown,
  profileDisplayIcon,
} = useVersionPicker(() => emit('close'))
</script>
<style src="./Styles/VersionPicker.scss" scoped lang="scss"></style>
