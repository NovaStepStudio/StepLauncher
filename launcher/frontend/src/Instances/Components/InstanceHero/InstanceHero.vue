<template>
  <section class="instance-hero" aria-label="Identidad de la instancia">
    <!-- Franja con el fondo -->
    <div class="instance-hero-frame">
      <img
        v-if="bannerUrl !== ''"
        class="instance-hero-bg"
        :src="bannerUrl"
        alt=""
        aria-hidden="true"
        draggable="false"
      />
      <div class="instance-hero-veil" aria-hidden="true" />

      <!-- Marcas y editor, arriba a la derecha. Cada botón va sobre una
           pastilla opaca: sobre el banner el icono solo no se ve ni se
           distingue el clic. -->
      <div class="instance-hero-flags">
        <span class="instance-hero-flag" :class="{ 'is-on': detail.favorite }">
          <UiButton
            variant="icon"
            :aria-label="detail.favorite ? 'Quitar de favoritas' : 'Marcar favorita'"
            :title="detail.favorite ? 'Favorita (toca para quitar)' : 'Marcar favorita'"
            :disabled="saving"
            @click="toggleFlag('favorite')"
          >
            <StarIcon :size="16" :stroke-width="2" aria-hidden="true" />
          </UiButton>
        </span>
        <span class="instance-hero-flag" :class="{ 'is-on': detail.pinned }">
          <UiButton
            variant="icon"
            :aria-label="detail.pinned ? 'Soltar fijada' : 'Fijar arriba'"
            :title="detail.pinned ? 'Fijada (toca para soltar)' : 'Fijar arriba'"
            :disabled="saving"
            @click="toggleFlag('pinned')"
          >
            <PinIcon :size="16" :stroke-width="2" aria-hidden="true" />
          </UiButton>
        </span>
        <span class="instance-hero-flag">
          <UiButton
            variant="icon"
            :class="{ 'is-on': editing }"
            :aria-expanded="editing"
            aria-label="Editar los datos de la instancia"
            :title="editing ? 'Cerrar la edición' : 'Editar nombre, descripción, icono y fondo'"
            @click="toggleEdit"
          >
            <EditIcon :size="16" :stroke-width="2" aria-hidden="true" />
          </UiButton>
        </span>
      </div>

      <!-- Identidad y acciones -->
      <div class="instance-hero-bottom">
        <span class="instance-hero-avatar" aria-hidden="true">
          <img
            v-if="iconUrl !== ''"
            class="instance-hero-avatar-image"
            :src="iconUrl"
            alt=""
            draggable="false"
          />
          <PackageIcon v-else :size="30" :stroke-width="1.6" aria-hidden="true" />
        </span>
        <div class="instance-hero-titles">
          <h3 class="instance-hero-title" :title="displayTitle">{{ displayTitle }}</h3>
          <p class="instance-hero-sub" :title="subtitle">{{ subtitle }}</p>
          <div class="instance-hero-chips" aria-label="Datos de la instancia">
            <span class="instance-hero-chip">{{ detail.versions.length }} {{ detail.versions.length === 1 ? 'versión' : 'versiones' }}</span>
            <span v-if="playVersion !== ''" class="instance-hero-chip">Juegas {{ playVersion }}</span>
            <span class="instance-hero-chip">{{ loaderLabel }}</span>
            <span class="instance-hero-chip">{{ formatPlayTime(detail.playTime) }}</span>
            <span v-if="lastPlayedLabel !== ''" class="instance-hero-chip">{{ lastPlayedLabel }}</span>
          </div>
        </div>
        <div class="instance-hero-actions">
          <UiButton variant="primary" class="instance-hero-play" :disabled="playDisabled" @click="$emit('play')">
            <PlayIcon :size="16" :stroke-width="2" aria-hidden="true" />
            {{ playLabel }}
          </UiButton>
          <UiButton v-if="!isAndroid" variant="ghost" @click="$emit('open-folder')">
            <FolderIcon :size="16" :stroke-width="2" aria-hidden="true" />
            Carpeta
          </UiButton>
        </div>
      </div>
    </div>

    <!-- Descripción corta (visible siempre si la hay) -->
    <p v-if="!editing && description !== ''" class="instance-hero-description">{{ description }}</p>

    <!-- Editor único de datos y estilo -->
    <div v-if="editing" class="instance-hero-editor" role="group" aria-label="Editar datos de la instancia">
      <div class="instance-block-head">
        <p class="instance-block-title">Datos y estilo</p>
        <span class="instance-hero-editor-key">
          Carpeta: <code>{{ detail.name }}</code>
        </span>
      </div>
      <p class="instance-hint">
        El nombre visible es lo que verás en la lista y al jugar. La carpeta es su
        clave técnica: no cambia (por eso no se renombra).
      </p>

      <div class="instance-grid">
        <UiTextInput
          :model-value="editTitle"
          label="Nombre visible"
          :placeholder="detail.name"
          :disabled="saving"
          @update:model-value="editTitle = $event"
        />
        <UiTextInput
          :model-value="editGroup"
          label="Grupo"
          placeholder="p. ej. Modpacks"
          :disabled="saving"
          @update:model-value="editGroup = $event"
        />
      </div>
      <UiTextInput
        :model-value="editDescription"
        label="Descripción"
        placeholder="De qué va esta instancia"
        :disabled="saving"
        @update:model-value="editDescription = $event"
      />
      <div class="instance-grid">
        <UiTextInput
          :model-value="editTags"
          label="Etiquetas (separadas por comas)"
          placeholder="pvp, mods"
          :disabled="saving"
          @update:model-value="editTags = $event"
        />
        <div class="instance-hero-flags-form">
          <UiSwitch
            :model-value="editFavorite"
            label="Favorita"
            :disabled="saving"
            @update:model-value="editFavorite = $event"
          />
          <UiSwitch
            :model-value="editPinned"
            label="Fijar arriba"
            :disabled="saving"
            @update:model-value="editPinned = $event"
          />
        </div>
      </div>

      <p class="instance-group-title">Icono y fondo</p>
      <div class="instance-hero-assets">
        <div class="instance-hero-asset">
          <span class="instance-hero-asset-preview" aria-hidden="true">
            <img v-if="iconUrl !== ''" :src="iconUrl" alt="" draggable="false" />
            <ImageIcon v-else :size="18" :stroke-width="1.8" aria-hidden="true" />
          </span>
          <span class="instance-hero-asset-text">
            <strong>Icono</strong>
            <span>Cuadrado, se ve en la lista y en el héroe.</span>
          </span>
          <UiButton variant="ghost" :disabled="assetBusy || saving" @click="pickAsset('icon')">
            <ImageIcon :size="16" :stroke-width="2" aria-hidden="true" />
            Cambiar…
          </UiButton>
        </div>
        <div class="instance-hero-asset">
          <span class="instance-hero-asset-preview is-wide" aria-hidden="true">
            <img v-if="bannerUrl !== ''" :src="bannerUrl" alt="" draggable="false" />
            <ImageIcon v-else :size="18" :stroke-width="1.8" aria-hidden="true" />
          </span>
          <span class="instance-hero-asset-text">
            <strong>Fondo</strong>
            <span>Ancho: es la franja de arriba de la tarjeta y del héroe.</span>
          </span>
          <UiButton variant="ghost" :disabled="assetBusy || saving" @click="pickAsset('banner')">
            <ImageIcon :size="16" :stroke-width="2" aria-hidden="true" />
            Cambiar…
          </UiButton>
        </div>
      </div>

      <p v-if="assetError !== ''" class="instance-error" role="alert">{{ assetError }}</p>
      <p v-if="formError !== ''" class="instance-error" role="alert">{{ formError }}</p>
      <p v-if="formNotice !== ''" class="instance-status" role="status">{{ formNotice }}</p>
      <p v-if="createdLabel !== ''" class="instance-hint">Creada el {{ createdLabel }}.</p>

      <div class="instance-row-actions">
        <UiButton variant="ghost" :disabled="saving" @click="cancelEdit">Cancelar</UiButton>
        <UiButton variant="primary" :disabled="saving" @click="submitEdit">
          {{ saving ? 'Guardando…' : 'Guardar datos' }}
        </UiButton>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import EditIcon from '@animated-color-icons/lucide-vue/Pencil.vue'
import FolderIcon from '@animated-color-icons/lucide-vue/FolderOpen.vue'
import ImageIcon from '@animated-color-icons/lucide-vue/Image.vue'
import PackageIcon from '@animated-color-icons/lucide-vue/Package.vue'
import PinIcon from '@animated-color-icons/lucide-vue/Pin.vue'
import PlayIcon from '@animated-color-icons/lucide-vue/Play.vue'
import StarIcon from '@animated-color-icons/lucide-vue/Star.vue'
import { UiButton, UiSwitch, UiTextInput } from '@/Common/Components/Ui/Index'
import { isAndroid } from '@/Common/Composables/Platform'
import { useInstanceHero, type InstanceHeroProps } from './InstanceHero'

// Cableado mínimo: ficha ya cargada y avisos hacia el detalle.
const props = defineProps<InstanceHeroProps>()
const emit = defineEmits<{
  (event: 'play'): void
  (event: 'open-folder'): void
  (event: 'saved'): void
}>()
const {
  editing,
  editTitle,
  editDescription,
  editGroup,
  editTags,
  editFavorite,
  editPinned,
  formError,
  formNotice,
  saving,
  assetBusy,
  assetError,
  displayTitle,
  subtitle,
  description,
  createdLabel,
  lastPlayedLabel,
  toggleEdit,
  cancelEdit,
  toggleFlag,
  submitEdit,
  pickAsset,
  formatPlayTime,
} = useInstanceHero(props, emit)
</script>
<style src="./Styles/InstanceHero.scss" scoped lang="scss"></style>