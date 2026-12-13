// Tipos de la librería de iconos animados (sin tipos propios).
// Centraliza la API (size, color, dos tonos, grosor) para usarla igual en todo el proyecto.
// Se importa cada icono por archivo (…/Play.vue) para no arrastrar los 1900 de la librería.
declare module '@animated-color-icons/lucide-vue' {
  import type { DefineComponent } from 'vue'

  export interface AnimatedIconProps {
    size?: number
    color?: string
    primaryColor?: string
    secondaryColor?: string
    strokeWidth?: number
    className?: string
    label?: string
  }

  export const Play: DefineComponent<AnimatedIconProps>
  export const LayoutGrid: DefineComponent<AnimatedIconProps>
  export const Layers: DefineComponent<AnimatedIconProps>
  export const Puzzle: DefineComponent<AnimatedIconProps>
  export const Image: DefineComponent<AnimatedIconProps>
  export const ScrollText: DefineComponent<AnimatedIconProps>
  export const FileText: DefineComponent<AnimatedIconProps>
  export const Music: DefineComponent<AnimatedIconProps>
  export const Settings: DefineComponent<AnimatedIconProps>
  export const Plus: DefineComponent<AnimatedIconProps>
  export const Download: DefineComponent<AnimatedIconProps>
  export const Newspaper: DefineComponent<AnimatedIconProps>
  export const User: DefineComponent<AnimatedIconProps>
  export const Package: DefineComponent<AnimatedIconProps>
  export const ChevronDown: DefineComponent<AnimatedIconProps>
  export const X: DefineComponent<AnimatedIconProps>
  export const Palette: DefineComponent<AnimatedIconProps>
  export const Gamepad2: DefineComponent<AnimatedIconProps>
  export const SlidersHorizontal: DefineComponent<AnimatedIconProps>
  export const RotateCcw: DefineComponent<AnimatedIconProps>
  export const Search: DefineComponent<AnimatedIconProps>
  export const Type: DefineComponent<AnimatedIconProps>
  export const KeyRound: DefineComponent<AnimatedIconProps>
  export const Power: DefineComponent<AnimatedIconProps>
  export const Cpu: DefineComponent<AnimatedIconProps>
  export const Monitor: DefineComponent<AnimatedIconProps>
  export const Globe: DefineComponent<AnimatedIconProps>
  export const HardDrive: DefineComponent<AnimatedIconProps>
  export const Music: DefineComponent<AnimatedIconProps>
  export const Volume2: DefineComponent<AnimatedIconProps>
  export const FolderOpen: DefineComponent<AnimatedIconProps>
  export const Server: DefineComponent<AnimatedIconProps>
  export const Shield: DefineComponent<AnimatedIconProps>
  export const AppWindow: DefineComponent<AnimatedIconProps>
  export const Terminal: DefineComponent<AnimatedIconProps>
  export const Coffee: DefineComponent<AnimatedIconProps>
  export const Wifi: DefineComponent<AnimatedIconProps>
  export const Bell: DefineComponent<AnimatedIconProps>
  export const Menu: DefineComponent<AnimatedIconProps>
  export const ChevronUp: DefineComponent<AnimatedIconProps>
  export const ArrowUpDown: DefineComponent<AnimatedIconProps>
  export const ZoomIn: DefineComponent<AnimatedIconProps>
  export const ZoomOut: DefineComponent<AnimatedIconProps>
  export const Maximize: DefineComponent<AnimatedIconProps>
  export const Trash2: DefineComponent<AnimatedIconProps>
  export const Pencil: DefineComponent<AnimatedIconProps>
  export const Eye: DefineComponent<AnimatedIconProps>
  export const EyeOff: DefineComponent<AnimatedIconProps>
  export const Bell: DefineComponent<AnimatedIconProps>
}

// Declaraciones por archivo para imports directos (tree-shaking total).
declare module '@animated-color-icons/lucide-vue/Play.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/LayoutGrid.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/Grid.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/Rows.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/Layers.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/Puzzle.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/Image.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/ScrollText.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/Settings.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/Plus.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/Download.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/Pause.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/ChevronLeft.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/ChevronRight.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/Check.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/Newspaper.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/User.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/Package.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/ChevronDown.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/X.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/Palette.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/Gamepad2.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/SlidersHorizontal.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/RotateCcw.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/Search.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/Type.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/KeyRound.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/Power.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/Cpu.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/Monitor.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/Globe.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/HardDrive.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/Music.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/Volume2.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/FolderOpen.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/Server.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/Shield.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/AppWindow.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/Terminal.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/Coffee.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/Wifi.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/WifiOff.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/Bell.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/Menu.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/ChevronUp.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/Eye.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/EyeOff.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/CheckCircle2.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/Info.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/TriangleAlert.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/CircleX.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/ArrowUpDown.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/ArrowRight.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/ArrowLeft.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/ZoomIn.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/ZoomOut.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/Maximize.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/Trash2.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/MoreVertical.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/Copy.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/Pencil.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/FlaskConical.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/Keyboard.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/FileText.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/Bell.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/Pin.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/Star.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/Boxes.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/Camera.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/Wrench.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

// --- Iconos de la pantalla de bienvenida (Welcome) ---

declare module '@animated-color-icons/lucide-vue/Sparkles.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/Rocket.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/Compass.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/Wand2.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/UserPlus.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/PartyPopper.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/Blocks.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/Gauge.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/MousePointerClick.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/Zap.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/Heart.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/Sparkle.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/UserCheck.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

// --- Iconos del navegador de mods ---

declare module '@animated-color-icons/lucide-vue/ExternalLink.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/Filter.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/Rows3.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/Users.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}

declare module '@animated-color-icons/lucide-vue/Settings2.vue' {
  import type { DefineComponent } from 'vue'
  import type { AnimatedIconProps } from '@animated-color-icons/lucide-vue'
  const component: DefineComponent<AnimatedIconProps>
  export default component
}
