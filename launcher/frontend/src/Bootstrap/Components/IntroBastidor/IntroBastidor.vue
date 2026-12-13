<template>
  <div class="intro-bastidor" :class="{ 'is-ready': ready }" role="presentation" aria-hidden="true">
    <div class="intro-bastidor-frame">
      <span v-for="corner in ['tl', 'tr', 'br', 'bl']" :key="corner" class="intro-bastidor-corner" :class="`is-${corner}`" />
      <div class="intro-bastidor-center">
        <span class="intro-bastidor-overline">Bienvenido a</span>
        <span class="intro-bastidor-word">STEPLAUNCHER</span>
        <span class="intro-bastidor-rule" />
        <span class="intro-bastidor-sub">TU LAUNCHER</span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useIntroBastidor } from './IntroBastidor'

const emit = defineEmits<{
  (event: 'finished'): void
}>()
const { ready } = useIntroBastidor(() => emit('finished'))
</script>
<style src="./Styles/IntroBastidor.scss" scoped lang="scss"></style>
