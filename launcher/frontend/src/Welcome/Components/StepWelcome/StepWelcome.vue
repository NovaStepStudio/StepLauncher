<template>
  <section class="step-welcome">
    <!-- Emblema: se coloca con un pop corto mientras el texto sube escalonado. -->
    <div class="step-welcome-mark" aria-hidden="true">
      <RocketIcon :size="34" :stroke-width="1.7" />
    </div>

    <p class="step-welcome-eyebrow">Primer arranque</p>
    <h4 class="step-welcome-title">¡Bienvenido a StepLauncher!</h4>
    <p class="step-welcome-lead">
      Este recorrido te lleva cinco minutos y deja el launcher a tu gusto.
      Puedes saltártelo cuando quieras: todo lo que toques aquí se guarda solo y
      siempre se cambia después en <strong>Ajustes</strong>.
    </p>

    <!-- Lo que se ve por delante: el menú real, ya con tus colores. -->
    <ul class="step-welcome-list">
      <li v-for="(item, index) in highlights" :key="item.text" :style="{ '--index': index }">
        <component :is="item.icon" :size="15" :stroke-width="2" aria-hidden="true" />
        <span>{{ item.text }}</span>
      </li>
    </ul>
  </section>
</template>

<script setup lang="ts">
import RocketIcon from '@animated-color-icons/lucide-vue/Rocket.vue'
import { useStepWelcome } from './StepWelcome'

// Cableado mínimo: los tres avances que se ven en la lista.
const { highlights } = useStepWelcome()
</script>
<style src="./Styles/StepWelcome.scss" scoped lang="scss"></style>