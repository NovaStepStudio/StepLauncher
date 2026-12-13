<template>
  <div class="loading-editor">
    <!-- Catálogo de intros: nombre + descripción + buzón visual -->
    <div class="loading-editor-intros">
      <button
        v-for="(item, index) in intros"
        :key="item.id"
        type="button"
        class="loading-intro-card"
        :class="{ 'is-active': introId === item.id }"
        :aria-pressed="introId === item.id"
        @click="setIntro(item.id)"
      >
        <span class="loading-intro-index" aria-hidden="true">{{ String(index + 1).padStart(2, '0') }}</span>
        <span class="loading-intro-text">
          <strong>{{ item.name }}</strong>
          <small>{{ item.description }}</small>
        </span>
      </button>
    </div>

    <UiButton variant="primary" @click="play">Reproducir intro</UiButton>

    <div class="loading-editor-settings">
      <p class="loading-editor-title">Animación y fondo</p>
      <div class="loading-editor-file">
        <span class="loading-editor-file-label">Animación personalizada</span>
        <div v-if="introVideoPath !== ''" class="loading-editor-file-chip">
          <span class="loading-editor-file-name">{{ baseFileName(introVideoPath) }}</span>
          <UiButton variant="icon" aria-label="Quitar animación" @click="clearIntroVideo">
            <XIcon :size="14" :stroke-width="2" aria-hidden="true" />
          </UiButton>
        </div>
        <UiButton variant="ghost" @click="pickIntroVideo">
          <FolderIcon :size="16" :stroke-width="2" aria-hidden="true" />
          {{ introVideoPath !== '' ? 'Cambiar animación' : 'Elegir animación' }}
        </UiButton>
        <p class="loading-editor-hint">
          WEBM, MP4 o GIF. Ocupa toda la pantalla de carga y se reproduce en bucle;
          se recomienda que dure 15 s como máximo. Si la pones, sustituye la intro
          y tapa el fondo.
        </p>
      </div>
      <div class="loading-editor-file">
        <span class="loading-editor-file-label">Fondo personalizado</span>
        <div v-if="introBgImagePath !== ''" class="loading-editor-file-chip">
          <span class="loading-editor-file-name">{{ baseFileName(introBgImagePath) }}</span>
          <UiButton variant="icon" aria-label="Quitar fondo" @click="clearIntroBgImage">
            <XIcon :size="14" :stroke-width="2" aria-hidden="true" />
          </UiButton>
        </div>
        <UiButton variant="ghost" @click="pickIntroBgImage">
          <FolderIcon :size="16" :stroke-width="2" aria-hidden="true" />
          {{ introBgImagePath !== '' ? 'Cambiar fondo' : 'Elegir fondo' }}
        </UiButton>
        <p class="loading-editor-hint">Imagen de fondo en vez del color sólido. Solo se ve si no hay animación.</p>
      </div>

      <UiSlider
        :model-value="mediaOpacity"
        label="Opacidad del fondo y la animación"
        :min="0"
        :max="100"
        :step="5"
        unit=" %"
        @update:model-value="previewMediaOpacity"
        @change="commitMediaOpacity"
      />

      <UiSwitch
        :model-value="centralHidden"
        label="Ocultar contenido central"
        @update:model-value="setCentralHidden"
      />
      <p class="loading-editor-hint">
        Quita la intro de STEPLAUNCHER y deja solo el fondo con el avance. Con
        una animación a pantalla completa el contenido central ya queda tapado.
      </p>

      <p class="loading-editor-title">Colores</p>
      <div class="loading-editor-colors">
        <UiColorInput
          :model-value="accent"
          label="Acento"
          :show-alpha="false"
          @update:model-value="previewAccent"
          @change="commitColor"
        />
        <UiColorInput
          :model-value="background"
          label="Fondo"
          :show-alpha="false"
          @update:model-value="previewBackground"
          @change="commitColor"
        />
        <UiColorInput
          :model-value="surface"
          label="Superficie"
          :show-alpha="false"
          @update:model-value="previewSurface"
          @change="commitColor"
        />
      </div>

      <p class="loading-editor-title">Tipografía</p>
      <div class="loading-editor-chips" role="radiogroup" aria-label="Tipografía de la intro">
        <button
          v-for="option in fontOptions"
          :key="option.value"
          type="button"
          role="radio"
          class="loading-editor-chip"
          :class="{ 'is-active': font === option.value }"
          :aria-checked="font === option.value"
          @click="setFont(option.value)"
        >{{ option.label }}</button>
      </div>

      <p class="loading-editor-title">Peso</p>
      <div class="loading-editor-chips" role="radiogroup" aria-label="Peso de la tipografía de la intro">
        <button
          v-for="option in weightOptions"
          :key="option.value"
          type="button"
          role="radio"
          class="loading-editor-chip"
          :class="{ 'is-active': weight === option.value }"
          :aria-checked="weight === option.value"
          @click="setWeight(option.value)"
        >{{ option.label }}</button>
      </div>

      <p class="loading-editor-title">Espaciado</p>
      <div class="loading-editor-chips" role="radiogroup" aria-label="Espaciado de la tipografía de la intro">
        <button
          v-for="option in spacingOptions"
          :key="option.value"
          type="button"
          role="radio"
          class="loading-editor-chip"
          :class="{ 'is-active': spacing === option.value }"
          :aria-checked="spacing === option.value"
          @click="setSpacing(option.value)"
        >{{ option.label }}</button>
      </div>

      <p class="loading-editor-title">Tamaño</p>
      <div class="loading-editor-chips" role="radiogroup" aria-label="Tamaño de la tipografía de la intro">
        <button
          v-for="option in scaleOptions"
          :key="option.value"
          type="button"
          role="radio"
          class="loading-editor-chip"
          :class="{ 'is-active': scale === option.value }"
          :aria-checked="scale === option.value"
          @click="setScale(option.value)"
        >{{ option.label }}</button>
      </div>

      <p class="loading-editor-title">Estilo de carga</p>
      <div class="loading-editor-chips" role="radiogroup" aria-label="Estilo de carga">
        <button
          v-for="option in loaderOptions"
          :key="option.value"
          type="button"
          role="radio"
          class="loading-editor-chip"
          :class="{ 'is-active': loader === option.value }"
          :aria-checked="loader === option.value"
          @click="setLoader(option.value)"
        >{{ option.label }}</button>
      </div>
    </div>

    <!-- Reproducción a pantalla completa, por encima del panel de ajustes -->
    <div v-if="playing" class="intro-preview" role="dialog" aria-modal="true" aria-label="Vista previa de la intro">
      <div class="intro-preview-stage">
        <template v-if="introVideoSrc !== ''">
          <img v-if="introVideoIsGif" class="intro-preview-video" :src="introVideoSrc" alt="" aria-hidden="true" />
          <video v-else class="intro-preview-video" :src="introVideoSrc" autoplay muted loop playsinline aria-hidden="true" />
        </template>
        <component v-else-if="!centralHidden" :is="currentIntro" :key="playKey" />
      </div>
      <div v-if="introVideoSrc === ''" class="intro-preview-feedback">
        <p>Cargando StepLauncher…</p>
        <span v-if="loader === 'dots'" class="intro-preview-dots" aria-hidden="true"><i /><i /><i /></span>
        <span v-else-if="loader === 'orbit'" class="intro-preview-orbit" aria-hidden="true" />
        <span v-else-if="loader === 'pulse'" class="intro-preview-pulse" aria-hidden="true" />
        <div v-else class="intro-preview-bar" aria-hidden="true"><span /></div>
      </div>
      <div class="intro-preview-actions">
        <UiButton variant="ghost" @click="play">Reproducir de nuevo</UiButton>
        <UiButton variant="primary" @click="close">Cerrar</UiButton>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { UiButton, UiColorInput, UiSlider, UiSwitch } from '@/Common/Components/Ui/Index'
import FolderIcon from '@animated-color-icons/lucide-vue/FolderOpen.vue'
import XIcon from '@animated-color-icons/lucide-vue/X.vue'
import { useLoadingScreenEditor } from './LoadingScreenEditor'

const {
  intros,
  introId,
  accent,
  background,
  surface,
  font,
  weight,
  spacing,
  scale,
  loader,
  fontOptions,
  weightOptions,
  spacingOptions,
  scaleOptions,
  loaderOptions,
  playing,
  playKey,
  currentIntro,
  introVideoIsGif,
  introVideoSrc,
  introVideoPath,
  introBgImagePath,
  mediaOpacity,
  centralHidden,
  previewMediaOpacity,
  commitMediaOpacity,
  setCentralHidden,
  baseFileName,
  pickIntroVideo,
  pickIntroBgImage,
  clearIntroVideo,
  clearIntroBgImage,
  setIntro,
  previewAccent,
  previewBackground,
  previewSurface,
  commitColor,
  setFont,
  setWeight,
  setSpacing,
  setScale,
  setLoader,
  play,
  close,
} = useLoadingScreenEditor()
</script>
<style src="./Styles/LoadingScreenEditor.scss" scoped lang="scss"></style>
