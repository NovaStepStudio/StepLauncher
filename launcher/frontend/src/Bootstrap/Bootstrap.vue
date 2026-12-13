<template>
  <div
    class="bootstrap"
    :class="{ 'is-leaving': phase === 'leaving' }"
    :data-loader="loader"
    :data-custom-video="introVideoSrc !== ''"
  >
    <!-- Fondo personalizado en su propia capa, con la opacidad elegida -->
    <div class="bootstrap-bg" aria-hidden="true" />
    <!-- Animación custom: ocupa todo el bootstrap y sustituye la intro y el
         feedback. GIF = <img> animado; MP4/WEBM = <video> en bucle silenciado
         (los 15 s son solo una guía de duración del archivo, no un corte). -->
    <template v-if="showCustomVideo">
      <img
        v-if="introVideoIsGif"
        class="bootstrap-custom-video"
        :src="introVideoSrc"
        alt=""
        aria-hidden="true"
      />
      <video
        v-else
        class="bootstrap-custom-video"
        :src="introVideoSrc"
        autoplay
        muted
        loop
        playsinline
        aria-hidden="true"
      />
    </template>
    <template v-else>
    <div class="bootstrap-panel">
      <!-- Escenario central: la intro elegida siempre queda en el centro -->
      <div class="bootstrap-stage">
        <component
          v-if="mode === 'startup' && introVisible && !centralHidden"
          :is="currentIntro"
          @finished="onIntroFinished"
        />
        <!-- Pausa de migración: mismo panel, sin intro, con aviso claro. -->
        <div v-else-if="mode === 'migration'" class="bootstrap-migration">
          <p class="bootstrap-migration-title">Cambiando la carpeta del launcher</p>
          <p class="bootstrap-migration-hint">No cierres la app: estamos moviendo todo tu contenido.</p>
        </div>
      </div>

      <!-- Zona inferior: el texto vive abajo para no mover las letras -->
      <!-- Reserva fija: mantiene el sitio aunque el texto flote más arriba -->
      <div class="bootstrap-feedback-spacer" aria-hidden="true" />
      <div class="bootstrap-feedback-zone">
        <!-- Feedback real: solo aparece tras la intro -->
        <div v-if="phase !== 'intro'" class="bootstrap-feedback">
          <div class="bootstrap-meta">
            <p class="bootstrap-status">{{ status }}</p>
            <p class="bootstrap-percent">{{ progress }} %</p>
          </div>
          <div
            v-if="loader === 'bar'"
            class="bootstrap-bar"
            role="progressbar"
            :aria-valuenow="progress"
            aria-valuemin="0"
            aria-valuemax="100"
            :aria-label="status"
          >
            <div class="bootstrap-fill" :style="{ width: `${progress}%` }" />
          </div>
          <!-- Los cargadores alternativos van debajo del texto, en flujo:
               nunca se pisan con el estado ni con el porcentaje. -->
          <div
            v-if="loader !== 'bar'"
            class="bootstrap-loader-alt"
            role="progressbar"
            :aria-valuenow="progress"
            aria-valuemin="0"
            aria-valuemax="100"
            :aria-label="status"
          >
            <span v-if="loader === 'dots'" class="bootstrap-dots" aria-hidden="true">
              <i /><i /><i />
            </span>
            <span v-else-if="loader === 'orbit'" class="bootstrap-orbit" aria-hidden="true" />
            <span v-else class="bootstrap-pulse" aria-hidden="true" />
          </div>
        </div>
        <p v-else class="bootstrap-hint">Cargando StepLauncher…</p>
      </div>
    </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useLoadingScreen } from '@/Common/Composables/LoadingScreen'
import { findIntro } from './Registry'
import { useBootstrap } from './Bootstrap'
import type { BootstrapMode } from './Types'

// Cableado mínimo: applied monta el menú detrás, done quita el panel.
const props = withDefaults(defineProps<{ mode?: BootstrapMode }>(), { mode: 'startup' })
const emit = defineEmits<{
  (event: 'applied'): void
  (event: 'done'): void
}>()
const { loader, introId, introVideoSrc, introVideoPath, centralHidden, resolveIntroMedia } = useLoadingScreen()
const { phase, status, progress, appearanceReady, onIntroFinished, runMigrationSequence } = useBootstrap(
  () => emit('done'),
  () => emit('applied'),
  props.mode,
)
const currentIntro = computed(() => findIntro(introId.value).component)

// La animación custom manda: si hay archivo, ocupa el bootstrap entero y no se
// monta ninguna intro (que es lo que normalmente dispara la carga real).
// Con GIF se pinta un <img> porque el motor de media del webview no lo anima.
const showCustomVideo = computed<boolean>(
  () => introVideoSrc.value !== '' && props.mode === 'startup',
)
const introVideoIsGif = computed<boolean>(
  () => introVideoSrc.value.startsWith('data:image/gif') || /\.gif$/i.test(introVideoPath.value),
)

// La config se aplica al instante; la animación espera 1 s. No se monta
// ninguna intro hasta que la apariencia guardada ya está puesta, para que
// nunca se vea Ruleta antes de la elegida.
const introVisible = ref<boolean>(false)
let introTimer: number | undefined
let disposed = false
onMounted(() => {
  if (props.mode === 'migration') {
    // La mudanza ya está en marcha: el panel solo muestra su avance.
    void runMigrationSequence()
    return
  }
  void appearanceReady.then(async () => {
    if (disposed) return
    await resolveIntroMedia()
    if (disposed) return
    // Sin intro que emita 'finished': arrancamos la secuencia de carga aquí.
    // El guard de useBootstrap evita duplicarla si algo llega a emitir igual.
    if (showCustomVideo.value || centralHidden.value) {
      onIntroFinished()
      return
    }
    introTimer = window.setTimeout(() => {
      introVisible.value = true
    }, 1000)
  })
})
onUnmounted(() => {
  disposed = true
  if (introTimer !== undefined) window.clearTimeout(introTimer)
})
</script>
<style src="./Styles/Bootstrap.scss" scoped lang="scss"></style>
