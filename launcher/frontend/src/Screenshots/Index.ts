// Barrel del dominio Screenshots (panel completo de capturas, no widget).
// Reexporta la vista, la lógica, la galería reutilizable y los tipos del
// dominio (la galería la incrusta el panel de instancias en su pestaña
// de Capturas sin duplicar paginación ni visor).
export { default as ScreenshotsPanel } from './ScreenshotsPanel.vue'
export { useScreenshotsPanel } from './ScreenshotsPanel'
export { default as ShotGallery } from './Components/ShotGallery/ShotGallery.vue'
export { useShotGallery } from './Components/ShotGallery/ShotGallery'
export type { ShotGalleryProps } from './Components/ShotGallery/ShotGallery'
export { default as ScreenshotViewer } from './Components/ScreenshotViewer/ScreenshotViewer.vue'
export { loadShotImage } from './Shots'
export type { ScreenshotItem, ScreenshotsSort, ScreenshotsState } from './Types'