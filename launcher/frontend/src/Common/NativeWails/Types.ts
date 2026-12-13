// Tipos locales del dominio NativeWails (sin backend).
// Antes reexportaban los modelos de @wailsjs: ahora son interfaces propias
// para que la UI compile sin comunicación con Wails ni guardado de datos.
// Identificadores en inglés; sin lógica, solo tipos.
export interface FontShadow {
  color: string
  blur: number
  offsetX: number
  offsetY: number
}

export interface FontSlot {
  type: string
  name: string
  path: string
  sizePx?: number
  shadow?: FontShadow | null
}

export interface BackgroundConfig {
  type: string
  imagePath: string
  videoPath: string
  dynamicImages: string[] | null
  dynamicOrder: string
  dynamicInterval: number
}

export interface AppearanceConfig {
  wave?: boolean | null
  shadows?: boolean | null
  blur?: boolean | null
  animations?: boolean | null
  blurTarget: string
  rounded: string
  borderWidth: number
  borderStyle: string
  borderRadius: number
  animSpeed?: number | null
  uiFont: string
  displayFont: string
  titleSize: number
  textSize: number
  panelOpacity: number
  bgVeil: number
  iconScale: number
  titleShadow?: FontShadow | null
  textShadow?: FontShadow | null
  accent: string
  sidebar: string
  modal: string
  dock: string
  plain: Record<string, string> | null
  notificationPosition: string
  notificationDuration: number
  menuSidebar: string[] | null
  menuDock: string[] | null
  menuHidden: string[] | null
}

export interface MinecraftConfig {
  hardwareEnabled: boolean
  hardwareAcceleration: boolean
  gpuType: string
  gpuPreset: string
  gpuDevice: string
  gpuBackend: string
  androidRenderer: string
  lwjglStack: string
  // Marcador interno: la versión en marcha abre la ventana con SDL3.
  androidSdlMode?: boolean
  gpuShaderCacheDisabled: boolean
  gpuThreading?: boolean | null
  gpuVsyncOff: boolean
  javaMode: string
  javaCustomPath: string
  javaManagedPath: string
  proxyEnabled: boolean
  proxyHost: string
  proxyPort: number
  proxyUser: string
  proxyPass: string
  authVerify: boolean
  windowWidth: number
  windowHeight: number
  fullscreen: boolean
  javaArgs: string
  gameArgs: string
  offlineMode: boolean
  compatMode: boolean
  detailedLogs: boolean
  customAgentEnabled: boolean
  customAgentPath: string
  customAgentArgs: string
  separateGameDir?: boolean | null
}

// GPU detectada por el launcher (selector de Gráficos).
export interface GPUInfo {
  id: string
  name: string
  vendor: string
  driver: string
  type: string
  vramMB: number
  isDefault: boolean
}

export interface Personalization {
  uiScale: number
  background: BackgroundConfig
  backgroundMusic: { enabled: boolean; volume: number }
  fontPrimary: string
  fontSecondary: string
}

export interface LaunchConfig {
  Version: string
  Username: string
  InstanceID: string
  InstanceName: string
  UUID: string
  AccessToken: string
  XUID: string
  ClientID: string
  LauncherName: string
  LauncherVersion: string
  LogDir: string
  Advanced: Record<string, unknown> | null
  Profile: string
}

export interface EngineConfigModel {
  cacheTTLManifest?: string
  cacheTTLAssets?: string
  cacheTTLVersions?: string
  cacheTTLModloader?: string
  cacheTTLJava?: string
  cacheTTLDefault?: string
}
