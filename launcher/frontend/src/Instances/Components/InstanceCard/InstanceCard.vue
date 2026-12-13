<template>
  <article
    class="instance-card"
    :class="{
      'is-rows': layout === 'rows',
      'is-busy': downloading,
      'has-banner': layout === 'rows' && bannerUrl !== '',
      'is-menu-open': menuOpen,
    }"
    :aria-label="title"
  >
    <!-- Fondo de la tarjeta (solo en la vista de tarjetas) -->
    <span v-if="layout === 'cards'" class="instance-card-banner" aria-hidden="true">
      <img
        v-if="bannerUrl !== ''"
        class="instance-card-banner-image"
        :src="bannerUrl"
        alt=""
        loading="lazy"
        draggable="false"
      />
      <span class="instance-card-banner-top">
        <span v-if="entry.group.trim() !== ''" class="instance-card-group">{{ entry.group }}</span>
        <span class="instance-card-quick">
          <button
            type="button"
            class="instance-card-tool"
            :class="{ 'is-on': entry.pinned }"
            :aria-label="flagLabel('pinned')"
            :title="flagTitle('pinned')"
            @click="$emit('toggle', 'pinned')"
          >
            <PinIcon :size="14" :stroke-width="2" aria-hidden="true" />
          </button>
          <button
            type="button"
            class="instance-card-tool"
            :class="{ 'is-on': entry.favorite }"
            :aria-label="flagLabel('favorite')"
            :title="flagTitle('favorite')"
            @click="$emit('toggle', 'favorite')"
          >
            <StarIcon :size="14" :stroke-width="2" aria-hidden="true" />
          </button>
        </span>
      </span>
    </span>

    <!-- Fondo de la tarjeta en la vista en filas (va detrás del contenido). -->
    <span v-if="layout === 'rows' && bannerUrl !== ''" class="instance-card-banner-bg" aria-hidden="true">
      <img
        class="instance-card-banner-bg-image"
        :src="bannerUrl"
        alt=""
        loading="lazy"
        draggable="false"
      />
      <span class="instance-card-banner-bg-overlay" aria-hidden="true"></span>
    </span>

    <!-- Cuerpo de la tarjeta -->
    <div class="instance-card-content">
      <!-- Identidad: icono + título + menú de opciones -->
      <div class="instance-card-identity">
        <button
          type="button"
          class="instance-card-open"
          :aria-label="`Abrir ${title}`"
          @click="$emit('open')"
        >
          <span class="instance-card-icon" aria-hidden="true">
            <img
              v-if="iconUrl !== ''"
              class="instance-card-icon-image"
              :src="iconUrl"
              alt=""
              loading="lazy"
              draggable="false"
            />
            <PackageIcon v-else :size="22" :stroke-width="1.8" aria-hidden="true" />
          </span>
          <span class="instance-card-body">
            <span class="instance-card-titles">
              <strong>{{ title }}</strong>
              <span v-if="!usesKeyAsTitle" class="instance-card-key">{{ entry.name }}</span>
              <span v-if="layout === 'cards' && playVersion !== ''" class="instance-card-key">
                {{ playVersion }}
              </span>
            </span>
          </span>
        </button>

        <div class="instance-card-menu-anchor">
          <span v-if="layout === 'rows'" class="instance-card-row-quick">
            <button
              type="button"
              class="instance-card-tool is-plain"
              :class="{ 'is-on': entry.pinned }"
              :aria-label="flagLabel('pinned')"
              :title="flagTitle('pinned')"
              @click="$emit('toggle', 'pinned')"
            >
              <PinIcon :size="14" :stroke-width="2" aria-hidden="true" />
            </button>
            <button
              type="button"
              class="instance-card-tool is-plain"
              :class="{ 'is-on': entry.favorite }"
              :aria-label="flagLabel('favorite')"
              :title="flagTitle('favorite')"
              @click="$emit('toggle', 'favorite')"
            >
              <StarIcon :size="14" :stroke-width="2" aria-hidden="true" />
            </button>
          </span>
          <button
            type="button"
            class="instance-card-menu-trigger"
            aria-label="Administrar instancia"
            title="Administrar"
            @click.stop="toggleMenu"
          >
            <MoreVerticalIcon :size="17" :stroke-width="2" aria-hidden="true" />
          </button>
          <span v-if="menuOpen" class="instance-card-menu-backdrop" aria-hidden="true" @click="closeMenu"></span>
          <div v-if="menuOpen" class="instance-card-menu" role="menu">
            <button v-if="!isAndroid" type="button" role="menuitem" class="instance-card-menu-item" @click.stop="handleOpenFolder">
              <FolderOpenIcon :size="15" :stroke-width="2" aria-hidden="true" />
              Abrir carpeta
            </button>
            <button type="button" role="menuitem" class="instance-card-menu-item" @click.stop="handleEdit">
              <PencilIcon :size="15" :stroke-width="2" aria-hidden="true" />
              Editar
            </button>
            <button type="button" role="menuitem" class="instance-card-menu-item" @click.stop="openClone">
              <CopyIcon :size="15" :stroke-width="2" aria-hidden="true" />
              Clonar
            </button>
            <button
              type="button"
              role="menuitem"
              class="instance-card-menu-item is-danger"
              @click.stop="remove"
            >
              <TrashIcon :size="15" :stroke-width="2" aria-hidden="true" />
              {{ confirmDelete ? 'Confirmar borrado' : 'Eliminar' }}
            </button>
          </div>
        </div>
      </div>

      <!-- Descripción (solo vista de tarjetas; en filas se omite por densidad). -->
      <p v-if="layout === 'cards' && description.trim() !== ''" class="instance-card-description">
        {{ description }}
      </p>


      <!-- Datos: versiones, modloader, tiempo y última sesión -->
      <span class="instance-card-meta">
        <span v-if="entry.group.trim() !== '' && layout === 'rows'" class="instance-card-chip">
          {{ entry.group }}
        </span>
        <span class="instance-card-chip">{{ versionsLabel }}</span>
        <span v-if="loaderLabel !== ''" class="instance-card-chip">{{ loaderLabel }}</span>
        <span class="instance-card-chip">{{ playTimeLabel }}</span>
        <span v-if="lastPlayedLabel !== ''" class="instance-card-chip">{{ lastPlayedLabel }}</span>
      </span>

      <!-- Etiquetas propias (solo vista de tarjetas; en filas se omite por densidad). -->
      <span v-if="layout === 'cards' && visibleTags.length > 0" class="instance-card-tags" aria-hidden="true">
        <span v-for="tag in visibleTags" :key="tag" class="instance-card-tag">{{ tag }}</span>
        <span v-if="hiddenTags > 0" class="instance-card-tag">+{{ hiddenTags }}</span>
      </span>

      <!-- Descarga en curso hacia esta instancia -->
      <span v-if="downloading" class="instance-card-progress" role="status">
        <span class="instance-card-progress-bar" aria-hidden="true">
          <span class="instance-card-progress-fill" :style="{ width: `${downloadPercent}%` }" />
        </span>
        <span class="instance-card-progress-text">
          Descargando {{ playVersion !== '' ? playVersion : 'una versión' }} · {{ downloadPercent }} %
        </span>
      </span>

      <!-- Formulario de clonado (mini modal dentro de la tarjeta) -->
      <div v-if="cloneOpen" class="instance-card-clone">
        <UiTextInput
          :model-value="cloneName"
          label="Nombre del clon"
          placeholder="p. ej. Supervivencia-copia"
          :disabled="cloning"
          @update:model-value="cloneName = $event"
        />
        <UiSwitch
          :model-value="cloneCopyVersions"
          label="Copiar las versiones descargadas"
          :disabled="cloning"
          @update:model-value="cloneCopyVersions = $event"
        />
        <p v-if="cloneError !== ''" class="instance-card-clone-error" role="alert">{{ cloneError }}</p>
        <div class="instance-card-clone-actions">
          <UiButton variant="ghost" :disabled="cloning" @click="cancelClone">Cancelar</UiButton>
          <UiButton variant="primary" :disabled="cloning" @click="submitClone">
            {{ cloning ? 'Clonando…' : 'Clonar' }}
          </UiButton>
        </div>
      </div>

      <!-- Acción principal -->
      <div class="instance-card-actions">
        <UiButton
          variant="primary"
          :disabled="playDisabled"
          :aria-label="`Jugar ${title}`"
          @click="$emit('play')"
        >
          <PlayIcon :size="15" :stroke-width="2" aria-hidden="true" />
          {{ playLabel }}
        </UiButton>
        <UiButton
          v-if="layout === 'rows' && !isAndroid"
          variant="ghost"
          :aria-label="`Abrir carpeta de ${title}`"
          @click="openFolder"
        >
          <FolderOpenIcon :size="15" :stroke-width="2" aria-hidden="true" />
          Carpeta
        </UiButton>
      </div>
    </div>
  </article>
</template>

<script setup lang="ts">
import PackageIcon from '@animated-color-icons/lucide-vue/Package.vue'
import PinIcon from '@animated-color-icons/lucide-vue/Pin.vue'
import PlayIcon from '@animated-color-icons/lucide-vue/Play.vue'
import StarIcon from '@animated-color-icons/lucide-vue/Star.vue'
import FolderOpenIcon from '@animated-color-icons/lucide-vue/FolderOpen.vue'
import MoreVerticalIcon from '@animated-color-icons/lucide-vue/MoreVertical.vue'
import PencilIcon from '@animated-color-icons/lucide-vue/Pencil.vue'
import CopyIcon from '@animated-color-icons/lucide-vue/Copy.vue'
import TrashIcon from '@animated-color-icons/lucide-vue/Trash2.vue'
import { UiButton, UiSwitch, UiTextInput } from '@/Common/Components/Ui/Index'
import { isAndroid } from '@/Common/Composables/Platform'
import { useInstanceCard, type InstanceCardProps } from './InstanceCard'

const props = defineProps<InstanceCardProps>()
const emit = defineEmits<{
  (event: 'open'): void
  (event: 'play'): void
  (event: 'toggle', kind: 'favorite' | 'pinned'): void
  (event: 'deleted'): void
  (event: 'changed'): void
}>()

const {
  title,
  usesKeyAsTitle,
  visibleTags,
  hiddenTags,
  versionsLabel,
  playTimeLabel,
  lastPlayedLabel,
  flagLabel,
  flagTitle,
  menuOpen,
  cloneOpen,
  cloneName,
  cloneCopyVersions,
  cloneError,
  cloning,
  confirmDelete,
  toggleMenu,
  closeMenu,
  openFolder,
  openClone,
  cancelClone,
  submitClone,
  remove,
} = useInstanceCard(props, emit)

function handleEdit(): void {
  closeMenu()
  emit('open')
}

function handleOpenFolder(): void {
  closeMenu()
  void openFolder()
}
</script>
<style src="./Styles/InstanceCard.scss" scoped lang="scss"></style>