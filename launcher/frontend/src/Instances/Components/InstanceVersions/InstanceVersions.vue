<template>
  <div class="instance-versions">
    <!-- Qué versión se juega: arriba del todo, que es lo que más se usa -->
    <section class="instance-block" aria-label="Versión a jugar">
      <div class="instance-block-head">
        <p class="instance-block-title">Versión a jugar</p>
        <span class="instance-chip is-kind" :title="`Modloader: ${loaderLabel}`">{{ loaderLabel }}</span>
        <UiButton variant="primary" :disabled="playDisabled" @click="$emit('play')">
          <PlayIcon :size="16" :stroke-width="2" aria-hidden="true" />
          {{ playLabel }}
        </UiButton>
      </div>
      <div class="instance-versions-picker">
        <UiSelect
          :model-value="playVersion"
          :options="playOptions"
          label="Esta es la que se abre al jugar"
          placeholder="Elige la versión"
          :disabled="playOptions.length === 0"
          @update:model-value="$emit('update:playVersion', $event)"
        />
      </div>
      <p v-if="playOptions.length === 0" class="instance-hint">
        Todavía no hay ninguna versión: añádela abajo para poder jugar.
      </p>
    </section>

    <!-- Descarga en curso hacia esta instancia (la hace el dominio Descargas) -->
    <div v-if="downloadActive && download !== null" class="instance-dl" role="status" aria-label="Descargando versión">
      <div class="instance-dl-top">
        <strong>{{ download.version }}</strong>
        <span>{{ downloadAmount }}</span>
      </div>
      <div class="instance-dl-bar" aria-hidden="true">
        <div class="instance-dl-fill" :style="{ width: `${percent}%` }" />
      </div>
      <p v-if="phaseText !== ''" class="instance-dl-file">{{ phaseText }}</p>
      <div class="instance-dl-actions">
        <UiButton v-if="downloadState === 'downloading'" variant="ghost" @click="$emit('pause')">Pausar</UiButton>
        <UiButton v-else-if="downloadState === 'paused'" variant="ghost" @click="$emit('resume')">Reanudar</UiButton>
        <UiButton variant="ghost" @click="$emit('cancel')">Cancelar</UiButton>
      </div>
    </div>

    <!-- Versiones de la instancia -->
    <section class="instance-block" aria-label="Versiones de la instancia">
      <div class="instance-block-head">
        <p class="instance-block-title">Versiones ({{ versions.length }})</p>
        <UiButton variant="primary" @click="$emit('add')">
          <DownloadIcon :size="16" :stroke-width="2" aria-hidden="true" />
          Añadir versión
        </UiButton>
      </div>

      <ul v-if="rows.length > 0" class="instance-list">
        <li v-for="row in rows" :key="row.id" class="instance-row">
          <span class="instance-row-text">{{ row.id }}</span>
          <span class="instance-chip is-kind">{{ kindOf(row.id) }}</span>
          <span v-if="row.busy" class="instance-chip is-busy">{{ percent }} %</span>
          <span v-else-if="row.isPlay" class="instance-chip">Se juega</span>
          <template v-else>
            <UiButton variant="ghost" @click="$emit('play-version', row.id)">Jugar esta</UiButton>
            <UiButton
              variant="icon"
              :disabled="row.busy"
              :aria-label="armedRemoveVersion === row.id ? `Pulsa de nuevo para quitar ${row.id}` : `Quitar ${row.id}`"
              :title="armedRemoveVersion === row.id ? 'Pulsa de nuevo para confirmar' : 'Quitar versión'"
              :class="{ 'instance-armed': armedRemoveVersion === row.id }"
              @click="$emit('remove', row.id)"
            >
              <TrashIcon :size="15" :stroke-width="2" aria-hidden="true" />
            </UiButton>
          </template>
        </li>
      </ul>
      <p v-else class="instance-hint">
        Sin versiones: añade una para poder jugar. Al añadirla también eliges su modloader.
      </p>
    </section>
  </div>
</template>

<script setup lang="ts">
import DownloadIcon from '@animated-color-icons/lucide-vue/Download.vue'
import PlayIcon from '@animated-color-icons/lucide-vue/Play.vue'
import TrashIcon from '@animated-color-icons/lucide-vue/Trash2.vue'
import { UiButton, UiSelect } from '@/Common/Components/Ui/Index'
import { useInstanceVersions, type InstanceVersionsProps } from './InstanceVersions'

// Cableado mínimo: versiones, descarga viva y avisos hacia el detalle.
const props = defineProps<InstanceVersionsProps>()
defineEmits<{
  (event: 'add'): void
  (event: 'play'): void
  (event: 'play-version', version: string): void
  (event: 'remove', version: string): void
  (event: 'update:playVersion', value: string): void
  (event: 'pause'): void
  (event: 'resume'): void
  (event: 'cancel'): void
}>()
const {
  downloadActive,
  percent,
  phaseText,
  downloadAmount,
  downloadState,
  rows,
  playOptions,
  loaderLabel,
  kindOf,
} = useInstanceVersions(props)
</script>
<style src="./Styles/InstanceVersions.scss" scoped lang="scss"></style>