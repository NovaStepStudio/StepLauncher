// Barrel del dominio NativeWails.
// Único punto de acceso al código nativo para toda la app.
export { tryNative } from './Calls'
export * from './Config'
export * from './Directory'
export * from './Appearance'
export * from './Dialogs'
export * from './Download'
export * from './Music'
export * from './Account'
export * from './Game'
export * from './GameRestart'
export * from './Java'
export * from './Instance'
export * from './Screenshots'
export * from './System'
export * from './Mojang'
export { Events } from './Runtime'
export { onTrayEvent } from './Tray'
export type { TrayEvent, TrayEventName } from './Tray'
export {
  CONTENT_KIND_LABELS,
  copyInstalledContent,
  deleteInstalledContent,
  getContentIcon,
  getContentIconData,
  installModContent,
  installModpack,
  listInstalledContent,
  moveInstalledContent,
  revealInstalledContent,
  saveModInfo,
  setInstalledContentEnabled,
} from './Mods'
export type {
  InstalledContent,
  ModrinthInstallResult,
  ModrinthInstallRequest,
  ModsDestination,
} from './Mods'
export type {
  AppearanceConfig,
  BackgroundConfig,
  EngineConfigModel,
  FontShadow,
  FontSlot,
  LaunchConfig,
  MinecraftConfig,
  GPUInfo,
  Personalization,
} from './Types'
