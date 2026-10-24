<template>
  <div class="instance-overview">
    <!-- Versión a jugar + Jugar -->
    <section class="instance-block" aria-label="Versión a jugar">
      <p class="instance-block-title">Versión a jugar</p>
      <div class="instance-overview-row">
        <UiSelect
          :model-value="playVersion"
          :options="playOptions"
          placeholder="Elige la versión"
          :disabled="playDisabled || playOptions.length === 0"
          @update:model-value="$emit('update:playVersion', $event)"
        />
        <UiButton variant="primary" class="instance-overview-play" :disabled="playDisabled" @click="$emit('play')">
          <PlayIcon :size="16" :stroke-width="2" aria-hidden="true" />
          {{ playLabel }}
        </UiButton>
      </div>
      <p v-if="busyHint !== ''" class="instance-status" role="status">{{ busyHint }}</p>
      <p v-else class="instance-hint">
        <template v-if="playOptions.length === 0">
          Esta instancia aún no tiene versiones: añádelas en la pestaña Versiones.
        </template>
        <template v-else>
          Esa es la que se abre al pulsar Jugar. Cámbiala aquí o en Versiones.
        </template>
      </p>
      <div v-if="playOptions.length > 0" class="instance-actions">
        <UiButton variant="ghost" @click="$emit('open-downloads')">
          <DownloadIcon :size="16" :stroke-width="2" aria-hidden="true" />
          Añadir otra versión
        </UiButton>
      </div>
    </section>

    <!-- Resumen en cifras -->
    <section class="instance-block" aria-label="Resumen de la instancia">
      <p class="instance-block-title">Resumen</p>
      <div class="instance-stats">
        <div v-for="stat in stats" :key="stat.label" class="instance-stat">
          <strong>{{ stat.value }}</strong>
          <span>{{ stat.label }}</span>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import DownloadIcon from '@animated-color-icons/lucide-vue/Download.vue'
import PlayIcon from '@animated-color-icons/lucide-vue/Play.vue'
import { UiButton, UiSelect } from '@/Common/Components/Ui/Index'
import { useInstanceOverview, type InstanceOverviewProps } from './InstanceOverview'

// Cableado mínimo: cifras y versión ya resueltas por el padre.
const props = defineProps<InstanceOverviewProps>()
defineEmits<{
  (event: 'play'): void
  (event: 'open-downloads'): void
  (event: 'update:playVersion', value: string): void
}>()
const { playOptions, stats } = useInstanceOverview(props)
</script>
<style src="./Styles/InstanceOverview.scss" scoped lang="scss"></style>