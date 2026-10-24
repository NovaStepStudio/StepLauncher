<template>
  <nav v-if="dockVisible" class="dock" aria-label="Barra de lanzamiento">
    <!-- Izquierda: elementos en el orden del usuario (la versión, en su posición) -->
    <!-- Las zonas viven siempre (aun vacías) para que el Jugar no se mueva del centro. -->
    <div class="dock-zone dock-zone-left">
      <template v-for="item in leftZone" :key="item.id">
        <VersionSelector v-if="item.id === 'version' && hasSelection" @open="onAction('version')" />
        <button
          v-else
          type="button"
          class="dock-item al-icon-wrapper"
          :aria-label="item.aria"
          :title="item.tip !== '' ? item.tip : undefined"
          :disabled="item.offline"
          @click="onAction(item.id)"
        >
          <img v-if="item.iconSrc" class="dock-avatar" :src="item.iconSrc" alt="" draggable="false" />
          <component v-else :is="item.icon" class="dock-icon" :size="18" :stroke-width="1.8" aria-hidden="true" />
          <span class="dock-label">{{ item.label }}</span>
          <!-- Estados del botón: sin conexión en la esquina y el estado propio
               (Coming Soon / Beta) bajo la etiqueta, para que se vean los dos. -->
          <UiBadge v-if="item.offline" kind="offline" />
          <UiBadge v-if="item.badge !== ''" :kind="item.badge" placement="flow" />
        </button>
      </template>
    </div>

    <!-- Centro: botón principal para jugar la versión (solo si hay qué jugar) -->
    <button
      v-if="playItem !== null && hasSelection"
      type="button"
      class="dock-play al-icon-wrapper"
      :class="{ 'is-busy': playBusy }"
      :disabled="playBusy"
      :aria-label="playCta"
      data-enter
      @click="onAction('play')"
    >
      <component :is="PlayIcon" class="dock-play-icon" :size="20" :stroke-width="2" aria-hidden="true" />
      <span class="dock-play-label">{{ playCta }}</span>
    </button>

    <!-- Derecha: elementos en el orden del usuario (la versión, en su posición) -->
    <div class="dock-zone dock-zone-right">
      <template v-for="item in rightZone" :key="item.id">
        <VersionSelector v-if="item.id === 'version' && hasSelection" @open="onAction('version')" />
        <button
          v-else
          type="button"
          class="dock-item al-icon-wrapper"
          :aria-label="item.aria"
          :title="item.tip !== '' ? item.tip : undefined"
          :disabled="item.offline"
          @click="onAction(item.id)"
        >
          <img v-if="item.iconSrc" class="dock-avatar" :src="item.iconSrc" alt="" draggable="false" />
          <component v-else :is="item.icon" class="dock-icon" :size="18" :stroke-width="1.8" aria-hidden="true" />
          <span class="dock-label">{{ item.label }}</span>
          <!-- Estados del botón: sin conexión en la esquina y el estado propio
               (Coming Soon / Beta) bajo la etiqueta. -->
          <UiBadge v-if="item.offline" kind="offline" />
          <UiBadge v-if="item.badge !== ''" :kind="item.badge" placement="flow" />
        </button>
      </template>
    </div>
  </nav>
</template>

<script setup lang="ts">
import VersionSelector from '../VersionSelector/VersionSelector.vue'
import { UiBadge } from '@/Common/Components/Ui/Index'
import { useMainDock } from './MainDock'

// Cableado mínimo: emits hacia el menú (sin estado activo persistente).
const emit = defineEmits<{
  (event: 'action', id: string): void
}>()
const { leftZone, rightZone, playItem, dockVisible, hasSelection, playBusy, playCta, onAction, PlayIcon } =
  useMainDock((id) => emit('action', id))
</script>
<style src="./Styles/MainDock.scss" scoped lang="scss"></style>
