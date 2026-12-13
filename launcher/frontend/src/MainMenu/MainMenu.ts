// Lógica del menú principal (interfaz del launcher).
// Sin estados activos persistentes: los botones solo reaccionan al hover.
// También traduce los eventos del tray a las mismas acciones del menú.
import { computed, ref } from 'vue'
import { useAppearance } from '@/Common/Composables/Appearance'
import { setAndroidBackFallback } from '@/Common/Composables/Escape'
import { ensureMenuAvailability } from '@/Common/Composables/MenuAvailability'
import { useBackground } from '@/Common/Composables/Background'
import {
  onBackgroundVideoEnded,
  onBackgroundVideoError,
} from '@/Common/Composables/Background'
import {
  resetPresenceSection,
  setPresenceSection,
  type RichPresenceSection,
} from '@/Common/Composables/RichPresence'
import { playVersion } from '@/Downloads/Index'
import { launchGameInstance, onTrayEvent } from '@/Common/NativeWails/Index'
import { useAccountStore } from '@/Accounts/Store'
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
  mods: 'mods',
  modmanager: 'mods',
  news: 'news',
  accounts: 'accounts',
  // El botón de cuenta es el acceso a cuentas: misma sección en Discord.
  account: 'accounts',
}

// Crea el estado visual del menú principal.
export function useMainMenu() {
  // Estado del interruptor de noticias (puerta del Dock y del panel).
  void ensureNewsVisibilityLoaded()
  // Capturas, versiones y mods: los botones solo se pintan si hay datos.
  void ensureMenuAvailability()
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
  // Panel de mods abierto o cerrado.
  const modsOpen = ref<boolean>(false)
  // Identificador de proyecto a abrir directamente al entrar en Mods.
  const modsInitialProjectId = ref<string>('')
  // Panel de gestión de mods instalados abierto o cerrado.
  const modManagerOpen = ref<boolean>(false)
  // Panel de noticias abierto o cerrado (solo si están activadas).
  const newsOpen = ref<boolean>(false)

  // Fondo del launcher (video de fondo si hay + loader si pesa).
  const { bgVideoSrc, bgVideoIsGif, showBackgroundVideo, showBgLoader, markBackgroundVideoReady } =
    useBackground()

  function onVideoEnded(): void {
    onBackgroundVideoEnded()
  }

  // El <video> no pudo reproducir: se avisa y se queda el fondo de fábrica.
  function onVideoError(): void {
    onBackgroundVideoError()
  }

  // Algunos webviews ignoran el atributo autoplay: al llegar los metadatos
  // se fuerza play() con el vídeo silenciado (misma política que autoplay).
  function onVideoLoadedMetadata(event: Event): void {
    const el = event.currentTarget as HTMLVideoElement | null
    if (el === null) {
      return
    }
    el.muted = true
    if (el.paused) {
      void el.play().catch(() => {})
    }
  }

  // Tipo MIME del vídeo para el <source> (lo que el webview sepa leer).
  const videoMimeType = computed<string>(() => {
    const raw = bgVideoSrc.value.trim().toLowerCase()
    // data URI: el tipo va en la propia cabecera del data URI.
    const dataMatch = /^data:([^;,]+)/.exec(raw)
    if (dataMatch !== null) {
      return dataMatch[1] ?? 'video/mp4'
    }
    const url = raw.split('?')[0]
    if (url.endsWith('.webm')) {
      return 'video/webm'
    }
    if (url.endsWith('.mov')) {
      return 'video/quicktime'
    }
    return 'video/mp4'
  })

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
    } else if (id === 'mods') {
      modsOpen.value = true
    } else if (id === 'modmanager') {
      modManagerOpen.value = true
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
    } else if (id === 'mods') {
      modsOpen.value = true
    } else if (id === 'modmanager') {
      modManagerOpen.value = true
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

  // Atiende el botón "ver" del widget: descarga del juego o gestor de Java.
  // El gestor de Java vive dentro de Ajustes y se abre solo al montarse
  // (el estado compartido deja la petición preparada).
  function onWidgetView(kind: 'game' | 'java'): void {
    if (kind === 'java') {
      settingsOpen.value = true
      setPresenceSection('settings')
      return
    }
    openDownloadsPanel()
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

  // Cierra el panel de gestión de mods instalados.
  function closeModManager(): void {
    modManagerOpen.value = false
    resetPresenceSection()
  }

  // Pasa del gestor de mods al navegador de Mods (más actualizado en Modrinth).
  // Si se pasa un identificador de proyecto, el navegador abre directamente su ficha.
  function openModsFromModManager(projectId?: string): void {
    modManagerOpen.value = false
    modsInitialProjectId.value = projectId?.trim() ?? ''
    modsOpen.value = true
    setPresenceSection('mods')
  }

  // Cierra el panel de mods.
  function closeMods(): void {
    modsOpen.value = false
    modsInitialProjectId.value = ''
    resetPresenceSection()
  }


  // Cierra el panel de noticias.
  function closeNews(): void {
    newsOpen.value = false
    resetPresenceSection()
  }

  const accountStore = useAccountStore()
  let stopTrayEvents: (() => void) | null = null
  function ensureTrayEvents(): void {
    if (stopTrayEvents !== null) {
      return
    }
    stopTrayEvents = onTrayEvent((event) => {
      switch (event.type) {
        case 'tray_open_settings':
          settingsOpen.value = true
          setPresenceSection('settings')
          break
        case 'tray_open_instances':
          instancesOpen.value = true
          setPresenceSection('instances')
          break
        case 'tray_open_downloads':
          downloadsOpen.value = true
          setPresenceSection('downloads')
          break
        case 'tray_launch_version':
          if (event.value !== '') {
            void playVersion(event.value)
          }
          break
        case 'tray_launch_instance':
          if (event.value !== '') {
            void launchGameInstance(event.value)
          }
          break
        case 'tray_account_selected':
          if (event.value !== '') {
            void accountStore.chooseAccount(event.value)
          }
          break
      }
    })
  }
  ensureTrayEvents()

  // Ultimo recurso del boton Atras de Android: si ningun panel registro su
  // propia salida, cerramos aqui el que este abierto. Si no hay nada abierto
  // devolvemos false y la actividad no hace nada (nunca sale de la app).
  setAndroidBackFallback(() => {
    const closers: Array<() => boolean> = [
      () => {
        if (!settingsOpen.value) return false
        closeSettings()
        return true
      },
      () => {
        if (!versionPickerOpen.value) return false
        closeVersionPicker()
        return true
      },
      () => {
        if (!modManagerOpen.value) return false
        closeModManager()
        return true
      },
      () => {
        if (!modsOpen.value) return false
        closeMods()
        return true
      },
      () => {
        if (!instancesOpen.value) return false
        closeInstances()
        return true
      },
      () => {
        if (!accountsOpen.value) return false
        closeAccounts()
        return true
      },
      () => {
        if (!downloadsOpen.value) return false
        closeDownloads()
        return true
      },
      () => {
        if (!screenshotsOpen.value) return false
        closeScreenshots()
        return true
      },
      () => {
        if (!logsOpen.value) return false
        closeLogs()
        return true
      },
      () => {
        if (!newsOpen.value) return false
        closeNews()
        return true
      },
    ]
    for (const close of closers) {
      if (close()) {
        return true
      }
    }
    return false
  })

  return {
    accountCard,
    settingsOpen,
    downloadsOpen,
    versionPickerOpen,
    screenshotsOpen,
    logsOpen,
    accountsOpen,
    instancesOpen,
    modsOpen,
    modsInitialProjectId,
    modManagerOpen,
    newsOpen,
    onSelectSection,
    onDockAction,
    closeSettings,
    closeDownloads,
    closeNews,
    openDownloadsPanel,
    onWidgetView,
    closeVersionPicker,
    closeScreenshots,
    closeLogs,
    openAccounts,
    closeAccounts,
    closeInstances,
    closeMods,
    closeModManager,
    openModsFromModManager,
    openDownloadsFromPicker,
    bgVideoSrc,
    bgVideoIsGif,
    videoMimeType,
    showBackgroundVideo,
    showBgLoader,
    markBackgroundVideoReady,
    onVideoEnded,
    onVideoError,
    onVideoLoadedMetadata,
  }
}
