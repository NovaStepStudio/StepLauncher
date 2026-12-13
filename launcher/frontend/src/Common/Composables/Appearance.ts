// Preferencias globales de apariencia (con backend, sin bloqueos).
// Estado compartido a nivel de módulo (como la pila de Escape): todos los
// que llamen al composable ven lo mismo. La config vive en
// launcher_config.json vía el puente NativeWails: se carga una vez al
// arrancar (bootstrap) y cada confirmación persiste al toque sin retardos.
import { ref } from 'vue'
import {
  getAppearance,
  getUiScale,
  setUiScale,
  updateAppearance,
  type SavedAppearanceConfig as SavedAppearance,
} from '@/Common/NativeWails/Index'
import { applySavedShortcuts, getShortcutsSnapshot } from './Shortcuts'
import { readFontFile } from '@/Common/NativeWails/Appearance'
import { isAndroid } from './Platform'

// En el telefono la interfaz parte mas pequeña y no puede crecer tanto: una
// pantalla de movil no tiene el espacio de un escritorio.
const UI_SCALE_MIN = 50
const UI_SCALE_MAX = isAndroid ? 125 : 200
const UI_SCALE_DEFAULT = isAndroid ? 60 : 100

// Sombra propia de una tipografía (nulo = sin sombra).
export interface FontShadow {
  color: string
  blur: number
  offsetX: number
  offsetY: number
}

// Tipografía importada (solo memoria: sin lectura de archivos).
export interface FontSlot {
  type: string
  name: string
  path: string
  sizePx?: number
  shadow?: FontShadow | null
}

// Estilo de esquinas de la interfaz (custom abre los ajustes finos de bordes).
export type RoundedStyle = 'soft' | 'round' | 'square' | 'custom'

// Tipo de borde personalizado (solo vale con esquinas en custom).
export type BorderStyle = 'solid' | 'dashed' | 'dotted' | 'double' | 'none'

// Zona donde se ve el desenfoque: fondo del launcher, detrás del modal o ambos.
export type BlurTarget = 'background' | 'modal' | 'both'

// Rejilla de posiciones de la interfaz (3x3 sin el centro). La comparten
// todos los elementos reubicables para que dos nunca ocupen el mismo sitio:
// el sidebar usa los centros laterales, la hotbar los centros arriba/abajo,
// los widgets las esquinas y los avisos las seis posiciones restantes.
export type UiPosition =
  | 'top-left'
  | 'top-center'
  | 'top-right'
  | 'center-left'
  | 'center-right'
  | 'bottom-left'
  | 'bottom-center'
  | 'bottom-right'

// Los avisos nunca se ponen en los centros laterales (son del sidebar).
export type NotificationPosition = Exclude<UiPosition, 'center-left' | 'center-right'>

// Posiciones permitidas por elemento (mismo orden que el editor visual).
export const SIDEBAR_POSITIONS: readonly UiPosition[] = ['center-left', 'center-right']
export const DOCK_POSITIONS: readonly UiPosition[] = ['top-center', 'bottom-center']
export const WIDGET_POSITIONS: readonly UiPosition[] = [
  'top-left',
  'top-right',
  'bottom-left',
  'bottom-right',
]
export const NOTIFICATION_POSITIONS: readonly NotificationPosition[] = [
  'top-left',
  'top-center',
  'top-right',
  'bottom-left',
  'bottom-center',
  'bottom-right',
]

// Comprueba que un valor guardado es una posición válida de la rejilla.
export function isUiPosition(value: unknown): value is UiPosition {
  return (
    value === 'top-left' ||
    value === 'top-center' ||
    value === 'top-right' ||
    value === 'center-left' ||
    value === 'center-right' ||
    value === 'bottom-left' ||
    value === 'bottom-center' ||
    value === 'bottom-right'
  )
}

// --- Pantalla de carga (intros) ---
// Los tipos viven aquí para que el estado y la foto del backend compartan
// una sola fuente; el editor de Ajustes solo maneja estos refs.
export type IntroId = 'ruleta' | 'bastidor' | 'marea' | 'umbral' | 'sintonia' | 'cenit'
export type LoaderStyle = 'bar' | 'dots' | 'orbit' | 'pulse'
export type IntroFont = 'launcher' | 'launcherSecondary' | 'sans' | 'display' | 'serif' | 'mono'
export type IntroWeight = 'regular' | 'bold' | 'black'
export type IntroSpacing = 'tight' | 'normal' | 'wide'
export type IntroScale = 'small' | 'medium' | 'large'

export const INTRO_IDS: readonly IntroId[] = [
  'ruleta',
  'bastidor',
  'marea',
  'umbral',
  'sintonia',
  'cenit',
]
export const LOADER_STYLES: readonly LoaderStyle[] = ['bar', 'dots', 'orbit', 'pulse']
export const INTRO_FONTS: readonly IntroFont[] = [
  'launcher',
  'launcherSecondary',
  'sans',
  'display',
  'serif',
  'mono',
]
export const INTRO_WEIGHTS: readonly IntroWeight[] = ['regular', 'bold', 'black']
export const INTRO_SPACINGS: readonly IntroSpacing[] = ['tight', 'normal', 'wide']
export const INTRO_SCALES: readonly IntroScale[] = ['small', 'medium', 'large']

// Acento por defecto (neutro actual).
const DEFAULT_ACCENT = '#e8eaf0'

// Superficies por defecto (iguales al panel genérico actual).
const DEFAULT_SIDEBAR = '#131315'
const DEFAULT_MODAL = '#131315'
const DEFAULT_DOCK = '#131315'

// Texto por defecto (se restaura al volver a una superficie oscura).
const DEFAULT_TEXT = '#e8eaf0'
const DEFAULT_TEXT_MUTED = '#9aa1ad'

// Texto para superficies claras (contraste automático).
const LIGHT_TEXT = '#15171c'
const LIGHT_TEXT_MUTED = '#5b626e'

// Colores planos (uno por variable, sin derivados): llave → variable CSS.
const PLAIN_VARS: Record<string, string> = {
  background: '--color-background',
  surface: '--color-surface',
  surface2: '--color-surface-2',
  surface3: '--color-surface-3',
  border: '--color-border',
  borderStrong: '--color-border-strong',
  faint: '--color-text-faint',
  danger: '--color-danger',
}

// Defectos de los colores planos (los tokens actuales).
const PLAIN_DEFAULTS: Record<string, string> = {
  background: '#0a0a0b',
  surface: '#131315',
  surface2: '#1c1c20',
  surface3: '#28282e',
  border: '#2e343d',
  borderStrong: '#3a414c',
  faint: '#6b7280',
  danger: '#e05656',
}

// Ola animada en los deslizadores.
const wave = ref<boolean>(true)
// Sombras de paneles y desplegables.
const shadows = ref<boolean>(true)
// Desenfoque del fondo del menú.
const blur = ref<boolean>(false)
// Zona donde se ve el desenfoque (fondo, detrás del modal o ambos).
const blurTarget = ref<BlurTarget>('modal')
// Animaciones de toda la interfaz.
const animations = ref<boolean>(true)
// Esquinas de la interfaz.
const rounded = ref<RoundedStyle>('soft')
// Bordes personalizados (solo valen con esquinas en custom): grosor 0..4 px,
// tipo de línea y redondeado base 0..28 px (el color va en Color de bordes).
const borderWidth = ref<number>(1)
const borderStyle = ref<BorderStyle>('solid')
const borderRadius = ref<number>(10)
// Avisos del sistema de notificaciones: posición y segundos visibles (2..10).
const notificationPosition = ref<NotificationPosition>('top-center')
const notificationDuration = ref<number>(5)
// Elementos reubicables de la interfaz (posiciones exclusivas entre todos).
const sidebarPosition = ref<UiPosition>('center-left')
const dockPosition = ref<UiPosition>('bottom-center')
const userWidgetPosition = ref<UiPosition>('bottom-left')
const downloadWidgetPosition = ref<UiPosition>('bottom-right')

// Pantalla de carga: intro, colores, tipografía y estilo de avance.
const introId = ref<IntroId>('ruleta')
const introAccent = ref<string>('#e8eaf0')
const introBackground = ref<string>('#0a0a0b')
const introSurface = ref<string>('#1c1c20')
const introFont = ref<IntroFont>('launcher')
const introWeight = ref<IntroWeight>('bold')
const introSpacing = ref<IntroSpacing>('normal')
const introScale = ref<IntroScale>('medium')
const loaderStyle = ref<LoaderStyle>('bar')
// Pantalla de carga: animación y fondo personalizados (rutas relativas a
// cache/backgrounds; vacío = intro elegida / color sólido).
const introVideoPath = ref<string>('')
const introBgImagePath = ref<string>('')
// Opacidad compartida del fondo y la animación del bootstrap (0..100 %).
const introMediaOpacity = ref<number>(100)
// Ocultar la intro central (logo de STEPLAUNCHER); el fondo sigue visible.
const introCentralHidden = ref<boolean>(false)

// Pilas de fuentes: "launcher" sigue la destacada y "launcherSecondary" la
// de interfaz, así que cambiar tipografías en Apariencia se ve al toque.
const INTRO_FONT_STACKS: Record<IntroFont, string> = {
  launcher: 'var(--font-display)',
  launcherSecondary: 'var(--font-sans)',
  sans: "system-ui, -apple-system, 'Segoe UI', sans-serif",
  display: "'Lexend', 'Inter', system-ui, sans-serif",
  serif: "Georgia, 'Times New Roman', serif",
  mono: "'JetBrains Mono', ui-monospace, monospace",
}
const INTRO_WEIGHT_VALUES: Record<IntroWeight, string> = {
  regular: '500',
  bold: '700',
  black: '900',
}
const INTRO_SPACING_VALUES: Record<IntroSpacing, string> = {
  tight: '-0.06em',
  normal: '0',
  wide: '0.16em',
}
const INTRO_SCALE_VALUES: Record<IntroScale, string> = {
  small: '0.8',
  medium: '1',
  large: '1.2',
}

// Orden del menú (botones visibles por zona; los mismos ids que MainMenu/Layout).
// De fábrica Mods no sale en ninguna barra (aún no hace nada) y la cuenta vive
// en su tarjeta, no como botón (ver MainMenu/Layout y el interruptor accountCard).
const menuSidebar = ref<string[]>(['instances', 'screenshots', 'settings'])
const menuDock = ref<string[]>(['play', 'version', 'downloads', 'news'])
// Botones ocultos por el usuario (no se ven en ninguna zona; sin esta lista
// no se distingue "oculto a propósito" de "botón nuevo", y el orden visible
// repondría los ocultos solo). De fábrica, Mods.
const menuHidden = ref<string[]>(['mods'])
// Tarjeta de cuenta suelta (avatar + nombre abajo a la izquierda). Activada,
// la cuenta NO aparece como botón del menú; apagada, ocurre lo contrario y es
// un botón más que el usuario coloca donde quiera (nunca están las dos).
const accountCard = ref<boolean>(true)
// Velocidad de animación (1 = normal, 0 = instantáneo, 2 = doble de lento).
const animSpeed = ref<number>(1)
// Color de acento de la interfaz (hexadecimal libre del selector de color).
const accent = ref<string>(DEFAULT_ACCENT)
// Fondos por zona (sidebar, modales y dock van separados).
const sidebar = ref<string>(DEFAULT_SIDEBAR)
const modal = ref<string>(DEFAULT_MODAL)
const dock = ref<string>(DEFAULT_DOCK)
// Colores planos (uno por variable, sin derivados: fondo, bordes, estados…).
const plain = ref<Record<string, string>>({ ...PLAIN_DEFAULTS })
// Fuente de la interfaz (texto normal) y destacada (títulos).
const uiFont = ref<string>('inter')
const displayFont = ref<string>('lexend')
// Tamaños generales en px (el propio de cada fuente manda si existe).
const titleSize = ref<number>(17)
const textSize = ref<number>(13)
// Velo del fondo 0..80 e iconos 80..130 (la transparencia va en cada
// color: el selector permite alfa, así que no hay opacidad global).
const bgVeil = ref<number>(0)
const iconScale = ref<number>(100)
// Escala de la interfaz 50..200 (zoom global; la maneja el backend).
const uiScalePercent = ref<number>(UI_SCALE_DEFAULT)
// Biblioteca de tipografías importadas (solo memoria, sin backend).
const customFonts = ref<FontSlot[]>([])
// Sombras globales de títulos y textos (valen sin importar nada).
const titleShadow = ref<FontShadow | null>(null)
const textShadow = ref<FontShadow | null>(null)

// Convierte un hexadecimal a sus canales (siempre vale, ya validado).
function accentChannels(hex: string): { r: number; g: number; b: number; a: number } {
  const clean = hex.replace(/^#/, '')
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
    a: clean.length === 8 ? parseInt(clean.slice(6, 8), 16) / 255 : 1,
  }
}

// Arma el css del canal (opaco o con su transparencia, como lo eligió).
function channelCss(r: number, g: number, b: number, a: number): string {
  if (a >= 0.999) {
    return `rgb(${r}, ${g}, ${b})`
  }
  return `rgba(${r}, ${g}, ${b}, ${a.toFixed(3)})`
}

// Luminancia relativa (para elegir el contraste del texto).
function accentLuminance(r: number, g: number, b: number): number {
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255
}

// Aplica el acento: primario + contraste legible + velo translúcido.
// Respeta la transparencia elegida (botones y controles translúcidos).
function applyAccent(hex: string): void {
  if (typeof document === 'undefined') {
    return
  }
  const { r, g, b, a } = accentChannels(hex)
  const style = document.documentElement.style
  style.setProperty('--color-primary', channelCss(r, g, b, a))
  style.setProperty('--color-primary-contrast', accentLuminance(r, g, b) > 0.55 ? '#0b0d11' : '#f2f4f8')
  style.setProperty('--color-primary-soft', `rgba(${r}, ${g}, ${b}, 0.14)`)
}

// Aplica los colores planos (cada llave a su variable, con su transparencia).
function applyPlain(): void {
  if (typeof document === 'undefined') {
    return
  }
  const style = document.documentElement.style
  for (const key of Object.keys(PLAIN_VARS)) {
    const channels = accentChannels(plain.value[key] ?? PLAIN_DEFAULTS[key])
    style.setProperty(
      PLAIN_VARS[key],
      channelCss(channels.r, channels.g, channels.b, channels.a),
    )
  }
}

// Aplica los fondos por zona (cada uno con su transparencia).
// El texto global sigue al modal (la zona con más texto); el resto se ve en vivo.
function applyAreas(): void {
  if (typeof document === 'undefined') {
    return
  }
  const style = document.documentElement.style
  const sidebarChannels = accentChannels(sidebar.value)
  const modalChannels = accentChannels(modal.value)
  const dockChannels = accentChannels(dock.value)
  style.setProperty(
    '--sl-sidebar-bg',
    channelCss(sidebarChannels.r, sidebarChannels.g, sidebarChannels.b, sidebarChannels.a),
  )
  style.setProperty(
    '--sl-modal-bg',
    channelCss(modalChannels.r, modalChannels.g, modalChannels.b, modalChannels.a),
  )
  style.setProperty(
    '--sl-dock-bg',
    channelCss(dockChannels.r, dockChannels.g, dockChannels.b, dockChannels.a),
  )
  const light = accentLuminance(modalChannels.r, modalChannels.g, modalChannels.b) > 0.55
  style.setProperty('--color-text', light ? LIGHT_TEXT : DEFAULT_TEXT)
  style.setProperty('--color-text-muted', light ? LIGHT_TEXT_MUTED : DEFAULT_TEXT_MUTED)
}

// Pila de familias para un nombre lógico o importado.
function familyStack(name: string): string {
  const lower = name.trim().toLowerCase()
  if (lower === 'inter' || lower === '') {
    return "'Inter', system-ui, 'Segoe UI', Roboto, sans-serif"
  }
  if (lower === 'lexend') {
    return "'Lexend', 'Inter', system-ui, sans-serif"
  }
  if (lower === 'system') {
    return "system-ui, 'Segoe UI', Roboto, sans-serif"
  }
  return `'${safeFamily(name)}', system-ui, sans-serif`
}

// Busca una fuente importada por nombre y tipo (primary = Destacada).
function findCustomFont(name: string, kind: string): FontSlot | null {
  const lower = name.trim().toLowerCase()
  if (lower === '' || lower === 'inter' || lower === 'lexend' || lower === 'system') {
    return null
  }
  for (const slot of customFonts.value) {
    if (slot.name.trim().toLowerCase() === lower && slot.type === kind) {
      return slot
    }
  }
  return null
}

// Sombra CSS desde su modelo (nulo = sin sombra).
function shadowCss(shadow: FontShadow | null | undefined): string {
  if (shadow === null || shadow === undefined) {
    return 'none'
  }
  return `${shadow.offsetX ?? 0}px ${shadow.offsetY ?? 0}px ${shadow.blur ?? 0}px ${shadow.color ?? '#000000'}`
}

// Aplica paneles, velo, iconos, tipografías activas y tamaños.
function applyVisualPrefs(): void {
  if (typeof document === 'undefined') {
    return
  }
  const style = document.documentElement.style
  style.setProperty('--sl-bg-veil', `rgba(5, 7, 10, ${(bgVeil.value / 100).toFixed(2)})`)
  style.setProperty('--sl-icon-scale', String(iconScale.value / 100))
  style.setProperty('--font-sans', familyStack(uiFont.value))
  style.setProperty('--font-display', familyStack(displayFont.value))
  // La fuente propia manda en tamaño y sombra si existe; si no, el general.
  const displaySlot = findCustomFont(displayFont.value, 'primary')
  const textSlot = findCustomFont(uiFont.value, 'secundary')
  const displaySize = displaySlot?.sizePx && displaySlot.sizePx > 0 ? displaySlot.sizePx : titleSize.value
  const textSizePx = textSlot?.sizePx && textSlot.sizePx > 0 ? textSlot.sizePx : textSize.value
  style.setProperty('--sl-title-size', `${displaySize}px`)
  style.setProperty('--sl-text-size', `${textSizePx}px`)
  // Sombra propia de la fuente activa o, si no tiene, la global de su zona.
  const displayShadow = displaySlot?.shadow ?? titleShadow.value
  const textShadowCss = textSlot?.shadow ?? textShadow.value
  style.setProperty('--sl-display-shadow', shadowCss(displayShadow))
  style.setProperty('--sl-text-shadow', shadowCss(textShadowCss))
}

// Publica los bordes personalizados como variables globales (las lee el SCSS).
// Valen sobre todo con esquinas en custom, pero se publican siempre para que
// el cambio de preset sea instantáneo y sin parpadeos.
function applyBorderPrefs(): void {
  if (typeof document === 'undefined') {
    return
  }
  const style = document.documentElement.style
  style.setProperty('--sl-border-width', `${borderWidth.value}px`)
  style.setProperty('--sl-border-style', borderStyle.value)
  style.setProperty('--sl-border-radius', `${borderRadius.value}px`)
}

// Publica el estado como atributos y variable globales (los lee el SCSS).
// El acento va por variables directas porque es un color libre, no un preset.
function applyAll(): void {
  if (typeof document === 'undefined') {
    return
  }
  const root = document.documentElement
  root.dataset.wave = wave.value ? 'on' : 'off'
  root.dataset.shadows = shadows.value ? 'on' : 'off'
  root.dataset.blur = blur.value ? 'on' : 'off'
  root.dataset.blurTarget = blurTarget.value
  root.dataset.anim = animations.value ? 'on' : 'off'
  root.dataset.rounded = rounded.value
  // El SCSS lee de aquí dónde pintar cada elemento reubicable.
  root.dataset.sidebarPosition = sidebarPosition.value
  root.dataset.dockPosition = dockPosition.value
  root.dataset.userWidgetPosition = userWidgetPosition.value
  root.dataset.downloadWidgetPosition = downloadWidgetPosition.value
  // Variables propias de las intros: solo las consumen los componentes de
  // la pantalla de carga, así que no alteran el resto de la interfaz.
  root.style.setProperty('--sl-intro-accent', introAccent.value)
  root.style.setProperty('--sl-intro-bg', introBackground.value)
  root.style.setProperty('--sl-intro-surface', introSurface.value)
  root.style.setProperty('--sl-intro-font', INTRO_FONT_STACKS[introFont.value])
  root.style.setProperty('--sl-intro-weight', INTRO_WEIGHT_VALUES[introWeight.value])
  root.style.setProperty('--sl-intro-spacing', INTRO_SPACING_VALUES[introSpacing.value])
  root.style.setProperty('--sl-intro-scale', INTRO_SCALE_VALUES[introScale.value])
  root.style.setProperty('--sl-intro-media-opacity', String(introMediaOpacity.value / 100))
  root.style.setProperty('--sl-anim-speed', String(animSpeed.value))
  applyAccent(accent.value)
  applyAreas()
  applyPlain()
  applyBorderPrefs()
  applyVisualPrefs()
}

// Vuelve los colores a fábrica (acento, zonas y planos + texto).
function resetColors(): void {
  accent.value = DEFAULT_ACCENT
  sidebar.value = DEFAULT_SIDEBAR
  modal.value = DEFAULT_MODAL
  dock.value = DEFAULT_DOCK
  plain.value = { ...PLAIN_DEFAULTS }
  commitAppearance()
}

// Vuelve toda la apariencia a fábrica (colores + efectos + forma).
function resetAllAppearance(): void {
  wave.value = true
  shadows.value = true
  blur.value = false
  blurTarget.value = 'modal'
  animations.value = true
  rounded.value = 'soft'
  borderWidth.value = 1
  borderStyle.value = 'solid'
  borderRadius.value = 10
  animSpeed.value = 1
  uiFont.value = 'inter'
  displayFont.value = 'lexend'
  titleSize.value = 17
  textSize.value = 13
  bgVeil.value = 0
  iconScale.value = 100
  titleShadow.value = null
  textShadow.value = null
  notificationPosition.value = 'top-center'
  notificationDuration.value = 5
  sidebarPosition.value = 'center-left'
  dockPosition.value = 'bottom-center'
  userWidgetPosition.value = 'bottom-left'
  downloadWidgetPosition.value = 'bottom-right'
  introId.value = 'ruleta'
  introAccent.value = '#e8eaf0'
  introBackground.value = '#0a0a0b'
  introSurface.value = '#1c1c20'
  introFont.value = 'launcher'
  introWeight.value = 'bold'
  introSpacing.value = 'normal'
  introScale.value = 'medium'
  loaderStyle.value = 'bar'
  introVideoPath.value = ''
  introBgImagePath.value = ''
  introMediaOpacity.value = 100
  introCentralHidden.value = false
  // La imagen de fondo del bootstrap la publica LoadingScreen; al restablecer
  // se quita aquí también para que no quede una ruta huérfana en el CSS.
  if (typeof document !== 'undefined') {
    document.documentElement.style.removeProperty('--sl-intro-bg-image')
  }
  menuSidebar.value = ['instances', 'mods', 'screenshots', 'settings']
  menuDock.value = ['play', 'version', 'downloads', 'news']
  menuHidden.value = []
  // resetColors ya confirma (solo publica en memoria, sin guardar).
  resetColors()
}

// Aplica los defectos nada más importar (antes del primer pintado).
applyAll()

// Publica el estado sin guardar (arrastre de deslizadores: se ve al instante).
export function applyAppearance(): void {
  applyAll()
}

// Confirma un cambio local (publica y persiste al toque en
// launcher_config.json; sin backend solo publica en memoria).
// Lo llama quien muta el estado (sin watchers: todo cambio es explícito).
// Las escrituras se encadenan: cada una parte de la foto anterior para no
// pisarse entre sí (colores, atajos…).
let appearanceTail: Promise<unknown> = Promise.resolve()
export function commitAppearance(): void {
  const run = appearanceTail.then(async () => {
    applyAll()
    try {
      await updateAppearance(snapshotAppearance())
    } catch {
      // Sin backend: solo vale en memoria.
    }
  })
  appearanceTail = run.catch(() => undefined)
}

// Persiste la escala de la interfaz (50..125 % en Android, 50..200 % en escritorio).
export function persistUiScale(percent: number): void {
  void setUiScale(Math.min(UI_SCALE_MAX, Math.max(UI_SCALE_MIN, Math.round(percent)))).catch(() => {
    // Sin backend: solo vale en memoria.
  })
}

// Aplica la escala de la interfaz (50..125 % en Android, 50..200 % en escritorio).
export function applyUiScale(percent: number): void {
  const clamped = Math.min(UI_SCALE_MAX, Math.max(UI_SCALE_MIN, Math.round(percent)))
  uiScalePercent.value = clamped
  if (typeof document === 'undefined') {
    return
  }
  document.documentElement.style.setProperty('--sl-ui-zoom', String(clamped / 100))
}

// Escala actual de la interfaz (la leen los atajos de zoom).
export function getUiScaleValue(): number {
  return uiScalePercent.value
}

// Pone la biblioteca de fuentes (los archivos se leen en segundo plano: sin
// el @font-face la familia no existe y el navegador cae al sistema).
export function setCustomFontSlots(slots: FontSlot[]): void {
  customFonts.value = [...slots]
  applyVisualPrefs()
  void loadFontFaces(slots)
}

// URL de cada archivo de fuente ya leído (clave: nombre de la familia).
const fontFileUrls = new Map<string, string>()

// Lee los archivos que faltan (data URL) y publica los @font-face.
async function loadFontFaces(slots: FontSlot[]): Promise<void> {
  const missing = slots.filter((slot) => !fontFileUrls.has(slot.name.trim()))
  if (missing.length > 0) {
    await Promise.all(
      missing.map(async (slot) => {
        const url = await readFontFile(slot.path)
        if (url !== null) {
          fontFileUrls.set(slot.name.trim(), url)
        }
      }),
    )
  }
  applyFontFaces()
  applyVisualPrefs()
}

// La familia va en la regla CSS: se limpian comillas y barras para que un
// nombre raro no rompa el estilo.
function safeFamily(name: string): string {
  return name.replace(/['"\\]/g, '').trim()
}

// Publica un @font-face por familia importada (el <style> vive en <head>).
function applyFontFaces(): void {
  if (typeof document === 'undefined') {
    return
  }
  const rules: string[] = []
  for (const slot of customFonts.value) {
    const family = safeFamily(slot.name)
    const url = fontFileUrls.get(slot.name.trim())
    if (family === '' || url === undefined || url === '') {
      continue
    }
    const mime = fontFileMime(slot.path)
    rules.push(
      `@font-face{font-family:'${family}';src:url("${url}") format("${mime}");font-weight:100 900;font-style:normal;font-display:swap;}`,
    )
  }
  let style = document.getElementById('sl-custom-fonts')
  if (style === null) {
    style = document.createElement('style')
    style.id = 'sl-custom-fonts'
    document.head.append(style)
  }
  style.textContent = rules.join('\n')
}

// Formato que entiende el navegador por la extensión del archivo.
function fontFileMime(path: string): string {
  const ext = path.split('.').pop()?.toLowerCase() ?? ''
  if (ext === 'woff2') {
    return 'woff2'
  }
  if (ext === 'woff') {
    return 'woff'
  }
  if (ext === 'otf') {
    return 'opentype'
  }
  return 'truetype'
}

// Recarga las fuentes activas (reinyecta los @font-face y reaplica el css).
export function refreshActiveFonts(): void {
  applyFontFaces()
  applyVisualPrefs()
}

// Claves de posición que el backend todavía no trae en el tipo generado
// (se regenera con `wails3 build`; mientras tanto viajan con molde local).
type AppearancePositions = {
  sidebarPosition: UiPosition
  dockPosition: UiPosition
  userWidgetPosition: UiPosition
  downloadWidgetPosition: UiPosition
  introId: IntroId
  introAccent: string
  introBackground: string
  introSurface: string
  introFont: IntroFont
  introWeight: IntroWeight
  introSpacing: IntroSpacing
  introScale: IntroScale
  loaderStyle: LoaderStyle
  introVideoPath: string
  introBgImagePath: string
  introMediaOpacity: number
  introCentralHidden: boolean
}

// Foto del estado actual con la forma del backend (para persistir).
// Los atajos viajan dentro (los guarda el backend en appearance).
function snapshotAppearance(): SavedAppearance & {
  shortcuts: Record<string, string>
  accountCard: boolean
} & AppearancePositions {
  return {
    wave: wave.value,
    shadows: shadows.value,
    blur: blur.value,
    animations: animations.value,
    blurTarget: blurTarget.value,
    rounded: rounded.value,
    borderWidth: borderWidth.value,
    borderStyle: borderStyle.value,
    borderRadius: borderRadius.value,
    animSpeed: animSpeed.value,
    uiFont: uiFont.value,
    displayFont: displayFont.value,
    titleSize: titleSize.value,
    textSize: textSize.value,
    panelOpacity: 100,
    bgVeil: bgVeil.value,
    iconScale: iconScale.value,
    titleShadow: titleShadow.value,
    textShadow: textShadow.value,
    accent: accent.value,
    sidebar: sidebar.value,
    modal: modal.value,
    dock: dock.value,
    plain: { ...plain.value },
    notificationPosition: notificationPosition.value,
    notificationDuration: notificationDuration.value,
    sidebarPosition: sidebarPosition.value,
    dockPosition: dockPosition.value,
    userWidgetPosition: userWidgetPosition.value,
    downloadWidgetPosition: downloadWidgetPosition.value,
    introId: introId.value,
    introAccent: introAccent.value,
    introBackground: introBackground.value,
    introSurface: introSurface.value,
    introFont: introFont.value,
    introWeight: introWeight.value,
    introSpacing: introSpacing.value,
    introScale: introScale.value,
    loaderStyle: loaderStyle.value,
    introVideoPath: introVideoPath.value,
    introBgImagePath: introBgImagePath.value,
    introMediaOpacity: introMediaOpacity.value,
    introCentralHidden: introCentralHidden.value,
    menuSidebar: [...menuSidebar.value],
    menuDock: [...menuDock.value],
    menuHidden: [...menuHidden.value],
    accountCard: accountCard.value,
    shortcuts: getShortcutsSnapshot(),
  }
}

// Número saneado dentro de un rango (defecto si no es número válido).
function cleanNumber(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || Number.isNaN(value)) {
    return fallback
  }
  return Math.min(max, Math.max(min, Math.round(value)))
}

// Texto saneado (vacío si no es texto).
function cleanString(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

// Sombra saneada (nulo si no trae forma válida).
function cleanShadow(value: unknown): FontShadow | null {
  if (value === null || value === undefined) {
    return null
  }
  const shadow = value as Partial<FontShadow>
  if (typeof shadow.color !== 'string') {
    return null
  }
  return {
    color: shadow.color,
    blur: typeof shadow.blur === 'number' ? shadow.blur : 0,
    offsetX: typeof shadow.offsetX === 'number' ? shadow.offsetX : 0,
    offsetY: typeof shadow.offsetY === 'number' ? shadow.offsetY : 0,
  }
}

// Aplica la foto guardada al estado global (solo claves válidas).
function applySavedAppearance(saved: SavedAppearance): void {
  if (typeof saved.wave === 'boolean') {
    wave.value = saved.wave
  }
  if (typeof saved.shadows === 'boolean') {
    shadows.value = saved.shadows
  }
  if (typeof saved.blur === 'boolean') {
    blur.value = saved.blur
  }
  if (typeof saved.animations === 'boolean') {
    animations.value = saved.animations
  }
  if (saved.blurTarget === 'background' || saved.blurTarget === 'modal' || saved.blurTarget === 'both') {
    blurTarget.value = saved.blurTarget
  }
  if (saved.rounded === 'soft' || saved.rounded === 'round' || saved.rounded === 'square' || saved.rounded === 'custom') {
    rounded.value = saved.rounded
  }
  borderWidth.value = cleanNumber(saved.borderWidth, 0, 4, borderWidth.value)
  if (
    saved.borderStyle === 'solid' ||
    saved.borderStyle === 'dashed' ||
    saved.borderStyle === 'dotted' ||
    saved.borderStyle === 'double' ||
    saved.borderStyle === 'none'
  ) {
    borderStyle.value = saved.borderStyle
  }
  borderRadius.value = cleanNumber(saved.borderRadius, 0, 28, borderRadius.value)
  if (typeof saved.animSpeed === 'number' && !Number.isNaN(saved.animSpeed)) {
    animSpeed.value = saved.animSpeed
  }
  const ui = cleanString(saved.uiFont)
  if (ui !== '') {
    uiFont.value = ui
  }
  const display = cleanString(saved.displayFont)
  if (display !== '') {
    displayFont.value = display
  }
  titleSize.value = cleanNumber(saved.titleSize, 8, 56, titleSize.value)
  textSize.value = cleanNumber(saved.textSize, 8, 32, textSize.value)
  bgVeil.value = cleanNumber(saved.bgVeil, 0, 80, bgVeil.value)
  iconScale.value = cleanNumber(saved.iconScale, 80, 130, iconScale.value)
  titleShadow.value = cleanShadow(saved.titleShadow)
  textShadow.value = cleanShadow(saved.textShadow)
  const accentValue = cleanString(saved.accent)
  if (accentValue !== '') {
    accent.value = accentValue
  }
  const sidebarValue = cleanString(saved.sidebar)
  if (sidebarValue !== '') {
    sidebar.value = sidebarValue
  }
  const modalValue = cleanString(saved.modal)
  if (modalValue !== '') {
    modal.value = modalValue
  }
  const dockValue = cleanString(saved.dock)
  if (dockValue !== '') {
    dock.value = dockValue
  }
  if (saved.plain !== null && typeof saved.plain === 'object') {
    for (const key of Object.keys(PLAIN_DEFAULTS)) {
      const color = (saved.plain as Record<string, unknown>)[key]
      if (typeof color === 'string' && color !== '') {
        plain.value[key] = color
      }
    }
  }
  // Posiciones reubicables (el tipo generado aún no las trae: se leen con
  // molde local). Solo se aceptan las de la rejilla y del catálogo de avisos.
  const positions = saved as unknown as Partial<AppearancePositions> & { notificationPosition?: unknown }
  if (
    isUiPosition(positions.notificationPosition) &&
    NOTIFICATION_POSITIONS.includes(positions.notificationPosition as NotificationPosition)
  ) {
    notificationPosition.value = positions.notificationPosition as NotificationPosition
  }
  if (isUiPosition(positions.sidebarPosition) && SIDEBAR_POSITIONS.includes(positions.sidebarPosition)) {
    sidebarPosition.value = positions.sidebarPosition
  }
  if (isUiPosition(positions.dockPosition) && DOCK_POSITIONS.includes(positions.dockPosition)) {
    dockPosition.value = positions.dockPosition
  }
  if (isUiPosition(positions.userWidgetPosition) && WIDGET_POSITIONS.includes(positions.userWidgetPosition)) {
    userWidgetPosition.value = positions.userWidgetPosition
  }
  if (
    isUiPosition(positions.downloadWidgetPosition) &&
    WIDGET_POSITIONS.includes(positions.downloadWidgetPosition)
  ) {
    downloadWidgetPosition.value = positions.downloadWidgetPosition
  }

  // Pantalla de carga: los campos del tipo generado aún no llegan, se leen
  // con el mismo molde local. Enums inválidos y colores raros se ignoran.
  const loading = saved as unknown as Partial<AppearancePositions>
  if (INTRO_IDS.includes(loading.introId as IntroId)) {
    introId.value = loading.introId as IntroId
  }
  if (LOADER_STYLES.includes(loading.loaderStyle as LoaderStyle)) {
    loaderStyle.value = loading.loaderStyle as LoaderStyle
  }
  if (INTRO_FONTS.includes(loading.introFont as IntroFont)) {
    introFont.value = loading.introFont as IntroFont
  }
  if (INTRO_WEIGHTS.includes(loading.introWeight as IntroWeight)) {
    introWeight.value = loading.introWeight as IntroWeight
  }
  if (INTRO_SPACINGS.includes(loading.introSpacing as IntroSpacing)) {
    introSpacing.value = loading.introSpacing as IntroSpacing
  }
  if (INTRO_SCALES.includes(loading.introScale as IntroScale)) {
    introScale.value = loading.introScale as IntroScale
  }
  // Animación y fondo del bootstrap: solo se aceptan rutas de texto; vacío =
  // intro elegida / color sólido. El saneado del backend ya las recorta.
  if (typeof loading.introVideoPath === 'string') {
    introVideoPath.value = loading.introVideoPath
  }
  if (typeof loading.introBgImagePath === 'string') {
    introBgImagePath.value = loading.introBgImagePath
  }
  introMediaOpacity.value = cleanNumber(loading.introMediaOpacity, 0, 100, 100)
  if (typeof loading.introCentralHidden === 'boolean') {
    introCentralHidden.value = loading.introCentralHidden
  }
  for (const [key, current] of [
    ['introAccent', introAccent],
    ['introBackground', introBackground],
    ['introSurface', introSurface],
  ] as const) {
    const value = (loading as unknown as Record<string, unknown>)[key]
    if (typeof value === 'string' && /^#[0-9a-f]{6}([0-9a-f]{2})?$/i.test(value)) {
      current.value = value
    }
  }

  notificationDuration.value = cleanNumber(saved.notificationDuration, 2, 10, notificationDuration.value)
  if (Array.isArray(saved.menuSidebar) && saved.menuSidebar.length > 0) {
    menuSidebar.value = saved.menuSidebar.filter((entry): entry is string => typeof entry === 'string' && entry !== 'versions')
    if (menuSidebar.value.length === 0) {
      menuSidebar.value = ['instances', 'screenshots', 'settings']
    }
  }
  if (Array.isArray(saved.menuDock) && saved.menuDock.length > 0) {
    menuDock.value = saved.menuDock.filter((entry): entry is string => typeof entry === 'string' && entry !== 'versions')
  }
  if (Array.isArray(saved.menuHidden)) {
    menuHidden.value = saved.menuHidden.filter((entry): entry is string => typeof entry === 'string' && entry !== 'versions')
  }
  // Tarjeta de cuenta (el tipo generado aún no la trae: se lee con molde local).
  const withCard = saved as unknown as { accountCard?: unknown }
  if (typeof withCard.accountCard === 'boolean') {
    accountCard.value = withCard.accountCard
  }
  // Atajos (el tipo generado aún no los trae: se leen con molde local).
  const withShortcuts = saved as unknown as { shortcuts?: unknown }
  applySavedShortcuts(withShortcuts.shortcuts)
}

// Zoom del usuario: se lee y aplica antes que cualquier otra preferencia,
// en cuanto arranca la app, sin esperar al resto de la configuración.
let uiScaleLoaded: Promise<void> | null = null

export function loadUiScaleFromBackend(): Promise<void> {
  if (uiScaleLoaded !== null) {
    return uiScaleLoaded
  }
  uiScaleLoaded = (async () => {
    try {
      applyUiScale(await getUiScale())
    } catch {
      // Sin backend: vale el defecto ya aplicado (60 % en Android).
      applyUiScale(UI_SCALE_DEFAULT)
    }
  })()
  return uiScaleLoaded
}

// Carga la apariencia (true = vino del backend y ya está aplicada;
// false = sin backend, valen los defectos en memoria). Una sola vez.
let appearanceLoaded: Promise<boolean> | null = null

// Carga la apariencia guardada y la aplica. La escala la aplica aparte
// loadUiScaleFromBackend, que corre primero en el arranque.
export function loadAppearanceFromBackend(): Promise<boolean> {
  if (appearanceLoaded !== null) {
    return appearanceLoaded
  }
  appearanceLoaded = (async () => {
    const saved = await getAppearance()
    if (saved === null) {
      return false
    }
    applySavedAppearance(saved)
    applyAll()
    return true
  })().catch(() => false)
  return appearanceLoaded
}

// Expone las preferencias de apariencia.
export function useAppearance() {
  return {
    wave,
    shadows,
    blur,
    blurTarget,
    animations,
    rounded,
    borderWidth,
    borderStyle,
    borderRadius,
    animSpeed,
    accent,
    sidebar,
    modal,
    dock,
    plain,
    uiFont,
    displayFont,
    titleSize,
    textSize,
    bgVeil,
    iconScale,
    uiScalePercent,
    titleShadow,
    textShadow,
    notificationPosition,
    notificationDuration,
    sidebarPosition,
    dockPosition,
    userWidgetPosition,
    downloadWidgetPosition,
    introId,
    introAccent,
    introBackground,
    introSurface,
    introFont,
    introWeight,
    introSpacing,
    introScale,
    loaderStyle,
    introVideoPath,
    introBgImagePath,
    introMediaOpacity,
    introCentralHidden,
    menuSidebar,
    menuDock,
    menuHidden,
    accountCard,
    resetColors,
    resetAllAppearance,
  }
}
