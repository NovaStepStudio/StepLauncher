<template>
  <div class="intro-marea" role="presentation" aria-hidden="true">
    <div class="intro-marea-ripple is-top">
      <i v-for="line in 4" :key="line" :style="{ '--index': line }" />
    </div>
    <div class="intro-marea-word">
      <span
        v-for="(letter, index) in letters"
        :key="index"
        class="intro-marea-letter"
        :style="{ '--index': index }"
      >{{ letter }}</span>
    </div>
    <div class="intro-marea-ripple is-bottom">
      <i v-for="line in 4" :key="line" :style="{ '--index': line }" />
    </div>
    <p class="intro-marea-caption">TU LAUNCHER</p>
  </div>
</template>

<script setup lang="ts">
import { useIntroMarea } from './IntroMarea'

const emit = defineEmits<{
  (event: 'finished'): void
}>()
const { letters } = useIntroMarea(() => emit('finished'))
</script>
<style src="./Styles/IntroMarea.scss" scoped lang="scss"></style>
