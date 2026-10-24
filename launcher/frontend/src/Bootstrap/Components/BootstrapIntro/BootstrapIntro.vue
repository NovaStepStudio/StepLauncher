<template>
  <div class="bootstrap-intro" :class="{ 'is-complete': complete }" role="presentation" aria-hidden="true">
    <!-- Logo de Step: arriba del texto, sale agrandándose al completar el nombre -->
    <div class="bootstrap-emblem">
      <img class="bootstrap-emblem-img" src="../../../../assets/logo-step.webp" alt="" draggable="false" />
    </div>
    <!-- Fila de letras: bloques con overflow hidden y tiras que bajan -->
    <div class="bootstrap-word-row">
      <div v-for="(cell, column) in cells" :key="column" class="bootstrap-cell">
        <div
          class="bootstrap-reel"
          :class="{ 'is-landed': landed[column] }"
          :style="{
            transform: `translateY(${offsets[column] ?? 0}px)`,
            transitionDuration: `${cell.spinMs}ms`,
          }"
        >
          <span v-for="(glyph, row) in cell.strip" :key="row" class="bootstrap-glyph">
            {{ glyph }}
          </span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useBootstrapIntro } from './BootstrapIntro'

// Cableado mínimo: avisa al terminar la intro (nombre completo + pausa).
const emit = defineEmits<{
  (event: 'finished'): void
}>()
const { cells, offsets, landed, complete } = useBootstrapIntro(() => emit('finished'))
</script>
<style src="./Styles/BootstrapIntro.scss" scoped lang="scss"></style>
