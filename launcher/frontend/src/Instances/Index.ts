// Barrel del dominio Instancias (panel completo, no widget).
// Reexporta la vista, la lógica, los tipos y las piezas que se reutilizan
// desde otros dominios (la tarjeta de instancia vive aquí porque solo la
// lista la usa, pero se exporta para no duplicarla).
export { default as InstancesPanel } from './InstancesPanel.vue'
export { useInstancesPanel, INSTANCES_SORT_OPTIONS } from './InstancesPanel'
export { default as InstanceCard } from './Components/InstanceCard/InstanceCard.vue'
export { useInstanceCard, type InstanceCardProps } from './Components/InstanceCard/InstanceCard'
export { default as InstanceHero } from './Components/InstanceHero/InstanceHero.vue'
export { useInstanceHero, type InstanceHeroProps } from './Components/InstanceHero/InstanceHero'
export { default as InstanceDetail } from './Components/InstanceDetail/InstanceDetail.vue'
export { useInstanceDetail, type InstanceDetailProps } from './Components/InstanceDetail/InstanceDetail'
export { default as InstanceForm } from './Components/InstanceForm/InstanceForm.vue'
export { useInstanceForm } from './Components/InstanceForm/InstanceForm'
export { default as InstanceLaunch } from './Components/InstanceLaunch/InstanceLaunch.vue'
export { useInstanceLaunch, type InstanceLaunchProps } from './Components/InstanceLaunch/InstanceLaunch'
export { default as InstanceMods } from './Components/InstanceMods/InstanceMods.vue'
export { useInstanceMods, type InstanceModsProps } from './Components/InstanceMods/InstanceMods'
export { default as InstanceMore } from './Components/InstanceMore/InstanceMore.vue'
export { useInstanceMore, type InstanceMoreProps } from './Components/InstanceMore/InstanceMore'
export { default as InstanceOverview } from './Components/InstanceOverview/InstanceOverview.vue'
export { useInstanceOverview, type InstanceOverviewProps } from './Components/InstanceOverview/InstanceOverview'
export { default as InstanceVersions } from './Components/InstanceVersions/InstanceVersions.vue'
export { useInstanceVersions, type InstanceVersionsProps } from './Components/InstanceVersions/InstanceVersions'
export { formatBackendDate, formatBytesMb, formatPlayTime, formatRelativeDate } from './Format'
export type {
  InstanceDetailTab,
  InstanceIdentityDraft,
  InstanceLaunchFields,
  InstancesLayout,
  InstancesSort,
  InstancesState,
  InstancesView,
} from './Types'