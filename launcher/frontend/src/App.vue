<template>
  <div class="app-shell" :data-app="appName" :data-menu="bootstrapped ? 'entered' : 'loading'">
    <!-- El menú monta detrás durante el aplicado para llegar ya pintado -->
    <MainMenu v-if="menuMounted" :entered="bootstrapped" />
    <!-- Intermediario de arranque: intro + caché inicial con feedback -->
    <Bootstrap v-if="!bootstrapped" @applied="mountMenu" @done="markBootstrapped" />
    <!-- Bienvenida del primer arranque: va ENCIMA del menú y es translúcida.
         Bajo demanda como los paneles pesados del menú (solo se necesita una
         vez, en el primer arranque) para no engordar el chunk inicial. -->
    <Welcome v-if="welcomeVisible" @finished="hideWelcome" />
    <!-- Avisos globales (van por encima de todo, incluido el arranque) -->
    <UiNotifications />
  </div>
</template>

<script setup lang="ts">
import { defineAsyncComponent } from 'vue'
import MainMenu from '@/MainMenu/MainMenu.vue'
import { Bootstrap } from '@/Bootstrap/Index'
import { UiNotifications } from '@/Common/Components/Ui/Index'
import { useAppShell } from './App'

// Paneles pesados bajo demanda: cada uno sale en su propio chunk JS/CSS y solo
// se descarga al abrirse (el arranque queda ligero). La bienvenida además lee
// las secciones de Ajustes para heredar sus valores de fábrica, así que
// mantenerla fuera del chunk inicial se nota en el peso de arranque.
const Welcome = defineAsyncComponent(() => import('@/Welcome/Index'))

// Cableado mínimo: montaje tras el panel, entrada del menú y bienvenida.
const {
  appName,
  menuMounted,
  bootstrapped,
  welcomeVisible,
  mountMenu,
  markBootstrapped,
  hideWelcome,
} = useAppShell()
</script>
<style scoped lang="scss">
.app-shell {
  height: 100%;
  width: 100%;
  background: var(--color-background);
  color: var(--color-text);
}
</style>