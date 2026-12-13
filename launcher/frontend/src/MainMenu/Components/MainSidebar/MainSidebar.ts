// Lógica del Sidebar principal (solo interfaz, sin backend).
// Expone los elementos; el .vue solo los cablea. Sin estado activo persistente.
// El botón de versión es vivo: enseña lo elegido (perfil o versión directa)
// con su icono, igual que en el Dock. El de cuenta enseña el avatar y el
// nombre del jugador, y vive donde el usuario lo haya dejado (rail o dock).
import { computed } from 'vue'
import type { SidebarItem } from '../../Types'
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
import { useAccountMenuItem } from '../../AccountItem'
import { useVersionSelector } from '../VersionSelector/VersionSelector'

// Crea el estado del Sidebar. Recibe el emisor ya cableado desde el .vue.
export function useMainSidebar(emitSelect: (id: string) => void) {
  const { orderSidebar } = useMenuLayout()
  const { version, sub, selectorIcon } = useVersionSelector()
  const account = useAccountMenuItem()

  // Catálogo completo (el layout decide cuáles y en qué orden se ven).
  const catalog: SidebarItem[] = Object.entries(MENU_REGISTRY).map(([id, entry]) => ({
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
  // El botón de noticias se oculta con su interruptor, igual que en el Dock.
  // El de versión lleva etiqueta e icono vivos (lo elegido ahora mismo), y el
  // de cuenta el avatar y el nombre del jugador.
  // Los estados se resuelven en el momento, no al montar: sin internet los
  // botones que lo necesitan se apagan y no abren, y un botón sin terminar
  // (Mods) conserva su estado aunque además esté sin conexión.
  const items = computed<SidebarItem[]>(() =>
    orderSidebar(catalog)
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
        if (item.id !== 'version') {
          return {
            ...item,
            badge,
            offline,
            aria: menuAriaFor(item.id, item.label),
            tip: menuTipFor(item.id, item.label),
          }
        }
        const live = version.value.trim() !== '' && sub.value.trim() !== ''
          ? `${version.value} · ${sub.value}`
          : (version.value.trim() !== '' ? version.value : item.label)
        return { ...item, label: live, iconSrc: selectorIcon.value, badge, offline, aria: live }
      }),
  )

  // Notifica la selección al menú principal.
  function onSelect(id: string): void {
    emitSelect(id)
  }

  return { items, onSelect }
}