<template>
  <div class="rest-mode" :class="`is-${side}`" role="status" aria-live="polite">
    <div class="rest-mode-card">
      <span class="rest-mode-mark" aria-hidden="true">
        <Gamepad2Icon :size="26" :stroke-width="1.8" />
      </span>
      <p class="rest-mode-overline">Sesión en curso</p>
      <h1 class="rest-mode-title">Jugando a Minecraft</h1>
      <p class="rest-mode-version">{{ version }}</p>
      <p v-if="instanceName" class="rest-mode-instance">{{ instanceName }}</p>
      <p class="rest-mode-hint">
        El launcher está en reposo para dejar todos los recursos al juego.
        Al salir de Minecraft, el menú volverá solo.
      </p>
    </div>
  </div>
</template>

<script setup lang="ts">
import Gamepad2Icon from '@animated-color-icons/lucide-vue/Gamepad2.vue'
import { useRestMode } from './RestMode'

const props = defineProps<{
  version: string
  instanceName?: string
  side?: 'both' | 'left' | 'right'
}>()

const { version, instanceName, side } = useRestMode(props)
</script>

<style src="./Styles/RestMode.scss" scoped lang="scss"></style>
