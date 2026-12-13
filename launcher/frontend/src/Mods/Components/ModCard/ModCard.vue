<template>
  <article class="mod-card" :class="{ 'is-rows': layout === 'rows' }" :style="accent ? { '--card-accent': accent } : undefined">
    <!-- Icono remoto del proyecto + identidad del contenido -->
    <div class="mod-card-icon" aria-hidden="true">
      <img
        v-if="mod.iconUrl !== ''"
        class="mod-card-icon-image"
        :src="mod.iconUrl"
        alt=""
        loading="lazy"
        draggable="false"
      />
      <span v-else class="mod-card-icon-letter">{{ initial }}</span>
    </div>

    <div class="mod-card-body">
      <div class="mod-card-main">
        <header class="mod-card-header">
          <div class="mod-card-heading">
            <h3 class="mod-card-title" :title="mod.title">{{ mod.title }}</h3>
            <p class="mod-card-author">por {{ mod.author }}</p>
          </div>
          <span class="mod-card-category">{{ categoryLabel }}</span>
        </header>

        <p class="mod-card-summary">{{ mod.summary }}</p>

        <div class="mod-card-meta">
          <span class="mod-card-meta-item" :title="`Loader: ${mod.loader}`">
            <CpuIcon :size="13" :stroke-width="2" aria-hidden="true" />
            <span>{{ mod.loader }}</span>
          </span>
          <span class="mod-card-meta-item" :title="`Última versión de Minecraft: ${mod.version}`">
            <GamepadIcon :size="13" :stroke-width="2" aria-hidden="true" />
            <span>v{{ mod.version }}</span>
          </span>
        </div>
      </div>

      <footer class="mod-card-footer">
        <div class="mod-card-stats">
          <span class="mod-card-stat" :title="`${downloadsLabel} descargas`">
            <DownloadIcon :size="14" :stroke-width="2" aria-hidden="true" />
            {{ downloadsLabel }}
          </span>
          <span class="mod-card-stat" :title="`${likesLabel} seguidores`">
            <HeartIcon :size="14" :stroke-width="2" aria-hidden="true" />
            {{ likesLabel }}
          </span>
        </div>
        <div class="mod-card-actions">
          <UiButton variant="ghost" @click="emit('view-more')">Ver más</UiButton>
          <UiButton variant="primary" @click="emit('view-more')">Instalar</UiButton>
        </div>
      </footer>
    </div>
  </article>
</template>

<script setup lang="ts">
import CpuIcon from '@animated-color-icons/lucide-vue/Cpu.vue'
import DownloadIcon from '@animated-color-icons/lucide-vue/Download.vue'
import GamepadIcon from '@animated-color-icons/lucide-vue/Gamepad2.vue'
import HeartIcon from '@animated-color-icons/lucide-vue/Heart.vue'
import { UiButton } from '@/Common/Components/Ui/Index'
import { useModCard, type ModCardProps } from './ModCard'

// Cableado mínimo de la tarjeta.
const props = withDefaults(defineProps<ModCardProps>(), { layout: 'grid' })
const emit = defineEmits<{ (event: 'view-more'): void; (event: 'install'): void }>()
const card = useModCard(props)
const {
  categoryLabel,
  downloadsLabel,
  likesLabel,
  initial,
  accent,
} = card

</script>
<style src="./Styles/ModCard.scss" scoped lang="scss"></style>
