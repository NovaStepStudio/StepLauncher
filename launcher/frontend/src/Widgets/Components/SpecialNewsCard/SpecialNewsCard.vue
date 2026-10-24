<template>
  <article class="special-news-card" aria-label="Noticia especial de Minecraft">
    <!-- Cargando -->
    <p v-if="state === 'loading'" class="special-news-hint" role="status">Cargando noticia…</p>

    <!-- Sin noticias -->
    <p v-else-if="state === 'empty'" class="special-news-hint" role="status">
      No hay noticias disponibles ahora mismo.
    </p>

    <!-- Error con reintento -->
    <div v-else-if="state === 'error'" class="special-news-error" role="alert">
      <p class="special-news-hint">{{ errorMessage }}</p>
      <UiButton variant="ghost" @click="retry">Reintentar</UiButton>
    </div>

    <!-- Noticia (primera del feed de Mojang, estilo banner de minecraft.net) -->
    <div v-else-if="state === 'ready' && news !== null" class="special-news-ready">
      <div class="special-news-media">
        <img
          v-if="news.imageUrl !== ''"
          class="special-news-image"
          :src="news.imageUrl"
          :alt="news.title"
          loading="lazy"
        />
      </div>
      <div class="special-news-body">
        <h3 class="special-news-title">{{ news.title }}</h3>
        <p class="special-news-text">{{ news.text }}</p>
        <footer class="special-news-foot">
          <a
            v-if="news.readMoreLink !== ''"
            class="special-news-link"
            :href="news.readMoreLink"
            rel="noopener"
            @click.prevent="openLink(news.readMoreLink)"
            @auxclick.prevent="openLink(news.readMoreLink)"
          >
            Leer más
            <span class="special-news-external" aria-hidden="true">↗</span>
          </a>
          <UiButton variant="icon" aria-label="Actualizar noticia" title="Actualizar" @click="refresh">
            <RefreshIcon :size="16" :stroke-width="2" aria-hidden="true" />
          </UiButton>
        </footer>
      </div>
    </div>
  </article>
</template>

<script setup lang="ts">
import RefreshIcon from '@animated-color-icons/lucide-vue/RotateCcw.vue'
import { UiButton } from '@/Common/Components/Ui/Index'
import { useSpecialNewsCard } from './SpecialNewsCard'

// Cableado mínimo: estado de la primera noticia de Mojang.
const { news, state, errorMessage, openLink, refresh, retry } = useSpecialNewsCard()
</script>
<style src="./Styles/SpecialNewsCard.scss" scoped lang="scss"></style>
