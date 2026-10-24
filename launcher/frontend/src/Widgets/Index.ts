// Barrel del dominio Widgets.
// Reexporta todos los widgets para importaciones cortas.
export { default as SpecialNewsCard } from './Components/SpecialNewsCard/SpecialNewsCard.vue'
export { useSpecialNewsCard } from './Components/SpecialNewsCard/SpecialNewsCard'
export { default as DownloadWidget } from './Components/DownloadWidget/DownloadWidget.vue'
export { useDownloadWidget } from './Components/DownloadWidget/DownloadWidget'
export { ensureNewsVisibilityLoaded, isNewsVisible, newsVisible, setNewsVisible } from './NewsVisibility'
export type {
  MojangImage,
  MojangNewsEntry,
  MojangNewsFeed,
  SpecialNews,
  SpecialNewsState,
} from './Types'
