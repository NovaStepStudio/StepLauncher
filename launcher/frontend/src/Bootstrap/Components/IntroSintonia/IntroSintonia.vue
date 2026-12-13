<template>
  <div class="intro-sintonia" :class="{ 'is-ready': ready }" role="presentation" aria-hidden="true">
    <p class="intro-sintonia-caption">Sintonizando</p>
    <div class="intro-sintonia-dial">
      <span class="intro-sintonia-ring" />
      <i
        v-for="tick in ticks"
        :key="tick"
        class="intro-sintonia-tick"
        :class="{ 'is-major': tick % 4 === 1 }"
        :style="{ '--i': tick - 1 }"
      />
      <span class="intro-sintonia-needle" />
      <span class="intro-sintonia-hub" />
    </div>
    <div class="intro-sintonia-readout">
      <strong class="intro-sintonia-word">STEPLAUNCHER</strong>
      <span class="intro-sintonia-track"><span /></span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useIntroSintonia } from './IntroSintonia'

const emit = defineEmits<{
  (event: 'finished'): void
}>()
const { ready, ticks } = useIntroSintonia(() => emit('finished'))
</script>
<style src="./Styles/IntroSintonia.scss" scoped lang="scss"></style>
