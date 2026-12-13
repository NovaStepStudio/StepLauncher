<template>
  <div class="position-picker">
    <!-- Elige qué elemento vas a mover; el mapa de abajo muestra todos. -->
    <div class="position-elements" role="radiogroup" aria-label="Elemento a colocar">
      <button
        v-for="row in rows"
        :key="row.element"
        type="button"
        role="radio"
        class="position-chip"
        :class="{ 'is-active': selected === row.element }"
        :aria-checked="selected === row.element"
        @click="selected = row.element"
      >
        {{ row.short }}
      </button>
    </div>

    <!-- Mapa de la pantalla: cada casilla muestra a su dueño de un vistazo. -->
    <div class="position-grid" role="group" aria-label="Mapa de posiciones de la interfaz">
      <template v-for="(cell, cellIndex) in grid" :key="cell ?? `center-${cellIndex}`">
        <span v-if="cell === null" class="position-cell is-center" aria-hidden="true">Centro</span>
        <button
          v-else
          type="button"
          class="position-cell"
          :class="{ 'is-of-selected': occupantAt(cell) === selected }"
          :aria-label="hintFor(cell)"
          :title="hintFor(cell)"
          :disabled="!isAllowed(selected, cell)"
          @click="select(selected, cell)"
        >
          <span
            v-if="occupantAt(cell) !== null"
            class="position-cell-chip"
            aria-hidden="true"
          >{{ labelAt(cell) }}</span>
          <span v-else class="position-cell-empty" aria-hidden="true" />
        </button>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import { usePositionPicker } from './PositionPicker'

const {
  grid,
  rows,
  selected,
  occupantAt,
  isAllowed,
  labelAt,
  hintFor,
  select,
} = usePositionPicker()
</script>
<style src="./Styles/PositionPicker.scss" scoped lang="scss"></style>
