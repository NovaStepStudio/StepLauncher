<template>
  <div class="intro-cenit" :class="{ 'is-ready': ready }" role="presentation" aria-hidden="true">
    <span class="intro-cenit-overline">Bienvenido a</span>
    <span class="intro-cenit-word">STEPLAUNCHER</span>
    <span class="intro-cenit-line" />
    <span class="intro-cenit-caption">TU LAUNCHER</span>
  </div>
</template>

<script setup lang="ts">
import { useIntroCenit } from './IntroCenit'

const emit = defineEmits<{
  (event: 'finished'): void
}>()
const { ready } = useIntroCenit(() => emit('finished'))
</script>
<style src="./Styles/IntroCenit.scss" scoped lang="scss"></style>
