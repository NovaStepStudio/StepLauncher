<template>
  <section class="settings-about">
    <div class="settings-about-banner-wrap">
      <img class="settings-about-banner" src="../../../../assets/banner.webp" alt="StepLauncher" draggable="false" />
    </div>

    <header class="settings-about-head">
      <div>
        <p class="settings-about-kicker">Launcher de Minecraft</p>
        <h3 class="settings-about-title">StepLauncher</h3>
        <p class="settings-about-subtitle">v{{ version }} · {{ author }}</p>
      </div>
      <span class="settings-about-badge">GPL-3.0</span>
    </header>

    <article class="settings-about-card">
      <h4 class="settings-about-card-title">NovaStepStudio</h4>
      <p class="settings-about-card-text">
        Herramientas open-source alrededor de Minecraft Java. Launchers, motores, cores y
        utilidades que usamos nosotros primero. Lo lleva Santiago Stepnicka con ayuda de
        la comunidad de Discord. No somos empresa, no hacemos videojuegos.
      </p>
      <div class="settings-about-social">
        <button
          v-for="item in social"
          :key="item.label"
          type="button"
          class="settings-about-chip"
          @click="openLink(item.url)"
        >
          {{ item.label }}
        </button>
      </div>
    </article>

    <article class="settings-about-card">
      <h4 class="settings-about-card-title">Enlaces</h4>
      <div class="settings-about-links">
        <button
          v-for="item in links"
          :key="item.label"
          type="button"
          class="settings-about-link"
          @click="openLink(item.url)"
        >
          <span class="settings-about-link-badge">{{ item.badge }}</span>
          <span class="settings-about-link-body">
            <strong>{{ item.label }}</strong>
            <small>{{ item.description }}</small>
          </span>
          <ExternalLinkIcon class="settings-about-link-arrow" :size="15" :stroke-width="2" aria-hidden="true" />
        </button>
      </div>
    </article>

    <article class="settings-about-card">
      <h4 class="settings-about-card-title">Proyectos NovaStep</h4>
      <div class="settings-about-projects">
        <button
          v-for="item in projects"
          :key="item.name"
          type="button"
          class="settings-about-project"
          @click="openLink(item.url)"
        >
          <span class="settings-about-project-name">{{ item.name }}</span>
          <span class="settings-about-project-desc">{{ item.description }}</span>
        </button>
      </div>
    </article>

    <article class="settings-about-card">
      <h4 class="settings-about-card-title">Detalles técnicos</h4>
      <div class="settings-about-tech">
        <div v-for="item in technical" :key="item.label" class="settings-about-tech-row">
          <span class="settings-about-tech-label">{{ item.label }}</span>
          <span class="settings-about-tech-value">{{ item.value }}</span>
        </div>
      </div>
    </article>

    <footer class="settings-about-footer">
      © {{ new Date().getFullYear() }} NovaStepStudio · Santiago Stepnicka · StepLauncher v{{ version }}
    </footer>
  </section>
</template>

<script setup lang="ts">
import ExternalLinkIcon from '@animated-color-icons/lucide-vue/ExternalLink.vue'
import { useAbout } from './About'

const {
  version,
  author,
  links,
  social,
  projects,
  technical,
  openLink,
} = useAbout()
</script>
<style src="./Styles/About.scss" scoped lang="scss"></style>
