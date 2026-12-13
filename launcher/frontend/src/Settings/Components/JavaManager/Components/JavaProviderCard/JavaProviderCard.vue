<template>
  <button
    type="button"
    class="java-provider"
    :class="{ 'is-active': selected }"
    :aria-pressed="selected"
    @click="onPick"
  >
    <span class="java-provider-logo" aria-hidden="true">
      <img v-if="logo !== ''" class="java-provider-logo-img" :src="logo" alt="" />
      <span v-else class="java-provider-monogram">{{ monogram }}</span>
    </span>
    <span class="java-provider-text">
      <span class="java-provider-label">{{ provider.label }}</span>
      <span class="java-provider-desc">{{ provider.description }}</span>
    </span>
    <span v-if="selected" class="java-provider-check" aria-hidden="true">
      <CheckIcon :size="12" :stroke-width="3" />
    </span>
  </button>
</template>

<script setup lang="ts">
import CheckIcon from '@animated-color-icons/lucide-vue/Check.vue'
import {
  useJavaProviderCard,
  type JavaProviderCardEmits,
  type JavaProviderCardProps,
} from './JavaProviderCard'

// Props: el proveedor de la tarjeta y si está elegido.
const props = defineProps<JavaProviderCardProps>()

// Emits: elegir el proveedor.
const emit = defineEmits<JavaProviderCardEmits>()

// Cableado mínimo: estado de la tarjeta.
const { logo, monogram, onPick } = useJavaProviderCard(props, emit)
</script>

<style src="./Styles/JavaProviderCard.scss" scoped lang="scss"></style>
