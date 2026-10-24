<template>
  <div class="menu-order">
    <!-- Cómo se usa, en una línea: era lo más difícil de entender antes -->
    <p class="menu-order-hint">
      Arrastra un botón a la otra barra o usa las flechas <strong>← →</strong>. Con
      <strong>↑ ↓</strong> cambias su orden y con el <strong>ojo</strong> lo escondes.
      Cada botón solo puede estar en una barra.
    </p>

    <!-- Barra lateral: rail de iconos a la izquierda -->
    <p class="menu-order-title">
      Barra lateral
      <span class="menu-order-hintline">Iconos a la izquierda, en vertical</span>
    </p>
    <div class="menu-order-zone" @dragover="onDragOver" @drop="onDrop('sidebar', null, $event)">
      <div
        v-for="row in sidebarRows"
        :key="`sidebar-${row.id}`"
        class="menu-order-row"
        :class="{ 'is-hidden': !row.visible, 'is-dragging': isDragging('sidebar', row.id) }"
        :draggable="row.visible"
        @dragstart="onDragStart('sidebar', row.id, $event)"
        @dragover="onDragOver($event)"
        @drop.stop="onDrop('sidebar', row.id, $event)"
        @dragend="onDragEnd"
      >
        <span class="menu-order-label">
          {{ row.label }}
          <UiBadge v-if="row.badge !== ''" :kind="row.badge" placement="inline" />
        </span>
        <span v-if="row.visible" class="menu-order-actions">
          <UiButton variant="icon" :aria-label="`Subir ${row.label}`" :disabled="isFirst('sidebar', row.id)" @click="moveRowUp('sidebar', row.id)">
            <component :is="UpIcon" :size="16" :stroke-width="2" aria-hidden="true" />
          </UiButton>
          <UiButton variant="icon" :aria-label="`Bajar ${row.label}`" :disabled="isLast('sidebar', row.id)" @click="moveRowDown('sidebar', row.id)">
            <component :is="DownIcon" :size="16" :stroke-width="2" aria-hidden="true" />
          </UiButton>
          <UiButton variant="icon" :aria-label="`Mover ${row.label} a ${row.otherLabel}`" @click="moveToOtherZone(row)">
            <component :is="MoveIcon" :size="16" :stroke-width="2" aria-hidden="true" />
          </UiButton>
          <UiButton
            v-if="!row.locked"
            variant="icon"
            :aria-label="`Ocultar ${row.label}`"
            @click="toggleVisible('sidebar', row)"
          >
            <component :is="HideIcon" :size="16" :stroke-width="2" aria-hidden="true" />
          </UiButton>
          <span v-else class="menu-order-lock" title="Siempre visible">Fijo</span>
        </span>
        <span v-else class="menu-order-actions">
          <UiButton
            variant="ghost"
            :aria-label="`Mostrar ${row.label} en ${row.zoneLabel}`"
            @click="toggleVisible('sidebar', row)"
          >
            <component :is="ShowIcon" :size="16" :stroke-width="2" aria-hidden="true" />
            Mostrar
          </UiButton>
        </span>
      </div>
    </div>

    <!-- Barra de lanzamiento: abajo, con el Jugar en el centro -->
    <p class="menu-order-title">
      Barra de lanzamiento
      <span class="menu-order-hintline">Abajo, con el botón de Jugar en medio</span>
    </p>
    <div class="menu-order-zone" @dragover="onDragOver" @drop="onDrop('dock', null, $event)">
      <div
        v-for="row in dockRows"
        :key="`dock-${row.id}`"
        class="menu-order-row"
        :class="{ 'is-hidden': !row.visible, 'is-dragging': isDragging('dock', row.id) }"
        :draggable="row.visible"
        @dragstart="onDragStart('dock', row.id, $event)"
        @dragover="onDragOver($event)"
        @drop.stop="onDrop('dock', row.id, $event)"
        @dragend="onDragEnd"
      >
        <span class="menu-order-label">
          {{ row.label }}
          <UiBadge v-if="row.badge !== ''" :kind="row.badge" placement="inline" />
        </span>
        <span v-if="row.visible" class="menu-order-actions">
          <UiButton variant="icon" :aria-label="`Subir ${row.label}`" :disabled="isFirst('dock', row.id)" @click="moveRowUp('dock', row.id)">
            <component :is="UpIcon" :size="16" :stroke-width="2" aria-hidden="true" />
          </UiButton>
          <UiButton variant="icon" :aria-label="`Bajar ${row.label}`" :disabled="isLast('dock', row.id)" @click="moveRowDown('dock', row.id)">
            <component :is="DownIcon" :size="16" :stroke-width="2" aria-hidden="true" />
          </UiButton>
          <UiButton variant="icon" :aria-label="`Mover ${row.label} a ${row.otherLabel}`" @click="moveToOtherZone(row)">
            <component :is="BackIcon" :size="16" :stroke-width="2" aria-hidden="true" />
          </UiButton>
          <UiButton
            v-if="!row.locked"
            variant="icon"
            :aria-label="`Ocultar ${row.label}`"
            @click="toggleVisible('dock', row)"
          >
            <component :is="HideIcon" :size="16" :stroke-width="2" aria-hidden="true" />
          </UiButton>
          <span v-else class="menu-order-lock" title="Siempre visible">Fijo</span>
        </span>
        <span v-else class="menu-order-actions">
          <UiButton
            variant="ghost"
            :aria-label="`Mostrar ${row.label} en ${row.zoneLabel}`"
            @click="toggleVisible('dock', row)"
          >
            <component :is="ShowIcon" :size="16" :stroke-width="2" aria-hidden="true" />
            Mostrar
          </UiButton>
        </span>
      </div>
    </div>

    <UiButton variant="ghost" @click="resetLayout">Restablecer menú</UiButton>
  </div>
</template>

<script setup lang="ts">
import UiBadge from '@/Common/Components/Ui/UiBadge/UiBadge.vue'
import UiButton from '@/Common/Components/Ui/UiButton/UiButton.vue'
import { useUiMenuOrder } from './UiMenuOrder'

// Cableado mínimo: filas, movimientos y arrastre para la plantilla.
const {
  sidebarRows,
  dockRows,
  moveRowUp,
  moveRowDown,
  moveToOtherZone,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
  toggleVisible,
  isDragging,
  isFirst,
  isLast,
  resetLayout,
  UpIcon,
  DownIcon,
  MoveIcon,
  BackIcon,
  ShowIcon,
  HideIcon,
} = useUiMenuOrder()
</script>
<style src="./Styles/UiMenuOrder.scss" scoped lang="scss"></style>