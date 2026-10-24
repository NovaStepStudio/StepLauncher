// Barrel del dominio Downloads.
// Reexporta la vista, los tipos y los ayudantes del dominio.
export { default as DownloadsPanel } from './Downloads.vue'
export type {
  DownloadsView,
  DownloadVersion,
  LoaderAvailability,
  MockDownload,
  MockDownloadState,
  MockLoaderInstall,
  MockSectionProgress,
  MockFileProgress,
  ModLoaderOption,
  PlayState,
} from './Types'
export { LOADER_OPTIONS, clearDownloadTarget, displayPercent, estimateMb, etaText, formatMb, playLabel, playVersion, sectionLabel, setDownloadTarget, stateLabel, typeLabel, useActiveDownload, useDownloads, usePlayStatus, versionMeta } from './Downloads'
export {
  FALLBACK_LOADER_VERSIONS,
  FALLBACK_VERSIONS,
  loadLoaderVersions,
  loadManifestVersions,
  loadVersionDetail,
  neoForgeMcVersion,
  type CatalogStatus,
  type VersionDetail,
} from './Versions'
