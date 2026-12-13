// Lógica del modal de configuración (la apariencia persiste en launcher_config.json).
// Opciones trazables a los internals de Wails (engineconfig + servicios).
// Las secciones viven en Sections/ (datos estáticos por archivo); aquí solo
// estado y acciones. Sin watchers: cada cambio de campo llama a su setter
// (setSwitch/setNumber/setText/setListItem) y este notifica una sola vez a
// la apariencia global y al backend. Nada reacciona solo.
import { computed, markRaw, nextTick, onUnmounted, reactive, ref, type ComponentPublicInstance } from 'vue'
import { popEscapeHandler, pushEscapeHandler, useEscape } from '@/Common/Composables/Escape'
import {
  applyAppearance,
  applyUiScale,
  commitAppearance,
  loadAppearanceFromBackend,
  refreshActiveFonts,
  useAppearance,
} from '@/Common/Composables/Appearance'
import type { UiSelectOption } from '@/Common/Components/Ui/UiSelect/UiSelect'
import { confirmAction, notify } from '@/Common/Components/Ui/Index'
import type { GPUInfo } from '@/Common/NativeWails/Index'
import type { JavaInstallation } from '@/Common/NativeWails/Index'
import {
  deleteAllLogs,
  getDirectorySettings,
  onMigrationDone,
  openLogFolder,
  pickStorageDirectory,
} from '@/Common/NativeWails/Index'
import { useDirectoryMigration } from '@/Common/Composables/DirectoryMigration'
import type { SettingField, SettingGroup, SettingSection, SettingSectionId } from './Types'
import {
  baseFileName,
  clearBackendCache,
  clearBgTrack,
  customFonts,
  getStorageDraft,
  gpuDeviceOptions,
  invalidateBackendCache,
  javaInstallOptions,
  loadBackendSettings,
  loadCustomFonts,
  loadManagedJava,
  managedJavaInstalls,
  managedJavaOptions,
  markBackendSynced,
  pickBgTrack,
  pickCustomAgentJar,
  pickNativeBackground,
  refreshBackendCache,
  saveBackendSetting,
  setStorageDraft,
  saveBgImages,
  useManagedJava,
} from './SettingsBackend'
import {
  aboutSection,
  appearanceSection,
  downloadsSection,
  gameSection,
  generalSection,
  shortcutsSection,
  storageSection,
} from './Sections/Index'
import { comboParts, useShortcuts } from '@/Common/Composables/Shortcuts'
import { previewBackgroundMusicVolume } from '@/Common/Composables/BackgroundMusic'
import { consumeJavaManagerRequest } from '@/Common/Composables/JavaDownloads'
import { isNewsVisible, setNewsVisible } from '@/Widgets/Index'
import { isAndroid } from '@/Common/Composables/Platform'

// Opciones que no existen en Android: bandeja, autostart, pantalla completa,
// presencia de Discord y ocultar la ventana al jugar. La ventana del juego y
// los atajos tampoco aplican a una APK (no hay ventana del launcher ni
// teclado físico). El escritorio las conserva todas.
const ANDROID_HIDDEN_FIELDS = new Set<string>([
  'richPresence',
  'launcherFullscreen',
  'startWithSystem',
  'trayOnClose',
  'hideLauncher',
  'openLogsFolder',
  // En Android se usa StepRuntime: el Java oficial de Mojang no se descarga
  // (ni se ofrece). La gestión/cambio de Java sigue disponible.
  'downloadJava',
])

// Grupos que solo existen en una plataforma. «Gráficos» se parte en dos
// grupos con la misma etiqueta: gpu (Mesa/NVIDIA de escritorio) y
// androidGraphics (GL4ES/Zink/LWJGL de StepRuntime). Así la pantalla de
// Android deja de arrastrar opciones de escritorio y al revés.
const DESKTOP_HIDDEN_GROUPS = new Set<string>(['androidGraphics', 'androidScreen'])
const ANDROID_HIDDEN_GROUPS = new Set<string>(['gpu', 'window'])

// Devuelve las secciones visibles en esta plataforma. Se copian los objetos
// (no se mutan los datos estáticos de Sections/) para no afectar a otras
// vistas que lean las mismas secciones.
function buildSectionList(): SettingSection[] {
  const all: SettingSection[] = [
    generalSection,
    gameSection,
    downloadsSection,
    storageSection,
    appearanceSection,
    shortcutsSection,
    aboutSection,
  ]
  if (!isAndroid) {
    // El escritorio no usa StepRuntime: se quitan sus grupos completos
    // (gráficos Android y margen de pantalla), no solo campo por campo.
    return all.map((section) => ({
      ...section,
      groups: section.groups.filter((group) => !DESKTOP_HIDDEN_GROUPS.has(group.id)),
    }))
  }
  return all
    .filter((section) => section.id !== 'shortcuts')
    .map((section) => ({
      ...section,
      groups: section.groups
        // En una APK no se configuran ni los backends Mesa ni la ventana.
        .filter((group) => !(section.id === 'game' && ANDROID_HIDDEN_GROUPS.has(group.id)))
        .map((group) => ({
          ...group,
          fields: group.fields
            .filter((field) => !ANDROID_HIDDEN_FIELDS.has(field.key))
            .map((field) => {
              // En Android la interfaz arranca al 60 % y no puede pasar del
              // 125 %: no hay espacio para el zoom de escritorio.
              if (section.id === 'appearance' && field.key === 'uiScale' && field.kind === 'slider') {
                return { ...field, max: 125, default: 60 }
              }
              // En Android se quita «Oficial de Mojang» del modo de Java:
              // StepRuntime usa el Java del sistema/gestionado/manual. La
              // gestión Javas y el cambio de Java siguen intactos.
              if (section.id === 'game' && field.key === 'javaMode' && field.kind === 'select') {
                return {
                  ...field,
                  default: 'auto',
                  options: field.options.filter((option) => option.value !== 'mojang'),
                }
              }
              // En Android se permite la carpeta personalizada (SAF) además
              // de la compartida de la app; los modos portable/.minecraft no
              // tienen sentido dentro de una APK.
              if (section.id === 'storage' && field.key === 'dirMode' && field.kind === 'select') {
                return {
                  ...field,
                  label: 'Ubicación',
                  hint: 'Elige una carpeta escribible: el almacenamiento compartido o tu microSD. Se moverá todo el contenido al aplicar.',
                  options: [
                    { value: 'normal', label: 'Almacenamiento compartido' },
                    { value: 'custom', label: 'Personalizada (microSD u otra carpeta)' },
                  ],
                }
              }
              return field
            }),
        }))
        // Un grupo que se queda sin campos (p. ej. «Contenido» en Android)
        // no debe pintar una cabecera vacía.
        .filter((group) => group.fields.length > 0),
    }))
}

// Grupo visible con su sección (para resultados del buscador).
export interface VisibleGroup {
  section: SettingSection
  group: SettingGroup
}

// Claves de colores planos (las mismas de Appearance: llave → variable CSS).
const PLAIN_KEYS: string[] = [
  'background',
  'surface',
  'surface2',
  'surface3',
  'border',
  'borderStrong',
  'faint',
  'danger',
]

// Crea el estado del modal. Recibe el cierre ya cableado desde el .vue.
export function useSettingsModal(emitClose: () => void) {
  // Todas las secciones con sus grupos y campos (vienen de Sections/).
  // Los iconos son componentes: se marcan con markRaw para que el
  // reactive() no los convierta en proxies (Vue avisa si un componente
  // llega como objeto reactivo al <component :is>).
  const sectionList: SettingSection[] = buildSectionList()
  for (const section of sectionList) {
    section.icon = markRaw(section.icon)
    for (const group of section.groups) {
      group.icon = markRaw(group.icon)
    }
  }
  const sections = reactive<SettingSection[]>(sectionList)

  // Sección visible.
  const activeSection = ref<SettingSectionId>('general')

  // Texto del buscador.
  const query = ref<string>('')

  // Buscador de la cabecera: plegado hasta que se toca su botón.
  const searchExpanded = ref<boolean>(false)
  const searchInput = ref<HTMLInputElement | null>(null)

  // Enlaza el input con `:ref` (VNodeRef no acepta un Ref suelto).
  function setSearchInput(element: Element | ComponentPublicInstance | null): void {
    searchInput.value = element instanceof HTMLInputElement ? element : null
  }

  // Despliega el buscador y enfoca el campo para escribir sin otro clic.
  function expandSearch(): void {
    searchExpanded.value = true
    void nextTick(() => {
      searchInput.value?.focus()
    })
  }

  // Si no hay texto, se pliega al salir del campo.
  function onSearchBlur(): void {
    if (query.value.trim() === '') {
      searchExpanded.value = false
    }
  }

  // Grupos contraídos por id.
  const collapsed = ref<Record<string, boolean>>({})

  // Valores locales por tipo (sin persistencia).
  const switches = ref<Record<string, boolean>>({})
  const numbers = ref<Record<string, number>>({})
  const texts = ref<Record<string, string>>({})
  const lists = ref<Record<string, string[]>>({})

  // Claves tocadas por el usuario en esta apertura: la foto del backend
  // llega tarde (Java, red…) y no debe pisar lo recién escrito o pulsado.
  const touchedKeys = ref<Set<string>>(new Set())

  // Botones recién pulsados (confirmación visual local).
  const pressedKeys = ref<Record<string, boolean>>({})

  // Sub-modal de tipografías abierto o cerrado (Escape lo cierra primero).
  const fontManagerOpen = ref<boolean>(false)

  // Abre el gestor de tipografías.
  function openFontManager(): void {
    if (fontManagerOpen.value) {
      return
    }
    fontManagerOpen.value = true
    pushEscapeHandler(closeFontManager)
  }

  // Cierra el gestor de tipografías.
  function closeFontManager(): void {
    popEscapeHandler(closeFontManager)
    fontManagerOpen.value = false
  }

  // Cuántas tipografías hay importadas (etiqueta del botón).
  const fontCount = computed<number>(() => customFonts.value.length)

  // Sub-modal del gestor de Javas abierto o cerrado (Escape lo cierra antes
  // que el propio panel de configuración).
  const javaManagerOpen = ref<boolean>(false)

  // Abre el gestor de Javas.
  function openJavaManager(): void {
    if (javaManagerOpen.value) {
      return
    }
    javaManagerOpen.value = true
    pushEscapeHandler(closeJavaManager)
  }

  // Cierra el gestor de Javas.
  function closeJavaManager(): void {
    popEscapeHandler(closeJavaManager)
    javaManagerOpen.value = false
  }

  // Cuántos Javas descargados hay (cuenta de la etiqueta del botón).
  const javaCount = computed<number>(() => managedJavaInstalls.value.length)

  // Aplica un Java descargado al juego: modo managed + ruta del binario en
  // una sola guarda (el selector del panel se actualiza al momento).
  function applyManagedJava(installation: JavaInstallation): void {
    texts.value['javaMode'] = 'managed'
    texts.value['javaManagedPath'] = installation.javaPath
    touchedKeys.value.add('javaMode')
    touchedKeys.value.add('javaManagedPath')
    invalidateBackendCache()
    void useManagedJava(installation.javaPath)
    closeJavaManager()
    notify({
      type: 'success',
      title: 'Java aplicado',
      message: `${installation.providerLabel} ${installation.version} se usará al jugar.`,
    })
  }

  // Refresca la lista tras instalar un Java nuevo (el selector la ve al
  // instante porque la lista es reactiva).
  function onJavaInstalled(_installation: JavaInstallation): void {
    void loadManagedJava()
  }

  // Si se elimina el Java en uso, el juego vuelve al modo automático.
  function onJavaRemoved(installation: JavaInstallation): void {
    void loadManagedJava()
    if ((texts.value['javaManagedPath'] ?? '') !== installation.javaPath) {
      return
    }
    setText('javaManagedPath', '')
    setSelect('javaMode', 'auto')
    notify({
      type: 'info',
      title: 'Java del juego cambiado',
      message: 'La instalación que estaba en uso se eliminó: vuelve al Java automático.',
    })
  }

  // Aplica una familia elegida en el gestor de tipografías y la refleja en el
  // panel (así el desplegable de fuente no se queda con el valor viejo).
  function applyFontFamily(key: 'uiFontFamily' | 'displayFontFamily', value: string): void {
    texts.value[key] = value
    touchedKeys.value.add(key)
    if (applyFieldToAppearance('text', key)) {
      commitAppearance()
    }
  }

  // Tras una mudanza correcta el panel sigue abierto: refresca la ruta para
  // que no siga mostrando la carpeta anterior.
  const stopMigrationListener = onMigrationDone((event) => {
    if (!event.ok) return
    void getDirectorySettings().then((info) => {
      if (info === null) return
      texts.value['dirMode'] = info.mode
      texts.value['customDir'] = info.customPath
      setStorageDraft(info.mode, info.customPath)
    })
  })

  // Limpia la pila de Escape si el modal se desmonta con un sub abierto.
  onUnmounted(() => {
    popEscapeHandler(closeFontManager)
    popEscapeHandler(closeJavaManager)
    stopMigrationListener()
  })

  // Entradas de archivos por clave (los input file ocultos).
  const fileInputs: Record<string, HTMLInputElement | null> = {}

  // La apariencia es preferencia global (persiste sola): el panel la refleja
  // y cada cambio suyo se confirma en toda la app.
  const appearance = useAppearance()

  // Atajos globales (zoom y los que vengan): viven en su tienda y se
  // guardan al toque en launcher_config.json.
  const shortcuts = useShortcuts()

  // Reconstruye las sombras globales desde sus diez controles.
  function rebuildSlotShadows(): void {
    appearance.titleShadow.value =
      switches.value['titleShadowEnabled'] === true
        ? {
            color: texts.value['titleShadowColor'] ?? '#000000',
            blur: Math.min(12, Math.max(0, Math.round(numbers.value['titleShadowBlur'] ?? 4))),
            offsetX: Math.min(8, Math.max(-8, Math.round(numbers.value['titleShadowX'] ?? 0))),
            offsetY: Math.min(8, Math.max(-8, Math.round(numbers.value['titleShadowY'] ?? 2))),
          }
        : null
    appearance.textShadow.value =
      switches.value['textShadowEnabled'] === true
        ? {
            color: texts.value['textShadowColor'] ?? '#000000',
            blur: Math.min(12, Math.max(0, Math.round(numbers.value['textShadowBlur'] ?? 4))),
            offsetX: Math.min(8, Math.max(-8, Math.round(numbers.value['textShadowX'] ?? 0))),
            offsetY: Math.min(8, Math.max(-8, Math.round(numbers.value['textShadowY'] ?? 2))),
          }
        : null
  }

  // Puente con la apariencia global: aplica un cambio del panel en la tienda.
  // Devuelve verdadero si tocó la tienda (para confirmarlo una sola vez).
  function applyFieldToAppearance(kind: string, key: string): boolean {
    if (kind === 'switch' && key === 'sliderWave') {
      appearance.wave.value = switches.value[key] === true
      return true
    }
    if (kind === 'switch' && key === 'shadows') {
      appearance.shadows.value = switches.value[key] === true
      return true
    }
    if (kind === 'switch' && key === 'blur') {
      appearance.blur.value = switches.value[key] === true
      return true
    }
    if (kind === 'switch' && key === 'animations') {
      appearance.animations.value = switches.value[key] === true
      return true
    }
    if (kind === 'text' && key === 'blurTarget') {
      const value = texts.value[key]
      if (value === 'background' || value === 'modal' || value === 'both') {
        appearance.blurTarget.value = value
        return true
      }
      return false
    }
    if (kind === 'text' && (key === 'uiFontFamily' || key === 'displayFontFamily')) {
      const value = texts.value[key]
      if (typeof value === 'string' && value !== '') {
        if (key === 'uiFontFamily') {
          appearance.uiFont.value = value
        } else {
          appearance.displayFont.value = value
        }
        refreshActiveFonts()
        return true
      }
      return false
    }
    if (kind === 'number' && key === 'titleSize') {
      const value = numbers.value[key]
      if (typeof value === 'number') {
        appearance.titleSize.value = Math.min(56, Math.max(8, Math.round(value)))
        return true
      }
      return false
    }
    if (kind === 'number' && key === 'textSize') {
      const value = numbers.value[key]
      if (typeof value === 'number') {
        appearance.textSize.value = Math.min(32, Math.max(8, Math.round(value)))
        return true
      }
      return false
    }
    if (kind === 'number' && key === 'bgVeil') {
      const value = numbers.value[key]
      if (typeof value === 'number') {
        appearance.bgVeil.value = Math.min(80, Math.max(0, Math.round(value)))
        return true
      }
      return false
    }
    if (kind === 'number' && key === 'iconScale') {
      const value = numbers.value[key]
      if (typeof value === 'number') {
        appearance.iconScale.value = Math.min(130, Math.max(80, Math.round(value)))
        return true
      }
      return false
    }
    if (kind === 'number' && key === 'animSpeed') {
      const value = numbers.value[key]
      appearance.animSpeed.value = typeof value === 'number' ? value : 1
      return true
    }
    if (kind === 'number' && key === 'notificationDuration') {
      const value = numbers.value[key]
      if (typeof value === 'number') {
        appearance.notificationDuration.value = Math.min(10, Math.max(2, Math.round(value)))
        return true
      }
      return false
    }
    if (kind === 'text' && key === 'notificationPosition') {
      const value = texts.value[key]
      if (value === 'top-center' || value === 'bottom-center' || value === 'top-left') {
        appearance.notificationPosition.value = value
        return true
      }
      return false
    }
    if (kind === 'text' && key === 'rounded') {
      const value = texts.value[key]
      if (value === 'soft' || value === 'round' || value === 'square' || value === 'custom') {
        appearance.rounded.value = value
        return true
      }
      return false
    }
    if (kind === 'number' && key === 'borderWidth') {
      const value = numbers.value[key]
      if (typeof value === 'number') {
        appearance.borderWidth.value = Math.min(4, Math.max(0, Math.round(value)))
        return true
      }
      return false
    }
    if (kind === 'text' && key === 'borderStyle') {
      const value = texts.value[key]
      if (
        value === 'solid' ||
        value === 'dashed' ||
        value === 'dotted' ||
        value === 'double' ||
        value === 'none'
      ) {
        appearance.borderStyle.value = value
        return true
      }
      return false
    }
    if (kind === 'number' && key === 'borderRadius') {
      const value = numbers.value[key]
      if (typeof value === 'number') {
        appearance.borderRadius.value = Math.min(28, Math.max(0, Math.round(value)))
        return true
      }
      return false
    }
    if (
      kind === 'text' &&
      (key === 'accent' || key === 'sidebar' || key === 'modal' || key === 'dock')
    ) {
      const value = texts.value[key]
      if (value !== undefined && /^#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/.test(value)) {
        if (key === 'accent') {
          appearance.accent.value = value
        } else if (key === 'sidebar') {
          appearance.sidebar.value = value
        } else if (key === 'modal') {
          appearance.modal.value = value
        } else {
          appearance.dock.value = value
        }
        return true
      }
      return false
    }
    if (kind === 'text' && PLAIN_KEYS.includes(key)) {
      const value = texts.value[key]
      if (value !== undefined && /^#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/.test(value)) {
        appearance.plain.value[key] = value
        return true
      }
      return false
    }
    if (key.startsWith('titleShadow') || key.startsWith('textShadow')) {
      rebuildSlotShadows()
      return true
    }
    return false
  }

  // Notifica un cambio del panel: lo aplica a la apariencia (si le toca) y
  // lo guarda al toque en launcher_config.json. saveBackendSetting filtra
  // repetidos: llamarlo siempre es barato.
  function notifyFieldChanged(kind: 'switch' | 'number' | 'text', key: string): void {
    if (kind === 'number' && key === 'uiScale') {
      const value = numbers.value[key]
      if (typeof value === 'number') {
        applyUiScale(value)
      }
    }
    if (applyFieldToAppearance(kind, key)) {
      commitAppearance()
    }
    if (kind === 'switch') {
      // El interruptor de noticias apaga el widget y su fetch al toque.
      if (key === 'showNews') {
        setNewsVisible(switches.value[key] ?? false)
      }
      saveBackendSetting(kind, key, switches.value[key] ?? false)
    } else if (kind === 'number') {
      saveBackendSetting(kind, key, numbers.value[key] ?? 0)
    } else {
      saveBackendSetting(kind, key, texts.value[key] ?? '')
    }
  }

  // Guarda una lista en su propio setter (solo hay una lista con backend:
  // los fondos dinámicos de la rotación).
  function saveListKey(key: string): void {
    touchedKeys.value.add(key)
    const current = [...(lists.value[key] ?? [])]
    if (key === 'bgImages') {
      saveBgImages(current)
    }
  }

  // Setters explícitos para la plantilla (sustituyen al v-model + watchers).
  // Modelo vista-previa + confirmación: set* aplica en vivo sin guardar;
  // commit* guarda al toque (los interruptores confirman solos, sin arrastre).
  function setSwitch(key: string, value: boolean): void {
    switches.value[key] = value
    touchedKeys.value.add(key)
    notifyFieldChanged('switch', key)
  }

  // Vista previa de un número (arrastre del deslizador): zoom o apariencia
  // en vivo, sin tocar el backend (se guarda al soltar con commitNumber).
  function previewNumber(key: string): void {
    if (key === 'uiScale') {
      const value = numbers.value[key]
      if (typeof value === 'number') {
        applyUiScale(value)
      }
      return
    }
    if (key === 'bgVolume') {
      const value = numbers.value[key]
      if (typeof value === 'number') {
        previewBackgroundMusicVolume(Math.min(1, Math.max(0, value / 100)))
      }
      return
    }
    if (applyFieldToAppearance('number', key)) {
      applyAppearance()
    }
  }

  // Setter de números para la plantilla (cada tick del arrastre).
  function setNumber(key: string, value: number): void {
    numbers.value[key] = value
    touchedKeys.value.add(key)
    previewNumber(key)
  }

  // Confirma un número al soltar el deslizador (guarda al toque).
  function commitNumber(key: string): void {
    notifyFieldChanged('number', key)
  }

  // Setter de textos para la plantilla (cada tecla o tick de color).
  // Las claves de apariencia y colores solo previsualizan en vivo (se
  // confirman al salir o cerrar el popup); las claves del backend (rutas,
  // proxy, argumentos, agente…) se guardan al toque por cada cambio, sin
  // esperar al blur.
  function setText(key: string, value: string): void {
    texts.value[key] = value
    touchedKeys.value.add(key)
    if (applyFieldToAppearance('text', key)) {
      applyAppearance()
      return
    }
    saveBackendSetting('text', key, value)
  }

  // Confirma un texto o color (al salir, Enter o cerrar el popup).
  function commitText(key: string): void {
    notifyFieldChanged('text', key)
  }

  // Setter de desplegables: elegir ya es confirmar (guarda al toque).
  // El preset de conexión además ajusta hilos, reintentos y espera.
  function setSelect(key: string, value: string): void {
    texts.value[key] = value
    touchedKeys.value.add(key)
    notifyFieldChanged('text', key)
    if (key === 'downloadPreset') {
      applyDownloadPreset(value)
    }
  }

  // Aplica el preset de calidad de conexión (guarda al toque cada valor).
  function applyDownloadPreset(level: string): void {
    const preset =
      level === 'bad'
        ? { parallel: 2, maxRetries: 20, stallTimeout: 60, maxStallRetries: 10 }
        : level === 'best'
          ? { parallel: 8, maxRetries: 10, stallTimeout: 30, maxStallRetries: 5 }
          : { parallel: 4, maxRetries: 15, stallTimeout: 60, maxStallRetries: 10 }
    numbers.value['parallel'] = preset.parallel
    numbers.value['maxRetries'] = preset.maxRetries
    numbers.value['stallTimeout'] = preset.stallTimeout
    numbers.value['maxStallRetries'] = preset.maxStallRetries
    notifyFieldChanged('number', 'parallel')
    notifyFieldChanged('number', 'maxRetries')
    notifyFieldChanged('number', 'stallTimeout')
    notifyFieldChanged('number', 'maxStallRetries')
    invalidateBackendCache()
    notify({ type: 'success', title: 'Conexión ajustada', message: 'Hilos, reintentos y espera actualizados.' })
  }

  // Setter de una fila de lista para la plantilla.
  function setListItem(key: string, index: number, value: string): void {
    const current = [...(lists.value[key] ?? [])]
    current[index] = value
    lists.value[key] = current
    saveListKey(key)
  }

  // Escribe el defecto de un campo en su valor local.
  function applyDefault(field: SettingField): void {
    if (field.kind === 'switch') {
      switches.value[field.key] = field.default
    } else if (field.kind === 'slider') {
      numbers.value[field.key] = field.default
    } else if (field.kind === 'list') {
      lists.value[field.key] = [...field.default]
    } else if (field.kind === 'shortcut') {
      shortcuts.combos.value[field.key] = field.default
    } else if (field.kind === 'fonts' || field.kind === 'button' || field.kind === 'notice') {
      // Sin valor local: el componente gestiona su propio estado (o no hay nada que guardar).
    } else {
      texts.value[field.key] = field.default
    }
  }

  // Notifica un campo según su tipo (apariencia + backend al toque).
  // También lo marca como tocado: los restablecidos ganan a la foto tardía.
  function notifyField(field: SettingField): void {
    touchedKeys.value.add(field.key)
    if (field.kind === 'switch') {
      notifyFieldChanged('switch', field.key)
    } else if (field.kind === 'slider') {
      notifyFieldChanged('number', field.key)
    } else if (field.kind === 'select' || field.kind === 'text' || field.kind === 'color' || field.kind === 'file') {
      notifyFieldChanged('text', field.key)
    } else if (field.kind === 'shortcut') {
      // El combo ya está en la tienda: solo se confirma en el backend.
      commitAppearance()
    } else if (field.kind === 'list') {
      saveListKey(field.key)
    }
  }

  // Escribe el defecto y lo notifica (apariencia + backend).
  function applyDefaultAndNotify(field: SettingField): void {
    applyDefault(field)
    notifyField(field)
  }

  // Notifica todos los campos (el restablecido total sí persiste).
  function notifyAllFields(): void {
    for (const section of sections) {
      for (const group of section.groups) {
        for (const field of group.fields) {
          notifyField(field)
        }
      }
    }
  }

  // Inicializa todos los valores con sus defectos.
  function resetAll(): void {
    switches.value = {}
    numbers.value = {}
    texts.value = {}
    lists.value = {}
    for (const section of sections) {
      for (const group of section.groups) {
        for (const field of group.fields) {
          applyDefault(field)
        }
      }
    }
  }

  // Copia la tienda global al panel (al abrir y tras cada restablecido).
  function syncAppearanceToPanel(): void {
    switches.value['sliderWave'] = appearance.wave.value
    switches.value['shadows'] = appearance.shadows.value
    switches.value['blur'] = appearance.blur.value
    switches.value['animations'] = appearance.animations.value
    numbers.value['animSpeed'] = appearance.animSpeed.value
    numbers.value['titleSize'] = appearance.titleSize.value
    numbers.value['textSize'] = appearance.textSize.value
    numbers.value['bgVeil'] = appearance.bgVeil.value
    numbers.value['iconScale'] = appearance.iconScale.value
    texts.value['blurTarget'] = appearance.blurTarget.value
    texts.value['uiFontFamily'] = appearance.uiFont.value
    texts.value['displayFontFamily'] = appearance.displayFont.value
    // Sombras globales (nulo = apagadas).
    const titleShadow = appearance.titleShadow.value
    switches.value['titleShadowEnabled'] = titleShadow !== null
    texts.value['titleShadowColor'] = titleShadow?.color ?? '#000000'
    numbers.value['titleShadowBlur'] = titleShadow?.blur ?? 4
    numbers.value['titleShadowX'] = titleShadow?.offsetX ?? 0
    numbers.value['titleShadowY'] = titleShadow?.offsetY ?? 2
    const textShadow = appearance.textShadow.value
    switches.value['textShadowEnabled'] = textShadow !== null
    texts.value['textShadowColor'] = textShadow?.color ?? '#000000'
    numbers.value['textShadowBlur'] = textShadow?.blur ?? 4
    numbers.value['textShadowX'] = textShadow?.offsetX ?? 0
    numbers.value['textShadowY'] = textShadow?.offsetY ?? 2
    texts.value['rounded'] = appearance.rounded.value
    numbers.value['borderWidth'] = appearance.borderWidth.value
    texts.value['borderStyle'] = appearance.borderStyle.value
    numbers.value['borderRadius'] = appearance.borderRadius.value
    texts.value['notificationPosition'] = appearance.notificationPosition.value
    numbers.value['notificationDuration'] = appearance.notificationDuration.value
    texts.value['accent'] = appearance.accent.value
    texts.value['sidebar'] = appearance.sidebar.value
    texts.value['dock'] = appearance.dock.value
    texts.value['modal'] = appearance.modal.value
    // Colores planos: misma lista que Appearance (llave → variable CSS).
    for (const key of PLAIN_KEYS) {
      texts.value[key] = appearance.plain.value[key] ?? ''
    }
  }

  // Quita la pista de fondo si hay una (el restablecido deja fábrica: sin pista).
  function resetBgTrack(): void {
    if ((texts.value['bgTrack'] ?? '') !== '') {
      texts.value['bgTrack'] = ''
      void clearBgTrack()
    }
  }

  // Vuelve una sección a sus defectos (Apariencia también resetea su tienda).
  // Todo se notifica: el restablecido persiste al toque.
  function resetSection(id: SettingSectionId): void {
    const section = sections.find((entry) => entry.id === id)
    if (section === undefined) {
      return
    }
    if (id === 'appearance') {
      appearance.resetAllAppearance()
    }
    // La música de fondo vive en General: al restablecer también se quita.
    if (id === 'general' || id === 'appearance') {
      resetBgTrack()
    }
    for (const group of section.groups) {
      for (const field of group.fields) {
        applyDefaultAndNotify(field)
      }
    }
    syncAppearanceToPanel()
    invalidateBackendCache()
    notify({ type: 'success', title: 'Ajustes restablecidos', message: `${section.label} volvió a sus valores de fábrica.` })
  }

  // Ejecuta el botón de restablecido que se pulsó (más la confirmación visual).
  async function onFieldButton(key: string): Promise<void> {
    // Explorador de la carpeta de almacenamiento (SAF en Android, diálogo
    // nativo en escritorio). El texto se guarda al elegir.
    if (key === 'pickStorageDir') {
      void pickStorageDirectory().then((path) => {
        if (path === null) return
        setText('customDir', path)
        notify({ type: 'success', title: 'Carpeta elegida', message: path })
      })
      return
    }
    // Cambiar de ubicación mueve TODO el contenido: se pide confirmación y
    // se reutiliza la pantalla de bootstrap como pausa mientras trabaja.
    if (key === 'applyStorageLocation') {
      const draft = getStorageDraft()
      if (draft.mode === 'custom' && draft.customPath.trim() === '') {
        notify({
          type: 'danger',
          title: 'Falta la carpeta',
          message: 'Elige o escribe una carpeta personalizada antes de aplicar.',
        })
        return
      }
      const accepted = await confirmAction({
        title: 'Mover la carpeta del launcher',
        message: 'Se moverán todos los archivos a la carpeta elegida y se borrará la anterior. No cierres la app mientras se realiza.',
        confirmLabel: 'Mover y aplicar',
        danger: true,
      })
      if (!accepted) return
      pressButton(key)
      useDirectoryMigration().start(draft.mode, draft.customPath)
      return
    }
    // El Examinar… del JavaAgent no lleva confirmación visual: el aviso de
    // éxito (o la cancelación silenciosa) ya es su respuesta.
    if (key === 'customAgentPick') {
      void pickCustomAgentFile()
      return
    }
    // El gestor de Javas abre su propio sub-modal (sin confirmación visual).
    if (key === 'manageJava') {
      openJavaManager()
      return
    }
    // Abre la carpeta de registros del launcher en el explorador del sistema.
    if (key === 'openLogsFolder') {
      pressButton(key)
      void openLogFolder('launcher', '', '').then((error) => {
        if (error !== null) {
          notify({ type: 'danger', title: 'No se pudo abrir la carpeta', message: error })
        }
      })
      return
    }
    // Borra los registros guardados (los que están en uso se conservan).
    if (key === 'clearLogs') {
      const accepted = await confirmAction({
        title: 'Borrar registros guardados',
        message: '¿Borrar todos los registros guardados? Esta acción no se puede deshacer.',
        confirmLabel: 'Borrar',
        danger: true,
      })
      if (!accepted) {
        return
      }
      pressButton(key)
      void deleteAllLogs()
        .then((result) => {
          const kept = result.kept > 0 ? ` Se conservaron ${result.kept} en uso.` : ''
          notify({
            type: 'success',
            title: 'Registros eliminados',
            message: `${result.deleted} registro(s) borrados.${kept}`,
          })
        })
        .catch(() => {
          notify({
            type: 'danger',
            title: 'No se pudieron borrar los registros',
            message: 'Inténtalo de nuevo.',
          })
        })
      return
    }
    pressButton(key)
    if (key === 'reset:colors') {
      appearance.resetColors()
      syncAppearanceToPanel()
      invalidateBackendCache()
      notify({ type: 'success', title: 'Colores restablecidos', message: 'La paleta volvió a sus valores de fábrica.' })
    } else if (key === 'reset:all') {
      appearance.resetAllAppearance()
      resetBgTrack()
      resetAll()
      notifyAllFields()
      syncAppearanceToPanel()
      invalidateBackendCache()
      notify({ type: 'success', title: 'Configuración restablecida', message: 'Todo volvió a sus valores de fábrica.' })
    } else if (key.startsWith('reset:')) {
      resetSection(key.slice('reset:'.length) as SettingSectionId)
    } else if (key === 'refreshCache') {
      refreshBackendCache().then(() => {
        notify({ type: 'success', title: 'Caché actualizada', message: 'Metadatos refrescados.' })
      }).catch(() => {
        notify({ type: 'danger', title: 'No se pudo actualizar la caché', message: 'Revisa la conexión e inténtalo de nuevo.' })
      })
    } else if (key === 'clearCache') {
      clearBackendCache().then(() => {
        notify({ type: 'success', title: 'Caché eliminada', message: 'Espacio liberado.' })
      }).catch(() => {
        notify({ type: 'danger', title: 'No se pudo eliminar la caché', message: 'Revisa la conexión e inténtalo de nuevo.' })
      })
    } else if (key === 'testNotifyPreview') {
      fireNotifPreview(String(texts.value['notifPreviewType'] ?? 'success'))
    }
  }

  // Dispara la vista previa de avisos según el estado elegido (el modo
  // "all" los apila con un escalonado corto para ver la pila completa).
  function fireNotifPreview(kind: string): void {
    if (kind === 'info') {
      notify({ type: 'info', title: 'Dato informativo', message: 'Hay información nueva. Así se ve el estado informativo.' })
    } else if (kind === 'warning') {
      notify({ type: 'warning', title: 'Revisa esto', message: 'Algo necesita tu atención. Así se ve la advertencia.' })
    } else if (kind === 'danger') {
      notify({ type: 'danger', title: 'Algo falló', message: 'Ocurrió un error. Así se ve el estado de error.' })
    } else if (kind === 'all') {
      const previews = [
        { type: 'success', title: 'Operación completada', message: 'Todo salió bien. Así se ve el estado de éxito.' },
        { type: 'info', title: 'Dato informativo', message: 'Hay información nueva. Así se ve el estado informativo.' },
        { type: 'warning', title: 'Revisa esto', message: 'Algo necesita tu atención. Así se ve la advertencia.' },
        { type: 'danger', title: 'Algo falló', message: 'Ocurrió un error. Así se ve el estado de error.' },
      ] as const
      previews.forEach((preview, index) => {
        window.setTimeout(() => {
          notify(preview)
        }, index * 200)
      })
    } else {
      notify({ type: 'success', title: 'Operación completada', message: 'Todo salió bien. Así se ve el estado de éxito.' })
    }
  }

  resetAll()

  // El interruptor de noticias refleja el estado global de la sesión.
  switches.value['showNews'] = isNewsVisible()

  // Aplica una foto del backend a los valores locales (sin watchers no hay
  // nada que se dispare solo: solo marca lo llegado como sincronizado).
  // Las claves tocadas por el usuario en esta apertura no se pisan: la foto
  // llega tarde y lo recién escrito o pulsado ya está guardado al toque.
  function applyBackendSnapshot(snapshot: {
    switches: Record<string, boolean>
    numbers: Record<string, number>
    texts: Record<string, string>
    lists: Record<string, string[]>
    totalRamGB: number
  }): void {
    for (const [key, value] of Object.entries(snapshot.switches)) {
      if (key in switches.value && !touchedKeys.value.has(key)) {
        switches.value[key] = value
        markBackendSynced('switch', key, value)
        if (key === 'showNews') {
          setNewsVisible(value)
        }
      }
    }
    for (const [key, value] of Object.entries(snapshot.numbers)) {
      if (key in numbers.value && !touchedKeys.value.has(key)) {
        numbers.value[key] = value
        markBackendSynced('number', key, value)
      }
    }
    for (const [key, value] of Object.entries(snapshot.texts)) {
      if (key in texts.value && !touchedKeys.value.has(key)) {
        texts.value[key] = value
        markBackendSynced('text', key, value)
      }
    }
    // La escala se aplica en cuanto llega (zoom global).
    if (typeof numbers.value['uiScale'] === 'number') {
      applyUiScale(numbers.value['uiScale'])
    }
    for (const [key, value] of Object.entries(snapshot.lists)) {
      if (key in lists.value && !touchedKeys.value.has(key)) {
        lists.value[key] = [...value]
      }
    }
    // Tope de RAM según el equipo (la mitad al primer arranque ya la pone
    // el backend; aquí solo se limita el deslizador).
    const total = Math.max(1, Math.round(snapshot.totalRamGB))
    setSliderMax('ram', Math.min(32, total))
    if (numbers.value['ram'] !== undefined && (numbers.value['ram'] as number) > total) {
      numbers.value['ram'] = total
    }
  }

  // Cambia el máximo de un deslizador del panel.
  function setSliderMax(key: string, max: number): void {
    for (const section of sections) {
      for (const group of section.groups) {
        for (const field of group.fields) {
          if (field.kind === 'slider' && field.key === key) {
            field.max = max
          }
        }
      }
    }
  }

  // Carga inicial desde launcher_config.json (una vez por apertura).
  // Primero la apariencia guardada y luego la foto del backend; tras ambas
  // se refleja la tienda de apariencia: el panel muestra lo guardado, no
  // los defectos. También guarda los Javas detectados para el selector.
  const javaInstalls = ref<string[]>([])
  const gpuDevices = ref<GPUInfo[]>([])
  void Promise.all([loadAppearanceFromBackend(), loadBackendSettings()])
    .then(([, snapshot]) => {
      javaInstalls.value = [...snapshot.javaOptions]
      gpuDevices.value = [...snapshot.gpuDevices]
      applyBackendSnapshot(snapshot)
      syncAppearanceToPanel()
    })
    .catch(() => {
      // Sin backend: valen los defectos del panel.
      syncAppearanceToPanel()
    })

  // Opciones base de las familias (más las importadas de cada tipo).
  const BASE_TEXT_FONTS: UiSelectOption[] = [
    { value: 'inter', label: 'Inter' },
    { value: 'system', label: 'Sistema' },
  ]
  const BASE_DISPLAY_FONTS: UiSelectOption[] = [
    { value: 'lexend', label: 'Lexend' },
    { value: 'inter', label: 'Inter' },
    { value: 'system', label: 'Sistema' },
  ]

  // Opciones de un campo: las de fuente crecen con la biblioteca importada
  // (reactivo a customFonts, sin watcher: se calcula al pintar); las del
  // Java del sistema salen de la detección del backend al abrir el panel.
  function fieldOptions(field: SettingField): UiSelectOption[] {
    if (field.kind !== 'select') {
      return []
    }
    if (field.key === 'javaSystemPath') {
      return javaInstallOptions(javaInstalls.value, texts.value['javaSystemPath'] ?? '')
    }
    if (field.key === 'javaManagedPath') {
      return managedJavaOptions(managedJavaInstalls.value, texts.value['javaManagedPath'] ?? '')
    }
    if (field.key === 'gpuDevice') {
      return gpuDeviceOptions(gpuDevices.value, texts.value['gpuDevice'] ?? 'auto')
    }
    if (field.key !== 'uiFontFamily' && field.key !== 'displayFontFamily') {
      return field.options
    }
    const base = field.key === 'uiFontFamily' ? BASE_TEXT_FONTS : BASE_DISPLAY_FONTS
    const options: UiSelectOption[] = [...base]
    for (const slot of customFonts.value) {
      const option: UiSelectOption = { value: slot.name, label: slot.name }
      const wanted = field.key === 'displayFontFamily' ? 'primary' : 'secundary'
      if (slot.type === wanted && !options.some((entry) => entry.value === option.value)) {
        options.push(option)
      }
    }
    return options
  }

  // Biblioteca de fuentes al abrir (sin backend: solo las empaquetadas).
  void loadCustomFonts().catch(() => {
    // Sin backend: solo valen las empaquetadas.
  })

  // Sección activa para la plantilla.
  const currentSection = computed<SettingSection>(() => {
    const found = sections.find((section) => section.id === activeSection.value)
    return found ?? sections[0]!
  })

  // Valor actual de una clave (para condiciones de visibilidad).
  function valueOf(key: string): string | number | boolean {
    if (key in switches.value) {
      return switches.value[key]!
    }
    if (key in numbers.value) {
      return numbers.value[key]!
    }
    return texts.value[key] ?? ''
  }

  // Comprueba si un campo se muestra según su condición.
  function isFieldVisible(field: SettingField): boolean {
    if (field.visibleWhen === undefined) {
      return true
    }
    const current = valueOf(field.visibleWhen.key)
    const matches = current === field.visibleWhen.equals
    return field.visibleWhen.negate === true ? !matches : matches
  }

  // Cambia de sección y limpia el buscador.
  function selectSection(id: SettingSectionId): void {
    activeSection.value = id
    query.value = ''
  }

  // Pliega o despliega un grupo.
  function toggleGroup(id: string): void {
    collapsed.value[id] = !collapsed.value[id]
  }

  // Comprueba si un grupo está plegado (el buscador los despliega).
  function isCollapsed(id: string): boolean {
    return collapsed.value[id] ?? false
  }

  // Guarda la referencia del input file oculto.
  function setFileRef(key: string, element: unknown): void {
    fileInputs[key] = element instanceof HTMLInputElement ? element : null
  }

  // Busca la definición de un campo por su clave.
  function findField(key: string): SettingField | null {
    for (const section of sections) {
      for (const group of section.groups) {
        for (const field of group.fields) {
          if (field.key === key) {
            return field
          }
        }
      }
    }
    return null
  }

  // Abre el explorador para elegir archivo (nativo según el campo).
  async function pickFile(key: string): Promise<void> {
    const field = findField(key)
    if (field?.kind === 'file' && field.native === 'music' && key === 'bgTrack') {
      const picked = await pickBgTrack()
      if (picked.error !== null) {
        notify({ type: 'danger', title: 'No se pudo añadir la música', message: picked.error })
      } else if (picked.name !== null) {
        setText(key, picked.name)
        commitText(key)
      }
      return
    }
    if (field?.kind === 'file' && field.native === 'background') {
      const picked = await pickNativeBackground(key === 'bgVideo' ? 'video' : 'image')
      if (picked.error !== null) {
        notify({ type: 'danger', title: 'No se pudo usar el fondo', message: picked.error })
      } else if (picked.path !== null) {
        setText(key, picked.path)
        commitText(key)
      }
      return
    }
    fileInputs[key]?.click()
  }

  // Añade un fondo a la lista con el diálogo nativo de imágenes.
  // El fallo real avisa (peso, formato…); cancelar queda en silencio.
  async function pickNativeFiles(key: string): Promise<void> {
    const picked = await pickNativeBackground('image')
    if (picked.error !== null) {
      notify({ type: 'danger', title: 'No se pudo usar el fondo', message: picked.error })
      return
    }
    if (picked.path === null) {
      return
    }
    const current = lists.value[key] ?? []
    if (!current.includes(picked.path)) {
      lists.value[key] = [...current, picked.path]
      saveListKey(key)
    }
  }

  // Abre el explorador para añadir a una lista (archivos o carpetas).
  function pickListFiles(key: string, directory: boolean): void {
    const input = fileInputs[`list:${key}`] ?? null
    if (input === null) {
      return
    }
    input.multiple = true
    setDirectoryInput(input, directory)
    input.click()
  }

  // Activa el modo carpeta del input (propiedad no estándar).
  function setDirectoryInput(input: HTMLInputElement, directory: boolean): void {
    const withDirectory = input as HTMLInputElement & { webkitdirectory: boolean }
    withDirectory.webkitdirectory = directory
  }

  // Añade los elegidos a la lista (carpetas por su ruta relativa).
  function onListFilesPicked(key: string, event: Event): void {
    const target = event.target as HTMLInputElement | null
    const files = target?.files
    if (files === null || files === undefined) {
      return
    }
    const current = lists.value[key] ?? []
    for (const file of Array.from(files)) {
      const withPath = file as File & { webkitRelativePath: string }
      const shown = withPath.webkitRelativePath !== '' ? withPath.webkitRelativePath.split('/')[0]! : file.name
      if (!current.includes(shown)) {
        current.push(shown)
      }
    }
    lists.value[key] = [...current]
    saveListKey(key)
  }

  // Guarda el nombre del archivo elegido.
  function onFilePicked(key: string, event: Event): void {
    const target = event.target as HTMLInputElement | null
    const name = target?.files?.item(0)?.name ?? ''
    if (name !== '') {
      setText(key, name)
      commitText(key)
    }
  }

  // Quita el archivo elegido (la pista de fondo también se elimina).
  async function clearFile(key: string): Promise<void> {
    setText(key, '')
    commitText(key)
    if (key === 'bgTrack') {
      await clearBgTrack()
    }
  }

  // Nombre elegido para un campo de archivo (los fondos muestran su base).
  function fileChosen(key: string): string {
    const value = texts.value[key] ?? ''
    if ((key === 'bgImage' || key === 'bgVideo') && value !== '') {
      return baseFileName(value)
    }
    return value
  }

  // Pulsa un botón de acción (confirmación visual local).
  function pressButton(key: string): void {
    pressedKeys.value[key] = true
    window.setTimeout(() => {
      pressedKeys.value[key] = false
    }, 1500)
  }

  // Comprueba si un botón muestra su confirmación.
  function isPressed(key: string): boolean {
    return pressedKeys.value[key] ?? false
  }

  // Añade una fila a una lista editable.
  function addListItem(key: string): void {
    const list = lists.value[key] ?? []
    list.push('')
    lists.value[key] = list
    saveListKey(key)
  }

  // Quita una fila de una lista editable.
  function removeListItem(key: string, index: number): void {
    const list = lists.value[key] ?? []
    list.splice(index, 1)
    lists.value[key] = list
    saveListKey(key)
  }

  // Elige el .jar del JavaAgent con el explorador del sistema y lo guarda
  // al toque (el Examinar… del grupo Avanzado). Cancelar no toca nada.
  async function pickCustomAgentFile(): Promise<void> {
    const picked = await pickCustomAgentJar()
    if (picked === null) {
      return
    }
    setText('customAgentPath', picked)
    commitText('customAgentPath')
    notify({ type: 'success', title: 'JavaAgent elegido', message: picked })
  }

  // Grupos visibles: al buscar, resultados de todas las secciones; si no, la activa.
  const visibleGroups = computed<VisibleGroup[]>(() => {
    const term = query.value.trim().toLowerCase()
    if (term === '') {
      const groups = currentSection.value.groups.map((group) => ({
        section: currentSection.value,
        group: { ...group, fields: group.fields.filter(isFieldVisible) },
      }))
      return groups.filter((entry) => entry.group.fields.length > 0 || entry.group.id === 'menu')
    }
    const matches: VisibleGroup[] = []
    for (const section of sections) {
      for (const group of section.groups) {
        const groupHit =
          group.label.toLowerCase().includes(term) || group.description.toLowerCase().includes(term)
        const fields = group.fields.filter(
          (field) =>
            groupHit ||
            field.label.toLowerCase().includes(term) ||
            (field.hint ?? '').toLowerCase().includes(term),
        )
        if (fields.length > 0 || (groupHit && group.id === 'menu')) {
          matches.push({ section, group: { ...group, fields } })
        }
      }
    }
    return matches
  })

  // Escape sale del modal (pila global: lo de arriba cierra primero).
  useEscape(emitClose)

  // Si el widget de descargas pidió el gestor de Java, al entrar en Ajustes
  // se abre ya en Juego y con el sub-panel delante.
  if (consumeJavaManagerRequest()) {
    activeSection.value = 'game'
    openJavaManager()
  }

  return {
    sections,
    activeSection,
    currentSection,
    query,
    searchExpanded,
    expandSearch,
    onSearchBlur,
    setSearchInput,
    visibleGroups,
    switches,
    numbers,
    texts,
    lists,
    pressedKeys,
    combos: shortcuts.combos,
    capturing: shortcuts.capturing,
    captureError: shortcuts.captureError,
    comboParts,
    startCapture: shortcuts.startCapture,
    cancelCapture: shortcuts.cancelCapture,
    resetShortcut: shortcuts.resetShortcut,
    setSwitch,
    setNumber,
    commitNumber,
    setText,
    commitText,
    setSelect,
    setListItem,
    fieldOptions,
    selectSection,
    toggleGroup,
    isCollapsed,
    setFileRef,
    pickFile,
    onFilePicked,
    clearFile,
    fileChosen,
    pressButton,
    onFieldButton,
    isPressed,
    addListItem,
    removeListItem,
    pickListFiles,
    pickNativeFiles,
    onListFilesPicked,
    fontManagerOpen,
    openFontManager,
    closeFontManager,
    fontCount,
    applyFontFamily,
    javaManagerOpen,
    openJavaManager,
    closeJavaManager,
    javaCount,
    applyManagedJava,
    onJavaInstalled,
    onJavaRemoved,
  }
}
