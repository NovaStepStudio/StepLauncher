// Declaraciones del puente Mojang (los bindings generados son .js sin tipos).
// Solo las funciones que usa el widget de noticias, para no acoplar el resto.
// NOTA: los bindings ya son .ts con tipos y este archivo les hace sombra
// (oculta el resto del módulo al type-check): lo ideal es borrarlo, pero
// eso requiere permiso explícito del owner (regla de no borrado).
declare module '@wailsjs/internal/App/Services/systemservice' {
  export function GetFeaturedMojangNews(force: boolean): Promise<unknown>
  export function GetMojangNews(force: boolean): Promise<unknown>
  export function GetJavaPatchNotes(force: boolean): Promise<unknown>
  export function RefreshMojangCache(force: boolean): Promise<unknown>
  export function ReadLocalFile(rel: string): Promise<string | null>
  export function GetLauncherFullscreen(): Promise<boolean>
  export function SetLauncherFullscreen(v: boolean): Promise<void>
  // Directorio de trabajo del launcher (Ajustes > Almacenamiento).
  export interface DirectorySettings {
    mode: string
    customPath: string
    configured: boolean
    workDir: string
    normalDir: string
    minecraftDir: string
    minecraftExists: boolean
    portableDir: string
    canPickFolder: boolean
    platform: string
  }
  export function GetDirectorySettings(): Promise<DirectorySettings>
  export function SetDirectoryMode(mode: string, customPath: string): Promise<void>
  export function MigrateDirectory(mode: string, customPath: string): Promise<void>
}
