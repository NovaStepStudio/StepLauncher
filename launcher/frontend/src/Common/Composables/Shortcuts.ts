// Atajos de teclado configurables del launcher (el primero: zoom global).
// Estado compartido a nivel de módulo (como la pila de Escape): todos los
// que llamen al composable ven lo mismo. Los combos se guardan en
// launcher_config.json dentro de appearance (vía commitAppearance) y el
// oyente global ejecuta la acción sin pasar por ningún panel.
// Identificadores en inglés; comentarios y textos en español.
import { ref } from 'vue'
import {
  applyUiScale,
  commitAppearance,
  getUiScaleValue,
  persistUiScale,
} from '@/Common/Composables/Appearance'
import { toggleLauncherFullscreen } from '@/Common/Composables/Window'
import { isAndroid } from './Platform'

// Atajo conocido (id estable para guardar y buscar).
export type ShortcutId = 'zoomIn' | 'zoomOut' | 'zoomReset' | 'fullscreen'

// Ficha de un atajo para la UI de ajustes.
export interface ShortcutDef {
  id: ShortcutId
  label: string
  hint: string
  default: string
  // allowPlain admite una tecla suelta sin modificador (F11): el resto exige
  // Ctrl/Alt/Cmd para no chocar con la escritura normal.
  allowPlain?: boolean
}

// Atajos de fábrica (los mismos que el backend en Go).
export const SHORTCUT_DEFS: ShortcutDef[] = [
  { id: 'zoomIn', label: 'Acercar interfaz', hint: 'Sube el zoom de todo el launcher', default: 'Ctrl++' },
  { id: 'zoomOut', label: 'Alejar interfaz', hint: 'Baja el zoom de todo el launcher', default: 'Ctrl+-' },
  { id: 'zoomReset', label: 'Restablecer zoom', hint: 'Vuelve al tamaño normal (100 %)', default: 'Ctrl+0' },
  {
    id: 'fullscreen',
    label: 'Pantalla completa',
    hint: 'Pone o quita el launcher a pantalla completa',
    default: 'F11',
    allowPlain: true,
  },
]

// Paso del zoom por tecla y sus límites (los mismos del deslizador).
const ZOOM_STEP = 10
const ZOOM_MIN = 50
const ZOOM_MAX = isAndroid ? 125 : 200
const ZOOM_DEFAULT = isAndroid ? 60 : 100

// Combos activos (id → combo canónico).
const combos = ref<Record<string, string>>({
  zoomIn: 'Ctrl++',
  zoomOut: 'Ctrl+-',
  zoomReset: 'Ctrl+0',
  fullscreen: 'F11',
})
// Atajo en captura (su id) o nulo.
const capturing = ref<string | null>(null)
// Motivo del último rechazo al capturar (vacío = sin error).
const captureError = ref<string>('')

// Quita los modificadores del principio y devuelve [mods, tecla].
// El '+' final vale como tecla (p. ej. 'Ctrl++' = Ctrl más '+').
function splitCombo(raw: string): { mods: string[]; key: string } | null {
  let rest = raw.trim()
  if (rest === '') {
    return null
  }
  const mods: string[] = []
  for (;;) {
    const found = rest.match(/^(ctrl|control|alt|altgr|shift|meta|cmd|command|win|super)\s*\+/i)
    if (found === null) {
      break
    }
    const name = (found[1] ?? '').toLowerCase()
    if (name === 'ctrl' || name === 'control') {
      mods.push('Ctrl')
    } else if (name === 'alt' || name === 'altgr') {
      mods.push('Alt')
    } else if (name === 'shift') {
      mods.push('Shift')
    } else {
      mods.push('Meta')
    }
    rest = rest.slice(found[0].length)
  }
  // Sin nada detrás del último '+' la tecla es el propio '+'.
  const key = rest === '' ? '+' : rest.trim()
  if (key === '') {
    return null
  }
  return { mods, key }
}

// Tecla canónica (una letra en mayúscula, 'Space' por el espacio).
function canonicalKey(key: string): string {
  if (key === ' ') {
    return 'Space'
  }
  if (key.length === 1) {
    return key.toUpperCase()
  }
  return key.length > 1 ? key.slice(0, 1).toUpperCase() + key.slice(1) : key
}

// Normaliza un combo a su forma canónica (nulo si está vacío).
export function normalizeCombo(raw: string): string | null {
  const parsed = splitCombo(raw)
  if (parsed === null) {
    return null
  }
  const order = (mod: string): number => {
    if (mod === 'Ctrl') {
      return 0
    }
    if (mod === 'Alt') {
      return 1
    }
    if (mod === 'Shift') {
      return 2
    }
    return 3
  }
  const mods = [...new Set(parsed.mods)].sort((left, right) => order(left) - order(right))
  const key = canonicalKey(parsed.key)
  return mods.length > 0 ? `${mods.join('+')}+${key}` : key
}

// Combo canónico de un evento de teclado.
export function comboOfEvent(event: KeyboardEvent): string {
  const mods: string[] = []
  if (event.ctrlKey || event.metaKey) {
    mods.push('Ctrl')
  }
  if (event.altKey) {
    mods.push('Alt')
  }
  // El '+' suele exigir Mayús: no cuenta como modificador en ese caso.
  const rawKey = event.key === ' ' ? 'Space' : event.key
  if (event.shiftKey && rawKey !== '+') {
    mods.push('Shift')
  }
  return `${mods.join('+')}${mods.length > 0 ? '+' : ''}${canonicalKey(rawKey)}`
}

// Comprueba si un evento coincide con un combo guardado.
export function matchesShortcut(event: KeyboardEvent, combo: string): boolean {
  return comboOfEvent(event) === combo
}

// Parte un combo canónico en sus teclas para pintarlas (Ctrl + +).
export function comboParts(combo: string): string[] {
  const parsed = splitCombo(combo)
  if (parsed === null) {
    return [combo]
  }
  const key = parsed.key === '' ? '+' : parsed.key
  return [...parsed.mods, canonicalKey(key)]
}

// Etiqueta de un atajo por su id (para el aviso de duplicados).
function shortcutLabel(id: string): string {
  return SHORTCUT_DEFS.find((def) => def.id === id)?.label ?? id
}

// Guarda los combos actuales en launcher_config.json (al toque).
function persistShortcuts(): void {
  commitAppearance()
}

// Foto de los combos para la foto de apariencia (no se pierde al guardar).
export function getShortcutsSnapshot(): Record<string, string> {
  return { ...combos.value }
}

// Aplica los atajos guardados (solo ids conocidos; los de tecla suelta se
// aceptan sin modificador).
export function applySavedShortcuts(raw: unknown): void {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
    return
  }
  const saved = raw as Record<string, unknown>
  for (const def of SHORTCUT_DEFS) {
    const value = saved[def.id]
    if (typeof value !== 'string') {
      continue
    }
    const combo = normalizeCombo(value)
    if (combo !== null && (def.allowPlain === true || /^(Ctrl|Alt|Meta)\+/.test(combo))) {
      combos.value[def.id] = combo
    }
  }
}

// Cambia el combo de un atajo (falso + motivo si está vacío o duplicado).
export function trySetCombo(id: string, raw: string): { ok: boolean; error: string } {
  const combo = normalizeCombo(raw)
  if (combo === null) {
    return { ok: false, error: 'Pulsa una combinación de teclas.' }
  }
  const def = SHORTCUT_DEFS.find((entry) => entry.id === id)
  if (def?.allowPlain !== true && !/^(Ctrl|Alt|Meta)\+/.test(combo)) {
    return { ok: false, error: 'Usa Ctrl, Alt o Cmd más otra tecla.' }
  }
  for (const [other, current] of Object.entries(combos.value)) {
    if (other !== id && current === combo) {
      return { ok: false, error: `Ya la usa «${shortcutLabel(other)}».` }
    }
  }
  combos.value[id] = combo
  captureError.value = ''
  persistShortcuts()
  return { ok: true, error: '' }
}

// Devuelve un atajo a su valor de fábrica (y lo guarda al toque).
export function resetShortcut(id: string): void {
  const def = SHORTCUT_DEFS.find((entry) => entry.id === id)
  if (def === undefined) {
    return
  }
  combos.value[id] = def.default
  captureError.value = ''
  if (capturing.value === id) {
    capturing.value = null
  }
  persistShortcuts()
}

// Empieza a capturar el combo de un atajo (Escape cancela).
export function startCapture(id: string): void {
  capturing.value = id
  captureError.value = ''
}

// Cancela la captura en curso.
export function cancelCapture(): void {
  capturing.value = null
  captureError.value = ''
}

// Sube o baja el zoom global (paso 10, entre 50 y 200 %).
function zoomBy(delta: number): void {
  const next = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, getUiScaleValue() + delta))
  applyUiScale(next)
  persistUiScale(next)
}

// Vuelve el zoom al tamaño normal (100 %).
function resetZoom(): void {
  applyUiScale(ZOOM_DEFAULT)
  persistUiScale(ZOOM_DEFAULT)
}

// Ejecuta la acción de un atajo.
function runShortcut(id: string): void {
  if (id === 'zoomIn') {
    zoomBy(ZOOM_STEP)
  } else if (id === 'zoomOut') {
    zoomBy(-ZOOM_STEP)
  } else if (id === 'zoomReset') {
    resetZoom()
  } else if (id === 'fullscreen') {
    toggleLauncherFullscreen()
  }
}

// Escribiendo en un campo (los atajos con Ctrl/Alt/Cmd sí valen ahí).
function isTypingTarget(event: KeyboardEvent): boolean {
  const target = event.target as HTMLElement | null
  if (target === null) {
    return false
  }
  return (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement ||
    target.isContentEditable
  )
}

// Solo teclas modificadoras (aún no hay combo que capturar).
function isModifierOnly(event: KeyboardEvent): boolean {
  return event.key === 'Control' || event.key === 'Shift' || event.key === 'Alt' || event.key === 'Meta'
}

// Atiende la captura en curso (Escape cancela, lo demás se propone).
function handleCapture(event: KeyboardEvent): void {
  const id = capturing.value
  if (id === null) {
    return
  }
  event.preventDefault()
  event.stopPropagation()
  if (isModifierOnly(event)) {
    return
  }
  if (event.key === 'Escape') {
    cancelCapture()
    return
  }
  const result = trySetCombo(id, comboOfEvent(event))
  if (result.ok) {
    capturing.value = null
    captureError.value = ''
  } else {
    captureError.value = result.error
  }
}

// Atiende un atajo global (zoom primero; el resto, cuando los haya).
function dispatchShortcut(event: KeyboardEvent): void {
  if (capturing.value !== null) {
    handleCapture(event)
    return
  }
  if (event.defaultPrevented) {
    return
  }
  const combo = comboOfEvent(event)
  // Escribiendo en un campo solo valen los atajos con modificador... salvo los
  // de tecla suelta como F11, que no escriben nada y deben funcionar siempre.
  if (isTypingTarget(event) && !event.ctrlKey && !event.metaKey && !event.altKey) {
    const plain = SHORTCUT_DEFS.some(
      (def) => def.allowPlain === true && combos.value[def.id] === combo,
    )
    if (!plain) {
      return
    }
  }
  for (const [id, current] of Object.entries(combos.value)) {
    if (current === combo && matchesShortcut(event, current)) {
      event.preventDefault()
      event.stopPropagation()
      runShortcut(id)
      return
    }
  }
}

if (typeof window !== 'undefined') {
  // En captura: corre antes que el Escape global (que va en burbuja).
  window.addEventListener('keydown', dispatchShortcut, true)
}

// Expone los atajos para los ajustes y el arranque.
export function useShortcuts() {
  return {
    combos,
    capturing,
    captureError,
    startCapture,
    cancelCapture,
    trySetCombo,
    resetShortcut,
  }
}
