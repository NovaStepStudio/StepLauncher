<template>
  <button
    type="button"
    class="version-selector al-icon-wrapper"
    aria-label="Elegir forma de jugar"
    data-enter
    @click="$emit('open')"
  >
    <img
      v-if="selectorIcon !== ''"
      class="version-selector-icon"
      :src="selectorIcon"
      :alt="version"
      draggable="false"
    />
    <component
      v-else
      :is="PackageIcon"
      class="version-icon"
      :size="20"
      :stroke-width="1.8"
      aria-hidden="true"
    />
    <span class="version-text">
      <strong :title="version">{{ version }}</strong>
      <small :title="sub">{{ sub }}</small>
    </span>
    <component :is="ChevronIcon" class="version-chevron" :size="16" :stroke-width="2" aria-hidden="true" />
  </button>
</template>

<script setup lang="ts">
import { useVersionSelector } from './VersionSelector'

// Cableado mínimo: versión elegida para la plantilla + aviso de apertura.
defineEmits<{
  (event: 'open'): void
}>()
const { version, sub, selectorIcon, PackageIcon, ChevronIcon } = useVersionSelector()
</script>
<style src="./Styles/VersionSelector.scss" scoped lang="scss"></style>
