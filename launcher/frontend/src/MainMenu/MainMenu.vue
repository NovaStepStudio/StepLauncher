<template>
  <div class="main-menu" :class="{ 'menu-entered': entered }">
    <!-- Video de fondo (si el fondo es animado) -->
    <video
      v-if="showBackgroundVideo"
      class="main-menu-video"
      :src="bgVideoUrl"
      autoplay
      muted
      loop
      playsinline
      @canplay="markBackgroundVideoReady"
      @error="markBackgroundVideoReady"
      @timeupdate="onVideoProgress"
      @ended="onVideoEnded"
    />

    <!-- Velo de oscurecimiento: va después del video para taparlo también
         (si comparte capa con la imagen, el video lo tapaba y el fondo
         animado nunca se oscurecía). -->
    <div class="main-menu-veil" aria-hidden="true" />

    <!-- Carga del fondo pesado (solo mientras se lee o arranca) -->
    <div v-if="showBgLoader" class="main-menu-loader" role="status">
      <span class="main-menu-loader-pill">
        <span class="main-menu-loader-spinner" aria-hidden="true" />
        Cargando fondo…
      </span>
    </div>

    <!-- Rail lateral flotante: entra desde la izquierda el primero -->
    <MainSidebar data-menu-enter="left" :style="{ '--index': 0 }" @select="onSelectSection" />

    <!-- Tarjeta de cuenta suelta (solo si el interruptor de Apariencia está
         encendido; apagado, la cuenta es un botón del menú, solo uno). -->
    <div v-if="accountCard" class="user-island" data-menu-enter="up" :style="{ '--index': 1 }">
      <UserCard @open="openAccounts" />
    </div>

<!-- Barra de lanzamiento abajo en el centro: sube la última -->
    <MainDock data-menu-enter="up" :style="{ '--index': 2 }" @action="onDockAction" />

    <!-- Widget flotante de la descarga en curso (vive aunque el panel cierre) -->
    <DownloadWidget @view="openDownloadsPanel" />

    <!-- Mini-modal de versión a jugar -->
    <VersionPicker
      v-if="versionPickerOpen"
      @close="closeVersionPicker"
      @downloads="openDownloadsFromPicker"
    />

    <!-- Panel de configuración -->
    <SettingsModal v-if="settingsOpen" @close="closeSettings" />

    <!-- Panel de descargas (boceto simulado) -->
    <DownloadsPanel v-if="downloadsOpen" @close="closeDownloads" />

    <!-- Panel completo de noticias de Minecraft -->
    <NewsPanel v-if="newsOpen" @close="closeNews" />

    <!-- Panel completo de capturas del juego -->
    <ScreenshotsPanel v-if="screenshotsOpen" @close="closeScreenshots" />

    <!-- Panel completo de registros del juego -->
    <LogsPanel v-if="logsOpen" @close="closeLogs" />

    <!-- Panel completo de cuentas del juego -->
    <AccountsPanel v-if="accountsOpen" @close="closeAccounts" />

    <!-- Panel completo de instancias del juego -->
    <InstancesPanel v-if="instancesOpen" @close="closeInstances" />

    <!-- Diálogo de cierres inesperados (lo abre el evento game_crashed) -->
    <CrashDialog v-if="crashVisible" />
  </div>
</template>

<script setup lang="ts">
import { defineAsyncComponent } from 'vue'
import MainSidebar from './Components/MainSidebar/MainSidebar.vue'
import MainDock from './Components/MainDock/MainDock.vue'
import UserCard from './Components/UserCard/UserCard.vue'
import { DownloadWidget } from '@/Widgets/Index'
import { CrashDialog, crashVisible } from '@/Crash/Index'
import { useMainMenu } from './MainMenu'

// Paneles pesados bajo demanda: cada uno sale en su propio chunk JS/CSS
// y solo se descarga al abrirse (el arranque queda ligero).
const NewsPanel = defineAsyncComponent(() => import('@/News/NewsPanel.vue'))
const ScreenshotsPanel = defineAsyncComponent(() => import('@/Screenshots/ScreenshotsPanel.vue'))
const LogsPanel = defineAsyncComponent(() => import('@/Logs/LogsPanel.vue'))
const AccountsPanel = defineAsyncComponent(() => import('@/Accounts/AccountsPanel.vue'))
const InstancesPanel = defineAsyncComponent(() => import('@/Instances/InstancesPanel.vue'))
const SettingsModal = defineAsyncComponent(() => import('../Settings/SettingsModal.vue'))
const DownloadsPanel = defineAsyncComponent(() => import('../Downloads/Downloads.vue'))
const VersionPicker = defineAsyncComponent(
  () => import('./Components/VersionPicker/VersionPicker.vue'),
)

// Puerta de entrada: sin entered el menú está tras el bootstrap y no anima.
withDefaults(
  defineProps<{
    entered?: boolean
  }>(),
  {
    entered: false,
  },
)

// Cableado mínimo: estado visual del menú principal.
const {
  settingsOpen,
  downloadsOpen,
  versionPickerOpen,
  screenshotsOpen,
  logsOpen,
  accountsOpen,
  instancesOpen,
  newsOpen,
  onSelectSection,
  onDockAction,
  closeSettings,
  closeDownloads,
  closeNews,
  openDownloadsPanel,
  closeVersionPicker,
  openDownloadsFromPicker,
  closeScreenshots,
  closeLogs,
  accountCard,
  openAccounts,
  closeAccounts,
  closeInstances,
  bgVideoUrl,
  showBackgroundVideo,
  showBgLoader,
  markBackgroundVideoReady,
  onVideoProgress,
  onVideoEnded,
} = useMainMenu()
</script>
<style src="./Styles/MainMenu.scss" scoped lang="scss"></style>
