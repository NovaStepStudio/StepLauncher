<template>
  <aside v-if="items.length > 0" class="sidebar">
    <!-- Navegación principal: rail compacto solo iconos -->
    <nav class="sidebar-nav" aria-label="Secciones principales">
      <button
        v-for="item in items"
        :key="item.id"
        type="button"
        class="sidebar-item al-icon-wrapper"
        :aria-label="item.aria"
        :data-label="item.tip !== '' ? item.tip : item.label"
        :disabled="item.offline"
        @click="onSelect(item.id)"
      >
        <img
          v-if="item.iconSrc"
          class="sidebar-icon-image"
          :class="{ 'is-avatar': item.avatar }"
          :src="item.iconSrc"
          :alt="item.avatar ? '' : item.label"
          draggable="false"
        />
        <component v-else :is="item.icon" class="sidebar-icon" :size="17" :stroke-width="1.8" aria-hidden="true" />
        <!-- Estados del botón. En el rail van apilados en la esquina y en modo
             compacto: el icono de no hay internet arriba y el punto de estado
             debajo, así se ven los dos a la vez. -->
        <UiBadge v-if="item.offline" kind="offline" />
        <UiBadge v-if="item.badge !== ''" :kind="item.badge" :placement="item.offline ? 'corner-low' : 'corner'" compact />
      </button>
    </nav>
  </aside>
</template>

<script setup lang="ts">
import { UiBadge } from '@/Common/Components/Ui/Index'
import { useMainSidebar } from './MainSidebar'

// Cableado mínimo: emits hacia el menú (sin estado activo persistente).
const emit = defineEmits<{
  (event: 'select', id: string): void
}>()
const { items, onSelect } = useMainSidebar((id) => emit('select', id))
</script>
<style src="./Styles/MainSidebar.scss" scoped lang="scss"></style>
