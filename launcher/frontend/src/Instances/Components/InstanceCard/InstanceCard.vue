<template>
  <article
    class="instance-card"
    :class="{ 'is-rows': layout === 'rows', 'is-busy': downloading }"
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

    <!-- Identidad: icono + título + clave técnica -->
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

    <!-- Marcas de la vista en filas (la de tarjetas las lleva el fondo).
         Van fuera del botón de abrir: un botón no puede contener otro. -->
    <span v-if="layout === 'rows'" class="instance-card-quick is-inline">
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

    <span v-if="visibleTags.length > 0" class="instance-card-tags" aria-hidden="true">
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
        v-if="layout === 'rows'"
        variant="ghost"
        :aria-label="`Abrir ${title}`"
        @click="$emit('open')"
      >
        Abrir
      </UiButton>
    </div>
  </article>
</template>

<script setup lang="ts">
import PackageIcon from '@animated-color-icons/lucide-vue/Package.vue'
import PinIcon from '@animated-color-icons/lucide-vue/Pin.vue'
import PlayIcon from '@animated-color-icons/lucide-vue/Play.vue'
import StarIcon from '@animated-color-icons/lucide-vue/Star.vue'
import { UiButton } from '@/Common/Components/Ui/Index'
import { useInstanceCard, type InstanceCardProps } from './InstanceCard'

// Cableado mínimo: datos ya resueltos y avisos hacia el panel.
const props = defineProps<InstanceCardProps>()
defineEmits<{
  (event: 'open'): void
  (event: 'play'): void
  (event: 'toggle', kind: 'favorite' | 'pinned'): void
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
} = useInstanceCard(props)
</script>
<style src="./Styles/InstanceCard.scss" scoped lang="scss"></style>