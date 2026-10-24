// Barrel del dominio MainMenu.
// Reexporta la vista, los tipos, el layout y los componentes para importaciones cortas.
export { default as MainMenu } from './MainMenu.vue'
export type { SidebarItem, DockAction, MenuLayout } from './Types'
export { useMenuLayout, MENU_REGISTRY, sidebarCatalog, dockCatalog, lockedItems } from './Layout'
export { default as MainSidebar } from './Components/MainSidebar/MainSidebar.vue'
export { default as MainDock } from './Components/MainDock/MainDock.vue'
export { default as UserCard } from './Components/UserCard/UserCard.vue'
export { default as VersionSelector } from './Components/VersionSelector/VersionSelector.vue'
