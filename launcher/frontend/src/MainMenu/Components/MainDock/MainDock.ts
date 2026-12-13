// Lógica del Dock inferior centrado: barra de lanzamiento (solo interfaz).
// Renderiza lo que el layout ponga en el dock: versión, Jugar y acciones.
// Sin estado activo persistente.
import { computed } from 'vue'
import Play from '@animated-color-icons/lucide-vue/Play.vue'
import type { DockAction } from '../../Types'
import {
  MENU_REGISTRY,
  isAccountButton,
  menuAriaFor,
  menuOfflineFor,
  menuStateFor,
  menuTipFor,
  useMenuLayout,
} from '../../Layout'
import { newsVisible } from '@/Widgets/Index'
import { menuAvailable } from '@/Common/Composables/MenuAvailability'
import { playLabel, usePlayStatus } from '@/Downloads/Index'
import { useAccountMenuItem } from '../../AccountItem'
import { useVersionSelection } from '../VersionSelector/VersionSelection'

// Crea el estado del Dock. Recibe el emisor ya cableado desde el .vue.
export function useMainDock(emitAction: (id: string) => void) {
  const { layout, orderDock } = useMenuLayout()
  // Versión elegida de verdad: sin instaladas no hay selector ni Jugar.
  const { selection, hasSelection } = useVersionSelection()
  // Jugar ocupado (abriendo o en el minuto posterior): no acepta más clics.
  const { playBusy } = usePlayStatus()
  // Cuenta del jugador: avatar y nombre en vez de icono y etiqueta fija.
  const account = useAccountMenuItem()

  // Etiqueta del Jugar según su estado (Iniciando… / En juego / Jugar).
  const playCta = computed<string>(() =>
    selection.value !== null ? playLabel(selection.value.id) : 'Jugar',
  )

  // Catálogo completo del Dock (el Jugar se dibuja grande en la plantilla).
  const catalog: DockAction[] = Object.entries(MENU_REGISTRY).map(([id, entry]) => ({
    id,
    label: entry.label,
    icon: entry.icon,
    badge: '',
    offline: false,
    aria: entry.label,
    tip: '',
    avatar: false,
  }))

  // Elementos visibles según el layout del usuario (reactivo al instante).
  // El botón de noticias se oculta con el interruptor de noticias (igual que
  // el widget: Ajustes > General o Apariencia > Menú principal).
  // Los estados se resuelven en el momento, no al montar: sin internet los
  // botones que lo necesitan se apagan y no abren, y un botón sin terminar
  // conserva su estado aunque además esté sin conexión.
  const items = computed<DockAction[]>(() =>
    orderDock(catalog)
      .filter(
        (item) => (item.id !== 'news' || newsVisible.value) && menuAvailable(item.id),
      )
      .map((item) => {
        const badge = menuStateFor(item.id)
        const offline = menuOfflineFor(item.id)
        if (isAccountButton(item.id)) {
          return {
            ...item,
            badge,
            offline,
            avatar: true,
            label: account.name.value,
            iconSrc: account.avatar.value,
            aria: account.aria.value,
            tip: '',
          }
        }
        return {
          ...item,
          badge,
          offline,
          aria: menuAriaFor(item.id, item.label),
          tip: menuTipFor(item.id, item.label),
        }
      }),
  )

  // Zonas según el orden del usuario: Jugar siempre al centro; cada zona
  // conserva el orden exacto (la versión va donde el usuario la ponga,
  // no clavada en un lateral).
  const playAt = computed<number>(() => items.value.findIndex((item) => item.id === 'play'))

  // Botón principal Jugar (siempre al centro).
  const playItem = computed<DockAction | null>(
    () => items.value.find((item) => item.id === 'play') ?? null,
  )

  // Elementos a la izquierda del Jugar, en el orden del usuario
  // (la versión incluida, en su posición exacta).
  const leftZone = computed<DockAction[]>(() => {
    const ordered = items.value
    const end = playAt.value >= 0 ? playAt.value : ordered.length
    return ordered.slice(0, end).filter((item) => item.id !== 'play')
  })

  // Elementos a la derecha del Jugar, en el orden del usuario
  // (la versión incluida, en su posición exacta).
  const rightZone = computed<DockAction[]>(() => {
    const ordered = items.value
    const start = playAt.value >= 0 ? playAt.value + 1 : ordered.length
    return ordered.slice(start).filter((item) => item.id !== 'play')
  })

  // El Dock se muestra si tiene algo que mostrar.
  const dockVisible = computed<boolean>(() => layout.value.dock.length > 0)

  // Notifica la pulsación al menú principal.
  function onAction(id: string): void {
    emitAction(id)
  }

  return { leftZone, rightZone, playItem, dockVisible, hasSelection, playBusy, playCta, onAction, PlayIcon: Play }
}
