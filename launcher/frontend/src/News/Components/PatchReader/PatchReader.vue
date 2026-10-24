<template>
  <div class="patch-screen" role="dialog" aria-modal="true" :aria-label="`Notas de ${item.title}`">
    <!-- Barra propia (volver, título y cerrar) -->
    <header class="news-topbar">
      <div class="news-heading">
        <UiButton variant="icon" aria-label="Volver a noticias" @click="requestClose">
          <BackIcon :size="18" :stroke-width="2" aria-hidden="true" />
        </UiButton>
        <div class="news-titles">
          <p class="news-overline">{{ kicker }}</p>
          <h2 class="news-title">{{ item.title }}</h2>
        </div>
      </div>
      <div class="news-topbar-actions">
        <UiButton variant="icon" aria-label="Cerrar notas" @click="requestClose">
          <XIcon :size="18" :stroke-width="2" aria-hidden="true" />
        </UiButton>
      </div>
    </header>

    <!-- Documento completo con desplazamiento propio -->
    <div class="patch-scroll">
      <div class="patch-page">
        <p v-if="loading" class="news-hint" role="status">Cargando notas…</p>
        <template v-else>
          <!-- Banner de la versión (solo si la tiene) -->
          <img
            v-if="item.bannerUrl !== ''"
            class="patch-hero"
            :src="item.bannerUrl"
            :alt="item.title"
          />
          <article class="news-md" @click="onDocClick" v-html="html" />
        </template>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import BackIcon from '@animated-color-icons/lucide-vue/ChevronLeft.vue'
import XIcon from '@animated-color-icons/lucide-vue/X.vue'
import { UiButton } from '@/Common/Components/Ui/Index'
import type { NewsCardItem } from '../../Types'
import { usePatchReader } from './PatchReader'

// Noticia del parche o versión, su HTML ya saneado y si aún está bajando.
defineProps<{
  item: NewsCardItem
  html: string
  loading: boolean
  kicker: string
}>()

// Cableado mínimo: cierre hacia el panel.
const emit = defineEmits<{
  (event: 'close'): void
}>()
const { onDocClick } = usePatchReader(() => emit('close'))

// Cierra el lector.
function requestClose(): void {
  emit('close')
}
</script>
<style src="./Styles/PatchReader.scss" scoped lang="scss"></style>
