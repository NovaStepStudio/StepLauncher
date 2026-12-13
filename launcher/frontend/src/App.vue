<template>
  <div class="app-shell" :data-app="appName" :data-menu="bootstrapped ? 'entered' : 'loading'">
    <!-- El menú monta detrás durante el aplicado para llegar ya pintado.
         Mientras corre un juego se desmonta: el modo reposo ocupa su lugar. -->
    <MainMenu v-if="menuMounted && !activeGame" :entered="bootstrapped" />
    <!-- Modo reposo: capa oscura y ficha mínima de la sesión. La SurfaceView
         del juego se pinta encima; esto queda detrás y libera el menú. -->
    <RestMode
      v-if="activeGame"
      :version="activeGame.version"
      :instance-name="activeGame.instanceName"
      :side="activeGame.marginSide"
    />
    <!-- Intermediario de arranque: intro + caché inicial con feedback -->
    <Bootstrap v-if="!bootstrapped" @applied="mountMenu" @done="markBootstrapped" />
    <!-- Misma pantalla como pausa: mueve la carpeta sin cerrar la app. -->
    <Bootstrap v-else-if="migrationActive" mode="migration" @done="clearMigration" />
    <!-- Bienvenida del primer arranque: va ENCIMA del menú y es translúcida.
         Bajo demanda como los paneles pesados del menú (solo se necesita una
         vez, en el primer arranque) para no engordar el chunk inicial. -->
    <Welcome v-if="welcomeVisible && !activeGame" @finished="hideWelcome" />
    <!-- Avisos globales (van por encima de todo, incluido el arranque) -->
    <UiNotifications />
    <!-- Confirmaciones propias: sustituyen a window.confirm -->
    <UiConfirm />
  </div>
</template>

<script setup lang="ts">
import { defineAsyncComponent } from 'vue'
import MainMenu from '@/MainMenu/MainMenu.vue'
import { RestMode } from '@/RestMode/Index'
import { Bootstrap } from '@/Bootstrap/Index'
import { UiConfirm, UiNotifications } from '@/Common/Components/Ui/Index'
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
  activeGame,
  migrationActive,
  clearMigration,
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