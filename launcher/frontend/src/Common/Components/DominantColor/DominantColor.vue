<template>
  <slot :color="color" :loading="loading" />
</template>

<script setup lang="ts">
import { useDominantColor } from './DominantColor'

// Url de la imagen de la que extraer el color.
const props = defineProps<{ src?: string }>()

const { color, loading } = useDominantColor(() => props.src ?? '')
</script>