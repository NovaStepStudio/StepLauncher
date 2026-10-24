// Barrel del dominio NativeWails.
// Único punto de acceso al código nativo para toda la app.
export { tryNative } from './Calls'
export * from './Config'
export * from './Appearance'
export * from './Dialogs'
export * from './Download'
export * from './Music'
export * from './Account'
export * from './Game'
export * from './Instance'
export * from './Screenshots'
export * from './System'
export * from './Mojang'
export { Events } from './Runtime'
export type {
  AppearanceConfig,
  BackgroundConfig,
  EngineConfigModel,
  FontShadow,
  FontSlot,
  LaunchConfig,
  MinecraftConfig,
  Personalization,
} from './Types'
