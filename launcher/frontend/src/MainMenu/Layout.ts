// Layout personalizable del menú principal.
// Define qué botones van en el Sidebar y en el Dock, y en qué orden.
// Registro único de botones (etiqueta + icono) para renderizar cualquier zona.
// El orden vive en la tienda de Apariencia (menuSidebar/menuDock) y persiste
// en launcher_config.json: cada movimiento se guarda al toque.
//
// Reglas de oro del layout:
//   1. Un botón vive en UNA sola barra como máximo (nada de duplicados).
//   2. Mods no hace nada todavía, así que de fábrica no sale en ninguna barra.
//   3. El acceso a cuentas está en un sitio solo: o la tarjeta de cuenta
//      (Apariencia > Menú principal) o el botón "Cuenta" del menú, nunca los dos.
import { computed } from 'vue'
import { commitAppearance, useAppearance } from '@/Common/Composables/Appearance'
import { isOffline } from '@/Common/Composables/Connectivity'
import { badgeDescription } from '@/Common/Components/Ui/Index'
import Boxes from '@animated-color-icons/lucide-vue/Boxes.vue'
import LayoutGrid from '@animated-color-icons/lucide-vue/LayoutGrid.vue'
import Puzzle from '@animated-color-icons/lucide-vue/Puzzle.vue'
import Image from '@animated-color-icons/lucide-vue/Image.vue'
import ScrollText from '@animated-color-icons/lucide-vue/ScrollText.vue'
import Newspaper from '@animated-color-icons/lucide-vue/Newspaper.vue'
import Settings from '@animated-color-icons/lucide-vue/Settings.vue'
import Play from '@animated-color-icons/lucide-vue/Play.vue'
import Package from '@animated-color-icons/lucide-vue/Package.vue'
import Download from '@animated-color-icons/lucide-vue/Download.vue'
import User from '@animated-color-icons/lucide-vue/User.vue'
import type { AnimatedIcon, MenuBadge } from './Types'
import type { MenuLayout } from './Types'

// Zona del menú (las dos barras del launcher).
export type MenuZone = 'sidebar' | 'dock'

// Entrada del registro: etiqueta + icono de un botón del menú.
export interface MenuEntry {
  label: string
  icon: AnimatedIcon
  // Estado fijo del botón (vacío = ninguno): "soon" (pronto) o "beta".
  // Vacío en la mayoría (Mods ya no lo lleva).
  badge?: MenuBadge
  // El botón necesita internet para funcionar: sin red lleva el estado
  // "sin conexión" (aunque tenga otro estado fijo).
  needsNet?: boolean
  // El botón es la cuenta del jugador: en vez de icono pinta el avatar, y solo
  // existe uno (es la única entrada así, jamás se duplica).
  account?: boolean
}

// Registro único de todos los botones (vale para sidebar, dock y personalización).
export const MENU_REGISTRY: Record<string, MenuEntry> = {
  instances: { label: 'Instancias', icon: LayoutGrid },
  mods: { label: 'Mods', icon: Puzzle, needsNet: true },
  modmanager: { label: 'Mods instalados', icon: Boxes },
  screenshots: { label: 'Capturas', icon: Image },
  logs: { label: 'Registros', icon: ScrollText },
  settings: { label: 'Ajustes', icon: Settings },
  account: { label: 'Cuenta', icon: User, account: true },
  play: { label: 'Jugar', icon: Play },
  version: { label: 'Versión', icon: Package },
  downloads: { label: 'Descargas', icon: Download, needsNet: true },
  news: { label: 'Noticias', icon: Newspaper, needsNet: true },
}

// Estado propio del botón (Coming Soon / Beta; vacío = ninguno). No depende de
// la conexión: dice lo que el botón es (p. ej. Mods, que aún no está hecho).
export function menuStateFor(id: string): MenuBadge {
  return MENU_REGISTRY[id]?.badge ?? ''
}

// Si el botón necesita internet y ahora mismo no la hay. Va aparte del estado
// propio: un botón puede estar sin terminar Y además sin conexión (y entonces
// no abre: se avisa con el icono y el botón queda apagado).
export function menuOfflineFor(id: string): boolean {
  return MENU_REGISTRY[id]?.needsNet === true && isOffline.value
}

// Estados de un botón, en texto y en orden (primero el propio, luego la red).
function menuStatesFor(id: string): string[] {
  const parts: string[] = []
  const state = menuStateFor(id)
  if (state !== '') {
    parts.push(badgeDescription(state))
  }
  if (menuOfflineFor(id)) {
    parts.push(badgeDescription('offline'))
  }
  return parts
}

// Nombre accesible de un botón con su estado ("Mods (Pronto, Sin conexión)"):
// el texto del badge no se lee solo dentro del botón, así que va en el nombre.
export function menuAriaFor(id: string, label: string): string {
  const parts = menuStatesFor(id)
  return parts.length === 0 ? label : `${label} (${parts.join(', ')})`
}

// Texto del tooltip de un botón: su nombre y, si no abre por falta de internet,
// el porqué (vacío si no hay nada que añadir).
export function menuTipFor(id: string, label: string): string {
  return menuOfflineFor(id) ? `${label} · Sin conexión` : ''
}

// Si el botón es la cuenta del jugador (pinta avatar en vez de icono).
export function isAccountButton(id: string): boolean {
  return MENU_REGISTRY[id]?.account === true
}

// Si la tarjeta de cuenta está apagada, el acceso a cuentas vive en el botón
// del menú. Con la tarjeta puesta, el botón no existe (nunca están los dos).
export function isAccountInMenu(): boolean {
  return !useAppearance().accountCard.value
}

// Barra lateral de fábrica: rail de iconos a la izquierda (el botón de cuenta
// entra aquí si la tarjeta está apagada).
export const sidebarCatalog: string[] = [
  'instances',
  'mods',
  'modmanager',
  'screenshots',
  'logs',
  'settings',
  'account',
]
// Barra de lanzamiento de fábrica: abajo, con el Jugar en el centro.
export const dockCatalog: string[] = ['play', 'version', 'downloads', 'news']

// Botones ocultos de fábrica: ya no hay ninguno pendiente (Mods tiene panel).
const defaultHidden: string[] = []

// Botones que no se pueden ocultar (siempre están en alguna barra). Se pueden
// mover de una barra a otra, pero nunca desaparecer del menú.
export const lockedItems: string[] = ['settings']

// Devuelve una lista sin un id (nunca muta la original: son refs de Apariencia).
function without(list: string[], id: string): string[] {
  return list.filter((entry) => entry !== id)
}

// Orden visible de una barra. Sana lo guardado (ids válidos, sin repetidos, sin
// lo que esté en la otra barra ni oculto) y detrás añade las novedades de
// fábrica: los botones nuevos de una versión futura, que aparecen solos al
// final sin resucitar ninguno escondido.
function zoneOrder(
  saved: string[],
  zoneCatalogIds: string[],
  otherSaved: string[],
  hidden: string[],
  valid: string[],
): string[] {
  const seen = new Set<string>()
  const order: string[] = []
  for (const id of saved) {
    if (!valid.includes(id) || seen.has(id) || hidden.includes(id) || otherSaved.includes(id)) {
      continue
    }
    seen.add(id)
    order.push(id)
  }
  for (const id of zoneCatalogIds) {
    if (!valid.includes(id) || seen.has(id) || hidden.includes(id) || otherSaved.includes(id)) {
      continue
    }
    seen.add(id)
    order.push(id)
  }
  return order
}

// Expone el layout y los helpers de orden para Sidebar, Dock y el editor.
export function useMenuLayout() {
  const appearance = useAppearance()

  // Botones que existen ahora mismo. El de cuenta solo cuenta con la tarjeta
  // apagada: si la tarjeta está puesta, el acceso a cuentas ya está en ella.
  const catalog = computed<string[]>(() => {
    const base = [...sidebarCatalog, ...dockCatalog]
    return appearance.accountCard.value ? base.filter((id) => id !== 'account') : base
  })

  // Botones ocultos de verdad: los fijos no se esconden aunque una config vieja
  // los metiera en esa lista, y el de cuenta tampoco si es el acceso actual.
  const hidden = computed<string[]>(() => {
    const saved = appearance.menuHidden.value
      .filter((id) => catalog.value.includes(id))
      .filter((id) => id !== 'mods')
      .filter((id) => !lockedItems.includes(id) && !(id === 'account' && isAccountInMenu()))
    // Los ocultos de fábrica solo cuentan si el usuario no colocó el botón en
    // ninguna barra guardada (si lo movió, ya está donde quiso).
    const placed = [...appearance.menuSidebar.value, ...appearance.menuDock.value]
    const out = [...saved]
    for (const id of defaultHidden) {
      if (catalog.value.includes(id) && !placed.includes(id) && !out.includes(id)) {
        out.push(id)
      }
    }
    return out
  })

  // Un id no puede estar en las dos barras: si una config vieja lo dejó
  // duplicado, el sidebar lo conserva y el dock lo suelta al recomponer.
  const dockSaved = computed<string[]>(() =>
    appearance.menuDock.value.filter((id) => !appearance.menuSidebar.value.includes(id)),
  )

  // Foto validada del orden (lo que pintan Sidebar, Dock y el editor).
  const layout = computed<MenuLayout>(() => ({
    sidebar: zoneOrder(
      appearance.menuSidebar.value,
      sidebarCatalog,
      dockSaved.value,
      hidden.value,
      catalog.value,
    ),
    dock: zoneOrder(
      dockSaved.value,
      dockCatalog,
      appearance.menuSidebar.value,
      hidden.value,
      catalog.value,
    ),
  }))

  // Guarda el layout ya saneado (de ahí que nunca haya duplicados). Se guarda
  // al toque, sin retardos.
  function commitZones(sidebar: string[], dock: string[]): void {
    appearance.menuSidebar.value = [...sidebar]
    appearance.menuDock.value = [...dock]
    commitAppearance()
  }

  // Mueve un botón a una barra y posición. Vale dentro de la misma y entre
  // barras (en el menú cualquiera vale en cualquiera): sale de donde estuviera
  // y entra en la otra, nunca en las dos.
  function moveItem(zone: MenuZone, id: string, toIndex: number | null): void {
    // Lo que no existe ahora (ids inventados, o la cuenta con la tarjeta puesta)
    // nunca viaja: rompería el saneado del backend.
    if (!catalog.value.includes(id)) {
      return
    }
    const sidebar = without(layout.value.sidebar, id)
    const dock = without(layout.value.dock, id)
    const target = zone === 'sidebar' ? sidebar : dock
    const at = Math.max(0, Math.min(toIndex ?? target.length, target.length))
    target.splice(at, 0, id)
    commitZones(sidebar, dock)
  }

  // Muestra u oculta un botón (los fijos no se ocultan). Al ocultarlo sale de
  // su barra y se anota; al volver se repone en la barra indicada, en su sitio
  // de fábrica. Se guarda al toque.
  function setItemVisible(zone: MenuZone, id: string, visible: boolean): void {
    if (!catalog.value.includes(id)) {
      return
    }
    if (!visible && (lockedItems.includes(id) || (id === 'account' && isAccountInMenu()))) {
      return
    }
    const sidebar = without(layout.value.sidebar, id)
    const dock = without(layout.value.dock, id)
    const hiddenList = without(appearance.menuHidden.value, id)
    if (visible) {
      const target = zone === 'sidebar' ? sidebar : dock
      const zoneCatalogIds = zone === 'sidebar' ? sidebarCatalog : dockCatalog
      // Vuelve a su sitio de fábrica si es de esa barra; si no, al final.
      const at = zoneCatalogIds.indexOf(id)
      target.splice(at >= 0 ? at : target.length, 0, id)
    } else {
      hiddenList.push(id)
    }
    appearance.menuHidden.value = hiddenList
    commitZones(sidebar, dock)
  }

  // Devuelve el menú a su orden por defecto (también se guarda al toque):
  // cada botón en su barra de fábrica y con los ocultos de fábrica (Mods fuera).
  function resetLayout(): void {
    appearance.menuHidden.value = [...defaultHidden]
    commitZones(
      sidebarCatalog.filter((id) => !defaultHidden.includes(id) && id !== 'account'),
      [...dockCatalog],
    )
  }

  // Ordena y filtra una lista completa según el orden configurado.
  function orderItems<T extends { id: string }>(all: T[], order: string[]): T[] {
    const byId = new Map(all.map((item) => [item.id, item]))
    const ordered: T[] = []
    for (const id of order) {
      const item = byId.get(id)
      if (item !== undefined) {
        ordered.push(item)
      }
    }
    return ordered
  }

  // Elementos del Sidebar en el orden del usuario.
  function orderSidebar<T extends { id: string }>(all: T[]): T[] {
    return orderItems(all, layout.value.sidebar)
  }

  // Acciones del Dock en el orden del usuario.
  function orderDock<T extends { id: string }>(all: T[]): T[] {
    return orderItems(all, layout.value.dock)
  }

  return {
    layout,
    catalog,
    menuHidden: hidden,
    orderSidebar,
    orderDock,
    moveItem,
    setItemVisible,
    resetLayout,
  }
}
