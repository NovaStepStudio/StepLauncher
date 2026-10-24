// Tipos del dominio Settings.
// Secciones con grupos contraíbles de campos (soporta cientos de opciones).
// Identificadores en inglés; textos visibles en español (van en SettingsModal.ts).
import type { AnimatedIcon } from '@/MainMenu/Types'
import type { UiBadgeKind } from '@/Common/Components/Ui/UiBadge/UiBadge'
import type { UiSelectOption } from '@/Common/Components/Ui/UiSelect/UiSelect'

// Secciones del panel de configuración.
export type SettingSectionId =
  | 'general'
  | 'game'
  | 'downloads'
  | 'network'
  | 'storage'
  | 'appearance'
  | 'shortcuts'
  | 'experimental'

// Condición de visibilidad: el campo solo se muestra si otro vale (o no) lo indicado.
export interface FieldVisibility {
  key: string
  equals: string | number | boolean
  negate?: boolean
}

// Campo base: clave, etiqueta, ayuda y visibilidad condicional opcionales.
interface SettingFieldBase {
  key: string
  label: string
  hint?: string
  visibleWhen?: FieldVisibility
}

// Interruptor sí/no.
export interface SwitchField extends SettingFieldBase {
  kind: 'switch'
  default: boolean
}

// Deslizador numérico con unidad.
export interface SliderField extends SettingFieldBase {
  kind: 'slider'
  min: number
  max: number
  step: number
  unit?: string
  default: number
}

// Desplegable con opciones.
export interface SelectField extends SettingFieldBase {
  kind: 'select'
  options: UiSelectOption[]
  default: string
}

// Campo de texto libre.
export interface TextField extends SettingFieldBase {
  kind: 'text'
  placeholder?: string
  secret?: boolean
  default: string
}

// Selector de archivo local (abre el explorador y guarda el nombre elegido).
// Con `native` usa el diálogo nativo del sistema (fondo o música de fondo).
export interface FileField extends SettingFieldBase {
  kind: 'file'
  accept?: string
  buttonLabel: string
  native?: 'background' | 'music'
  default: string
}

// Botón de acción (refrescar, eliminar, reescanear…).
export interface ButtonField extends SettingFieldBase {
  kind: 'button'
  buttonLabel: string
  variant?: 'primary' | 'ghost'
}

// Lista editable de textos (varias carpetas, una por fila).
export interface ListField extends SettingFieldBase {
  kind: 'list'
  placeholder?: string
  addLabel: string
  // Explorador para añadir: archivos sueltos o carpetas enteras.
  picker?: 'file' | 'directory'
  // Oculta el botón de añadir manual (solo con explorador propio).
  hideManualAdd?: boolean
  // Con `nativeFiles` añade con el diálogo nativo de fondos.
  nativeFiles?: 'background'
  default: string[]
}

// Campo de color libre (área + tono + transparencia + paleta).
export interface ColorField extends SettingFieldBase {
  kind: 'color'
  // Paleta rápida (hasta 10, vale la del componente si no se da).
  palette?: string[]
  // Muestra el deslizador de transparencia.
  showAlpha?: boolean
  default: string
}

// Lista de tipografías importadas (componente propio con nombre, tipo,
// tamaño y sombra por fuente).
export interface FontsField extends SettingFieldBase {
  kind: 'fonts'
}

// Atajo de teclado configurable (botón que captura la combinación).
export interface ShortcutField extends SettingFieldBase {
  kind: 'shortcut'
  default: string
}

// Aviso informativo (sin valor: solo texto, p. ej. advertencias).
export interface NoticeField extends SettingFieldBase {
  kind: 'notice'
  text: string
  tone?: 'info' | 'danger'
}

// Cualquier campo configurable del panel.
export type SettingField =
  | SwitchField
  | SliderField
  | SelectField
  | TextField
  | FileField
  | ButtonField
  | ListField
  | ColorField
  | FontsField
  | ShortcutField
  | NoticeField

// Grupo contraíble: cabecera con icono + sus campos.
export interface SettingGroup {
  id: string
  label: string
  description: string
  icon: AnimatedIcon
  fields: SettingField[]
}

// Sección del panel con sus grupos.
export interface SettingSection {
  id: SettingSectionId
  label: string
  icon: AnimatedIcon
  // Estado de la sección (Coming Soon o Beta; vacío = ninguno).
  badge?: UiBadgeKind
  groups: SettingGroup[]
}
