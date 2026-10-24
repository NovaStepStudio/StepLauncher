// Lógica del menú principal (solo interfaz, sin backend Go).
// Sin estados activos persistentes: los botones solo reaccionan al hover.
import { ref } from 'vue'
import { useAppearance } from '@/Common/Composables/Appearance'
import { useBackground } from '@/Common/Composables/Background'
import {
  onBackgroundVideoEnded,
  onBackgroundVideoProgress,
} from '@/Common/Composables/Background'
import {
  resetPresenceSection,
  setPresenceSection,
  type RichPresenceSection,
} from '@/Common/Composables/RichPresence'
import { playVersion } from '@/Downloads/Index'
import { closeLogsPanel, logsVisible } from '@/Logs/Index'
import { ensureNewsVisibilityLoaded, isNewsVisible } from '@/Widgets/Index'
import { useVersionSelection } from './Components/VersionSelector/VersionSelection'

// Entradas del menú con estado propio en Discord. El backend traduce la clave
// al texto ("Explorando instancias", "Ajustando el launcher"…); lo que no esté
// aquí (por ejemplo "play") deja la presencia como está.
const PRESENCE_BY_ACTION: Record<string, RichPresenceSection> = {
  settings: 'settings',
  downloads: 'downloads',
  version: 'versions',
  screenshots: 'screenshots',
  instances: 'instances',
  news: 'news',
  accounts: 'accounts',
  // El botón de cuenta es el acceso a cuentas: misma sección en Discord.
  account: 'accounts',
}

// Crea el estado visual del menú principal.
export function useMainMenu() {
  // Estado del interruptor de noticias (puerta del Dock y del panel).
  void ensureNewsVisibilityLoaded()
  // Tarjeta de cuenta suelta (Apariencia > Menú principal): encendida pinta la
  // isla de abajo a la izquierda y el acceso a cuentas no es un botón del menú.
  const accountCard = useAppearance().accountCard
  // Modal de configuración abierto o cerrado.
  const settingsOpen = ref<boolean>(false)
  // Panel de descargas abierto o cerrado.
  const downloadsOpen = ref<boolean>(false)
  // Mini-modal de versión a jugar abierto o cerrado.
  const versionPickerOpen = ref<boolean>(false)
  // Panel de capturas abierto o cerrado.
  const screenshotsOpen = ref<boolean>(false)
  // Panel de registros del juego abierto o cerrado (estado compartido: lo
  // abren también el diálogo de crash y el evento de caída).
  const logsOpen = logsVisible
  // Panel de cuentas abierto o cerrado.
  const accountsOpen = ref<boolean>(false)
  // Panel de instancias abierto o cerrado.
  const instancesOpen = ref<boolean>(false)
  // Panel de noticias abierto o cerrado (solo si están activadas).
  const newsOpen = ref<boolean>(false)

  // Fondo del launcher (video de fondo si hay + loader si pesa).
  const { bgVideoUrl, showBackgroundVideo, showBgLoader, markBackgroundVideoReady } = useBackground()

  // Bucle real del video de fondo: el atributo loop no reinicia los videos sin
  // duración en la cabecera, así que aquí se detecta el final y se repite.
  function onVideoProgress(): void {
    onBackgroundVideoProgress()
  }

  function onVideoEnded(): void {
    onBackgroundVideoEnded()
  }

  // Refleja en la presencia de Discord la sección que se está abriendo. Solo
  // cuenta si de verdad se abre: Noticias con su interruptor apagado no abren
  // nada y tampoco cambian el estado.
  function trackPresenceSection(id: string): void {
    if (id === 'news' && !isNewsVisible()) {
      return
    }
    const section = PRESENCE_BY_ACTION[id]
    if (section !== undefined) {
      setPresenceSection(section)
    }
  }

  // Atiende la sección elegida (cualquier botón puede vivir en el sidebar:
  // Ajustes abre el modal; Descargas, Noticias y Cuenta abren su panel).
  function onSelectSection(id: string): void {
    trackPresenceSection(id)
    if (id === 'settings') {
      settingsOpen.value = true
    } else if (id === 'downloads') {
      downloadsOpen.value = true
    } else if (id === 'version') {
      versionPickerOpen.value = true
    } else if (id === 'screenshots') {
      screenshotsOpen.value = true
    } else if (id === 'logs') {
      logsOpen.value = true
    } else if (id === 'instances') {
      instancesOpen.value = true
    } else if (id === 'account') {
      openAccounts()
    } else if (id === 'news' && isNewsVisible()) {
      newsOpen.value = true
    }
  }

  // Atiende la acción del Dock (Ajustes, Descargas, Noticias y Cuenta abren su
  // panel; el Jugar lanza la versión elegida).
  function onDockAction(id: string): void {
    trackPresenceSection(id)
    if (id === 'settings') {
      settingsOpen.value = true
    } else if (id === 'downloads') {
      downloadsOpen.value = true
    } else if (id === 'version') {
      versionPickerOpen.value = true
    } else if (id === 'screenshots') {
      screenshotsOpen.value = true
    } else if (id === 'logs') {
      logsOpen.value = true
    } else if (id === 'instances') {
      instancesOpen.value = true
    } else if (id === 'account') {
      openAccounts()
    } else if (id === 'play') {
      // Ejecuta la versión elegida (el backend resuelve cuenta y config).
      const { selection } = useVersionSelection()
      if (selection.value !== null) {
        void playVersion(selection.value.id)
      }
    } else if (id === 'news' && isNewsVisible()) {
      newsOpen.value = true
    }
  }

  // Cierra el modal de configuración.
  function closeSettings(): void {
    settingsOpen.value = false
    resetPresenceSection()
  }

  // Cierra el panel de descargas.
  function closeDownloads(): void {
    downloadsOpen.value = false
    resetPresenceSection()
  }

  // Abre el panel de descargas (el widget lo pide tras apuntar a la suya).
  function openDownloadsPanel(): void {
    downloadsOpen.value = true
    setPresenceSection('downloads')
  }

  // Cierra el mini-modal de versión.
  function closeVersionPicker(): void {
    versionPickerOpen.value = false
    resetPresenceSection()
  }

  // Cierra el panel de capturas.
  function closeScreenshots(): void {
    screenshotsOpen.value = false
    resetPresenceSection()
  }

  // Cierra el panel de registros del juego.
  function closeLogs(): void {
    closeLogsPanel()
    resetPresenceSection()
  }

  // Abre el panel de cuentas (lo pide la tarjeta de usuario).
  function openAccounts(): void {
    accountsOpen.value = true
    setPresenceSection('accounts')
  }

  // Cierra el panel de cuentas.
  function closeAccounts(): void {
    accountsOpen.value = false
    resetPresenceSection()
  }

  // Cierra el panel de instancias.
  function closeInstances(): void {
    instancesOpen.value = false
    resetPresenceSection()
  }

  // Del mini-modal a descargas (a por más versiones).
  function openDownloadsFromPicker(): void {
    versionPickerOpen.value = false
    downloadsOpen.value = true
    setPresenceSection('downloads')
  }

  // Cierra el panel de noticias.
  function closeNews(): void {
    newsOpen.value = false
    resetPresenceSection()
  }

  return {
    accountCard,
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
    closeScreenshots,
    closeLogs,
    openAccounts,
    closeAccounts,
    closeInstances,
    openDownloadsFromPicker,
    bgVideoUrl,
    showBackgroundVideo,
    showBgLoader,
    markBackgroundVideoReady,
    onVideoProgress,
    onVideoEnded,
  }
}
