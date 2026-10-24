// Tipos del dominio MainMenu.
// Identificadores en inglés; textos visibles en español (van en el registro de Layout).
import type { DefineComponent } from 'vue'
import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
import type { UiBadgeKind } from '@/Common/Components/Ui/UiBadge/UiBadge'

// Icono animado reutilizable en Sidebar, Dock y el resto del proyecto.
export type AnimatedIcon = DefineComponent<AnimatedIconProps>

// Estado de un botón o sección (los de la librería Ui; vacío = sin estado).
export type MenuBadge = UiBadgeKind | ''

// Elemento de la barra lateral (cualquier botón del registro).
export interface SidebarItem {
  id: string
  label: string
  icon: AnimatedIcon
  // Estado propio del botón (Coming Soon / Beta; vacío = ninguno).
  badge: MenuBadge
  // Sin internet: se avisa con su icono y el botón no abre nada.
  offline: boolean
  // Nombre accesible: el de la etiqueta más los estados que lleva.
  aria: string
  // Texto del tooltip (el del sidebar; vacío si no hay nada que extra).
  tip: string
  // La imagen es un avatar de cuenta (se pinta redondo, no cuadrado).
  avatar: boolean
  // Imagen viva (avatar o icono del perfil elegido; vacía = icono del registro).
  iconSrc?: string
}

// Acciones de la barra de lanzamiento (el Jugar principal va aparte).
export interface DockAction {
  id: string
  label: string
  icon: AnimatedIcon
  // Estado propio del botón (Coming Soon / Beta; vacío = ninguno).
  badge: MenuBadge
  // Sin internet: se avisa con su icono y el botón no abre nada.
  offline: boolean
  // Nombre accesible: el de la etiqueta más los estados que lleva.
  aria: string
  // Texto del tooltip (el del Dock; vacío si no hay nada que extra).
  tip: string
  // La imagen es un avatar de cuenta (se pinta redondo, no cuadrado).
  avatar: boolean
  // Imagen viva (avatar de la cuenta; vacía = icono del registro).
  iconSrc?: string
}

// Orden personalizable del menú (lo editará la futura pantalla de personalización).
export interface MenuLayout {
  sidebar: string[]
  dock: string[]
}
