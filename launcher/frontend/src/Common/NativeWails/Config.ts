// Puente de configuración con el backend Go (launcher_config.json).
// Todo acceso a @wailsjs de configuración vive aquí: el resto de la app
// importa desde @/Common/NativeWails/Index. Sin backend cada llamada cae
// a su respaldo para que los Ajustes sigan abriendo en el navegador.
// Identificadores en inglés; comentarios en español.
import * as ConfigBindings from '@wailsjs/internal/App/Services/configservice'
import type { Config } from '@wailsjs/internal/Config/models'
import type { MinecraftConfig } from '@wailsjs/internal/Config/v1/models'
import { tryNative } from './Calls'
import type { GPUInfo } from './Types'

// Tipos del backend que el dominio reexporta sin importar @wailsjs fuera.
export type { Config } from '@wailsjs/internal/Config/models'
export type { MinecraftConfig } from '@wailsjs/internal/Config/v1/models'

// Config completa (nulo sin backend).
export function getConfig(): Promise<Config | null> {
  return tryNative(() => ConfigBindings.GetConfig(), null)
}

// Config del juego (nulo sin backend).
export function getMinecraftConfig(): Promise<MinecraftConfig | null> {
  return tryNative(() => ConfigBindings.GetMinecraftConfig(), null)
}

// Las guardas se encadenan en orden de llegada: cada Update lee la config
// actual y la reescribe completa, así que dos guardas a la vez partirían de
// la misma foto y la segunda pisaría los campos de la primera. La cadena no
// se rompe nunca (los fallos se tragan al avanzar).
let updateTail: Promise<unknown> = Promise.resolve()

// Guarda la config del juego mezclada con la actual (false sin backend).
// androidSdlMode se añade aquí hasta que Wails regenere los modelos: solo lo
// consume el backend para escribir el marcador del puente SDL3 antes de
// mostrar la Surface.
export function updateMinecraftConfig(
  patch: Partial<MinecraftConfig> & { androidSdlMode?: boolean },
): Promise<boolean> {
  const run = updateTail.then(() =>
    tryNative(
      async () => {
        const current = await ConfigBindings.GetMinecraftConfig()
        if (current === null) {
          return false
        }
        await ConfigBindings.UpdateMinecraftConfig({ ...current, ...patch })
        return true
      },
      false,
    ),
  )
  updateTail = run.catch(() => undefined)
  return run
}

// RAM total del equipo (8 sin backend).
export function totalRamGB(): Promise<number> {
  return tryNative(() => ConfigBindings.TotalRAMGB(), 8)
}

// Java instalados detectados (vacío sin backend).
export async function detectJavaInstallations(): Promise<string[]> {
  const found = await tryNative<string[] | null>(() => ConfigBindings.DetectJavaInstallations(), null)
  return found ?? []
}

// GPU detectadas en el equipo (lista con la opción automática sin backend).
export async function detectGPUs(): Promise<GPUInfo[]> {
  const found = await tryNative<GPUInfo[] | null>(() => ConfigBindings.DetectGPUs(), null)
  return found ?? []
}

// Aplica un preset de red (mala/normal/buena). Sin backend no hace nada.
export function applyDownloadPreset(level: string): Promise<boolean> {
  return tryNative(
    async () => {
      await ConfigBindings.ApplyDownloadPreset(level)
      return true
    },
    false,
  )
}

// Guarda el proxy completo de una vez (false sin backend).
export function setProxyAll(
  enabled: boolean,
  host: string,
  port: number,
  user: string,
  pass: string,
): Promise<boolean> {
  return tryNative(
    async () => {
      await ConfigBindings.SetProxy(enabled, host, port, user, pass)
      return true
    },
    false,
  )
}

// javaMode de la UI (auto/system/mojang/manual) → valor del backend
// (official/system/custom; auto se guarda tal cual y el motor lo resuelve).
export function javaModeToBackend(uiMode: string): string {
  if (uiMode === 'mojang') {
    return 'official'
  }
  if (uiMode === 'manual') {
    return 'custom'
  }
  if (uiMode === 'system') {
    return 'system'
  }
  if (uiMode === 'managed') {
    return 'managed'
  }
  return uiMode
}

// Valor del backend → modo de la UI (lo desconocido cae en automático).
export function javaModeToUI(backendMode: string): string {
  if (backendMode === 'official' || backendMode === 'mojang') {
    return 'mojang'
  }
  if (backendMode === 'custom' || backendMode === 'manual') {
    return 'manual'
  }
  if (backendMode === 'system') {
    return 'system'
  }
  if (backendMode === 'managed') {
    return 'managed'
  }
  return 'auto'
}

// Interruptores y números con setter propio (false sin backend).
function setFlag(
  call: () => Promise<unknown>,
): Promise<boolean> {
  return tryNative(
    async () => {
      await call()
      return true
    },
    false,
  )
}

// Minimizar a la bandeja al cerrar.
export function setTrayOnClose(value: boolean): Promise<boolean> {
  return setFlag(() => ConfigBindings.SetTrayOnClose(value))
}

// Avisar por el sistema cuando termina de instalarse una versión o instancia
// (Ajustes > General > Notificaciones).
export function setNotifyInstall(value: boolean): Promise<boolean> {
  return setFlag(() => ConfigBindings.SetNotifyInstall(value))
}

// Avisar por el sistema al lanzar Minecraft (Ajustes > General > Notificaciones).
export function setNotifyLaunch(value: boolean): Promise<boolean> {
  return setFlag(() => ConfigBindings.SetNotifyLaunch(value))
}

// Validar la cuenta al iniciar sesión.
export function setAuthVerify(value: boolean): Promise<boolean> {
  return setFlag(() => ConfigBindings.SetAuthVerify(value))
}

// Memoria máxima del juego (GB).
export function setMaxRAM(gb: number): Promise<boolean> {
  return setFlag(() => ConfigBindings.SetMaxRAM(gb))
}

// Velocidad máxima y mínima (Mbps).
export function setMaxMbps(mbps: number): Promise<boolean> {
  return setFlag(() => ConfigBindings.SetMaxMbps(mbps))
}

// Velocidad mínima (Mbps).
export function setMinMbps(mbps: number): Promise<boolean> {
  return setFlag(() => ConfigBindings.SetMinMbps(mbps))
}

// Descargas en paralelo.
export function setConcurrentDownloads(count: number): Promise<boolean> {
  return setFlag(() => ConfigBindings.SetConcurrentDownloads(count))
}

// Java oficial de Mojang con cada versión.
export function setDownloadJavaRuntime(value: boolean): Promise<boolean> {
  return setFlag(() => ConfigBindings.SetDownloadJavaRuntime(value))
}

// Reintentos por archivo.
export function setMaxRetries(count: number): Promise<boolean> {
  return setFlag(() => ConfigBindings.SetMaxRetries(count))
}

// Reintentos por bloqueo.
export function setMaxStallRetries(count: number): Promise<boolean> {
  return setFlag(() => ConfigBindings.SetMaxStallRetries(count))
}

// Espera sin avance, en segundos (el backend guarda milisegundos).
export function setStallTimeoutSeconds(seconds: number): Promise<boolean> {
  return setFlag(() => ConfigBindings.SetStallTimeoutMs(Math.round(seconds * 1000)))
}

// Omitir verificación por archivo.
export function setSkipVerify(value: boolean): Promise<boolean> {
  return setFlag(() => ConfigBindings.SetSkipVerify(value))
}

// Verificar cada descarga (SHA1 + reparación).
export function setVerifyIntegrity(value: boolean): Promise<boolean> {
  return setFlag(() => ConfigBindings.SetVerifyIntegrity(value))
}

// Verificar archivos antes de jugar.
export function setVerifyBeforeLaunch(value: boolean): Promise<boolean> {
  return setFlag(() => ConfigBindings.SetVerifyBeforeLaunch(value))
}

// Carpeta «game» separada.
export function setSeparateGameDir(value: boolean): Promise<boolean> {
  return setFlag(() => ConfigBindings.SetSeparateGameDir(value))
}

// Omitir verificación (valor efectivo que usa el motor).
export function getSkipVerify(): Promise<boolean> {
  return tryNative(() => ConfigBindings.GetSkipVerify(), true)
}

// Caducidad de la caché por categoría (formato de duración de Go: "24h").
// Se guardan los cinco a la vez porque el backend los aplica juntos.
export function setCacheTTLs(
  manifest: string,
  assets: string,
  versions: string,
  modloader: string,
  java: string,
): Promise<boolean> {
  return setFlag(() => ConfigBindings.SetCacheTTLs(manifest, assets, versions, modloader, java))
}

// Elimina toda la caché del launcher (nº de entradas borradas).
export function clearAllCache(): Promise<number> {
  return tryNative(() => ConfigBindings.ClearAllCache(), 0)
}

// Borra una categoría de caché concreta (nº de entradas borradas).
export function deleteCacheCategory(category: string): Promise<number> {
  return tryNative(() => ConfigBindings.DeleteCacheCategory(category), 0)
}

// Zona de archivos temporales que el usuario puede limpiar.
export interface TempCategory {
  // Clave de la zona (la usa el frontend al pedir su limpieza).
  key: string
  // Nombre visible de la zona.
  label: string
  // Qué contiene la zona.
  hint: string
  // Carpeta donde vive.
  path: string
  // Número de ficheros que hay.
  entries: number
  // Tamaño en bytes.
  bytes: number
}

// Foto de los archivos temporales del launcher.
export interface TempInfo {
  // Carpeta de trabajo del launcher.
  root: string
  // Zonas que se pueden limpiar.
  categories: TempCategory[]
  // Número de ficheros en total.
  totalEntries: number
  // Tamaño total en bytes.
  totalBytes: number
}

// Resultado de una limpieza de archivos temporales.
export interface TempCleanupResult {
  // Ficheros eliminados.
  deleted: number
  // Espacio liberado en bytes.
  bytes: number
  // Ficheros que se conservaron (los que estaban en uso).
  kept: number
}

// Foto de los archivos temporales (nulo sin backend).
export async function getTempInfo(): Promise<TempInfo | null> {
  return tryNative(async () => {
    const info = await ConfigBindings.GetTempInfo()
    return {
      root: info?.root ?? '',
      categories: (info?.categories ?? []).map((category) => ({
        key: category.key,
        label: category.label,
        hint: category.hint,
        path: category.path,
        entries: category.entries ?? 0,
        bytes: category.bytes ?? 0,
      })),
      totalEntries: info?.totalEntries ?? 0,
      totalBytes: info?.totalBytes ?? 0,
    }
  }, null)
}

// Limpia una zona de archivos temporales (nulo sin backend).
export function clearTempCategory(key: string): Promise<TempCleanupResult | null> {
  return tryNative(async () => {
    const result = await ConfigBindings.ClearTempCategory(key)
    return {
      deleted: result?.deleted ?? 0,
      bytes: result?.bytes ?? 0,
      kept: result?.kept ?? 0,
    }
  }, null)
}

// Limpia todas las zonas de archivos temporales (nulo sin backend).
export function clearAllTemp(): Promise<TempCleanupResult | null> {
  return tryNative(async () => {
    const result = await ConfigBindings.ClearAllTemp()
    return {
      deleted: result?.deleted ?? 0,
      bytes: result?.bytes ?? 0,
      kept: result?.kept ?? 0,
    }
  }, null)
}

// Ajustes del panel de registros (viven en launcher_config.json).
// El autoscroll y las líneas del launcher NO están aquí: son preferencias
// de la sesión del panel y arrancan siempre encendidas.
export interface GameLogsSettings {
  maxLines: number
  openOnCrash: boolean
  // Días que se conservan los registros (0 = sin límite).
  keepDays: number
  // Tope total de la carpeta de registros en MB (0 = sin límite).
  maxSizeMB: number
}

// Ajustes de los registros con los valores por defecto (de fábrica no se
// borra nada solo: el usuario elige los topes en Almacenamiento).
export const defaultGameLogsSettings: GameLogsSettings = {
  maxLines: 2000,
  openOnCrash: false,
  keepDays: 0,
  maxSizeMB: 0,
}

// Lee los ajustes del panel de registros (nulo sin backend).
export async function getGameLogsSettings(): Promise<GameLogsSettings | null> {
  const config = await getConfig()
  const raw = config?.gameLogs
  if (raw === undefined || raw === null) {
    return null
  }
  return {
    maxLines: raw.maxLines ?? defaultGameLogsSettings.maxLines,
    openOnCrash: raw.openOnCrash ?? defaultGameLogsSettings.openOnCrash,
    keepDays: raw.keepDays ?? defaultGameLogsSettings.keepDays,
    maxSizeMB: raw.maxSizeMB ?? defaultGameLogsSettings.maxSizeMB,
  }
}

// Guarda los ajustes del panel de registros (false sin backend).
export function setGameLogsSettings(patch: Partial<GameLogsSettings>): Promise<boolean> {
  return tryNative(
    async () => {
      const current = (await getGameLogsSettings()) ?? defaultGameLogsSettings
      const next = { ...current, ...patch }
      await ConfigBindings.SetGameLogsConfig({
        maxLines: next.maxLines,
        openOnCrash: next.openOnCrash,
        keepDays: next.keepDays,
        maxSizeMB: next.maxSizeMB,
      })
      return true
    },
    false,
  )
}
