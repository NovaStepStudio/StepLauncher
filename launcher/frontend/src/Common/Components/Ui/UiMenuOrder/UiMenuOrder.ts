// Lógica del editor de orden del menú (Ajustes > Apariencia > Orden del menú).
// Dos barras (lateral y de lanzamiento) y un botón por fila: cualquiera puede
// estar en cualquiera, pero solo en una (lo garantiza el layout). Se puede
// reordenar con las flechas o arrastrando, mover a la otra barra con las
// flechas laterales y ocultar con el ojo.
import { computed, ref } from 'vue'
import ChevronUp from '@animated-color-icons/lucide-vue/ChevronUp.vue'
import ChevronDown from '@animated-color-icons/lucide-vue/ChevronDown.vue'
import ArrowRight from '@animated-color-icons/lucide-vue/ArrowRight.vue'
import ArrowLeft from '@animated-color-icons/lucide-vue/ArrowLeft.vue'
import Eye from '@animated-color-icons/lucide-vue/Eye.vue'
import EyeOff from '@animated-color-icons/lucide-vue/EyeOff.vue'
import type { MenuBadge } from '@/MainMenu/Types'
import {
  MENU_REGISTRY,
  dockCatalog,
  lockedItems,
  menuStateFor,
  sidebarCatalog,
  useMenuLayout,
} from '@/MainMenu/Layout'

// Zona de una fila del editor.
export type MenuRowZone = 'sidebar' | 'dock'

// Fila ordenable de una barra (visible u oculta).
export interface MenuRow {
  id: string
  label: string
  visible: boolean
  locked: boolean
  // Estado del botón (Coming Soon / Beta; vacío = ninguno).
  badge: MenuBadge
  // Barra a la que se puede mover (la contraria).
  otherZone: MenuRowZone
  // Nombre de esta barra y de la contraria, para los textos de los botones.
  zoneLabel: string
  otherLabel: string
}

// Nombre legible de cada barra (los botones de mover lo dicen).
const ZONE_LABELS: Record<MenuRowZone, string> = {
  sidebar: 'la barra lateral',
  dock: 'la barra de lanzamiento',
}

// Crea el estado del editor de orden del menú.
export function useUiMenuOrder() {
  const { layout, menuHidden, moveItem, setItemVisible, resetLayout } = useMenuLayout()

  // Botón arrastrado (zona + id) o nada.
  const dragPayload = ref<{ zone: MenuRowZone; id: string } | null>(null)

  // Rellena una fila con sus textos y el estado del botón.
  function toRow(zone: MenuRowZone, id: string, visible: boolean): MenuRow {
    const otherZone: MenuRowZone = zone === 'sidebar' ? 'dock' : 'sidebar'
    return {
      id,
      label: MENU_REGISTRY[id]?.label ?? id,
      visible,
      locked: lockedItems.includes(id),
      badge: menuStateFor(id),
      otherZone,
      zoneLabel: ZONE_LABELS[zone],
      otherLabel: ZONE_LABELS[otherZone],
    }
  }

  // Filas de una barra: las visibles en su orden y, detrás, las ocultas de su
  // catálogo de fábrica (una fila oculta se puede recuperar desde aquí).
  function rowsFor(zone: MenuRowZone): MenuRow[] {
    const ids = zone === 'sidebar' ? layout.value.sidebar : layout.value.dock
    const catalog = zone === 'sidebar' ? sidebarCatalog : dockCatalog
    const visible = ids.map((id) => toRow(zone, id, true))
    const hidden = catalog
      .filter((id) => menuHidden.value.includes(id) && !ids.includes(id))
      .map((id) => toRow(zone, id, false))
    return [...visible, ...hidden]
  }

  // Filas de la barra lateral.
  const sidebarRows = computed<MenuRow[]>(() => rowsFor('sidebar'))

  // Filas de la barra de lanzamiento.
  const dockRows = computed<MenuRow[]>(() => rowsFor('dock'))

  // Índice visible de una fila dentro de su barra.
  function visibleIndex(zone: MenuRowZone, id: string): number {
    const ids = zone === 'sidebar' ? layout.value.sidebar : layout.value.dock
    return ids.indexOf(id)
  }

  // Si una fila es la primera de su barra (la flecha ↑ ya no hace nada).
  function isFirst(zone: MenuRowZone, id: string): boolean {
    return visibleIndex(zone, id) <= 0
  }

  // Si una fila es la última de su barra (la flecha ↓ ya no hace nada).
  function isLast(zone: MenuRowZone, id: string): boolean {
    const ids = zone === 'sidebar' ? layout.value.sidebar : layout.value.dock
    const at = visibleIndex(zone, id)
    return at < 0 || at >= ids.length - 1
  }

  // Sube un botón dentro de su barra.
  function moveRowUp(zone: MenuRowZone, id: string): void {
    const at = visibleIndex(zone, id)
    if (at > 0) {
      moveItem(zone, id, at - 1)
    }
  }

  // Baja un botón dentro de su barra.
  function moveRowDown(zone: MenuRowZone, id: string): void {
    const at = visibleIndex(zone, id)
    const total = zone === 'sidebar' ? layout.value.sidebar.length : layout.value.dock.length
    if (at >= 0 && at < total - 1) {
      moveItem(zone, id, at + 1)
    }
  }

  // Manda un botón a la otra barra (al final: allí ya se reordena). Con eso el
  // botón sale de esta barra y no puede quedar en las dos.
  function moveToOtherZone(row: MenuRow): void {
    moveItem(row.otherZone, row.id, null)
  }

  // Empieza a arrastrar un botón.
  function onDragStart(zone: MenuRowZone, id: string, event: DragEvent): void {
    dragPayload.value = { zone, id }
    if (event.dataTransfer !== null) {
      event.dataTransfer.effectAllowed = 'move'
      event.dataTransfer.setData('text/plain', `${zone}:${id}`)
    }
  }

  // Permite soltar encima.
  function onDragOver(event: DragEvent): void {
    event.preventDefault()
    if (event.dataTransfer !== null) {
      event.dataTransfer.dropEffect = 'move'
    }
  }

  // Suelta un botón antes de otro (o al final). Vale dentro de una barra y
  // entre las dos.
  function onDrop(zone: MenuRowZone, beforeId: string | null, event: DragEvent): void {
    event.preventDefault()
    const payload = dragPayload.value
    dragPayload.value = null
    if (payload === null || payload.id === beforeId) {
      return
    }
    const ids = zone === 'sidebar' ? layout.value.sidebar : layout.value.dock
    // Sin fila de destino: al final de la barra.
    moveItem(zone, payload.id, beforeId !== null ? ids.indexOf(beforeId) : null)
  }

  // Termina el arrastre sin soltar.
  function onDragEnd(): void {
    dragPayload.value = null
  }

  // Muestra u oculta un botón de la barra donde se ve la fila (los fijos no se
  // ocultan). Al recuperarlo vuelve a esa misma barra, en su sitio de fábrica.
  function toggleVisible(zone: MenuRowZone, row: MenuRow): void {
    setItemVisible(zone, row.id, !row.visible)
  }

  // Marca la fila que se está arrastrando.
  function isDragging(zone: MenuRowZone, id: string): boolean {
    return dragPayload.value?.zone === zone && dragPayload.value.id === id
  }

  return {
    sidebarRows,
    dockRows,
    moveRowUp,
    moveRowDown,
    moveToOtherZone,
    onDragStart,
    onDragOver,
    onDrop,
    onDragEnd,
    toggleVisible,
    isDragging,
    isFirst,
    isLast,
    resetLayout,
    UpIcon: ChevronUp,
    DownIcon: ChevronDown,
    MoveIcon: ArrowRight,
    BackIcon: ArrowLeft,
    ShowIcon: Eye,
    HideIcon: EyeOff,
  }
}