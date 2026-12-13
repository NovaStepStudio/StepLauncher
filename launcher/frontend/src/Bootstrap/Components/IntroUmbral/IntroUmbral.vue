<template>
  <div class="intro-umbral" :class="{ 'is-open': open }" role="presentation" aria-hidden="true">
    <div class="intro-umbral-viewport">
      <span class="intro-umbral-shutter is-left" />
      <span class="intro-umbral-shutter is-right" />
      <div class="intro-umbral-center">
        <span class="intro-umbral-overline">Bienvenido a</span>
        <span class="intro-umbral-word">STEPLAUNCHER</span>
        <span class="intro-umbral-caption">TU LAUNCHER</span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useIntroUmbral } from './IntroUmbral'

const emit = defineEmits<{
  (event: 'finished'): void
}>()
const { open } = useIntroUmbral(() => emit('finished'))
</script>
<style src="./Styles/IntroUmbral.scss" scoped lang="scss"></style>
