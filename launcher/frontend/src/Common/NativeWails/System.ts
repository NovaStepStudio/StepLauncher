// Puente del sistema con el backend Go (lectura de archivos locales).
// La lectura de archivos vive aquí para que el fondo personalizado y las
// capturas resuelvan sus rutas relativas a data URL. El resto importa desde
// el barrel. Sin backend (navegador) devuelve nulo sin romper la UI.
// Todo acceso a @wailsjs vive aquí; el resto importa desde el barrel.
import { ReadLocalFile as ReadBackendFile } from '@wailsjs/internal/App/Services/systemservice'
import * as SystemBindings from '@wailsjs/internal/App/Services/systemservice'
import { tryNative } from './Calls'

// Llama un binding por nombre sin romper el type-check aunque los bindings
// generados aún no traigan la función nueva (devuelve nulo en ese caso).
//
// El módulo entra por el import estático de arriba (SystemBindings), NO por un
// import dinámico con `@vite-ignore`: ese comentario hacía que Vite no
// reescribiera el alias `@wailsjs`, así que en el build quedaba la ruta
// literal ("@wailsjs/internal/App/Services/systemservice"), que el navegador no
// resuelve. El import fallaba siempre, caía al `catch` y TODAS estas llamadas
// devolvían `null` en silencio: `GetFirstLaunch` (la bienvenida no salía nunca),
// `IsNewsEnabled`, `GetStartWithSystem`, `OpenExternalLink`… La tolerancia a
// "binding ausente" se conserva igual: se sigue buscando por nombre y, si no
// está, se devuelve `null`.
export async function callSystemBinding<T>(name: string, ...args: unknown[]): Promise<T | null> {
  try {
    const mod = SystemBindings as unknown as Record<string, unknown>
    const fn = mod[name]
    if (typeof fn !== 'function') {
      return null
    }
    return await (fn as (...callArgs: unknown[]) => Promise<T>)(...args)
  } catch {
    return null
  }
}

// Dice si el binding existe en los bindings generados (para poder distinguir
// "no hay binding" de "el binding se llamó y no devolvió nada").
export function hasSystemBinding(name: string): boolean {
  const mod = SystemBindings as unknown as Record<string, unknown>
  return typeof mod[name] === 'function'
}

// Dice si las noticias de Minecraft están activadas (nulo = sin backend).
export async function IsNewsEnabled(): Promise<boolean | null> {
  return callSystemBinding<boolean>('IsNewsEnabled')
}

// --- Noticias locales del launcher (carpeta News/ embebida en el binario) ---

// Texto de un archivo de News/ (index.json, news.json, changelogs .html/.md).
// Nulo = sin backend o inexistente. En el navegador de desarrollo la sirve
// vite en /news-local/ y esta llamada devuelve nulo a propósito.
export async function readLocalNewsText(rel: string): Promise<string | null> {
  return callSystemBinding<string>('ReadLocalNewsText', rel)
}

// Banner de versión como data URI (nulo = sin backend o inexistente).
export async function readLocalNewsImage(rel: string): Promise<string | null> {
  return callSystemBinding<string>('ReadLocalNewsImage', rel)
}

// Persiste el interruptor de noticias (sin backend no hace nada).
export async function SetNewsEnabled(value: boolean): Promise<void> {
  await callSystemBinding('SetNewsEnabled', value)
}

// Dice si hay internet ahora mismo (nulo = sin backend o sin el binding
// todavía: el frontend asume que sí hasta la primera respuesta, para no
// encender los badges de sin conexión al arrancar).
export async function IsOnline(): Promise<boolean | null> {
  return callSystemBinding<boolean>('IsOnline')
}

// Dice si el launcher arranca con el sistema (nulo = sin backend).
export async function GetStartWithSystem(): Promise<boolean | null> {
  return callSystemBinding<boolean>('GetStartWithSystem')
}

// --- Primer inicio (la pantalla de bienvenida) ---

// Dice si el launcher se está abriendo por primera vez (nulo = sin backend:
// quien llama asume que no, para no dejar al usuario atrapado en el
// onboarding si el binding aún no existe o falló la llamada).
export async function getFirstLaunch(): Promise<boolean | null> {
  return callSystemBinding<boolean>('GetFirstLaunch')
}

// Marca el primer inicio como cerrado: la bienvenida no vuelve a salir.
// Sin backend no hace nada (queda solo en memoria esta sesión).
export async function setFirstLaunchDone(): Promise<void> {
  await callSystemBinding('SetFirstLaunchDone')
}

// Persiste el arranque con el sistema (sin backend no hace nada).
export async function SetStartWithSystem(value: boolean): Promise<void> {
  await callSystemBinding('SetStartWithSystem', value)
}

// Dice si el launcher abre a pantalla completa (nulo = sin backend).
export async function GetLauncherFullscreen(): Promise<boolean | null> {
  return tryNative(() => SystemBindings.GetLauncherFullscreen(), null)
}

// Persiste la pantalla completa y la aplica en vivo (sin backend no hace nada).
export async function SetLauncherFullscreen(value: boolean): Promise<void> {
  await tryNative(() => SystemBindings.SetLauncherFullscreen(value), undefined)
}

// Modo de almacenamiento del launcher (normal/minecraft/portable/custom).
// El backend lo guarda en el bootstrap: se aplica al reiniciar.
export async function getDirectoryMode(): Promise<string | null> {
  const info = await tryNative(() => SystemBindings.GetDirectorySettings(), null)
  return info?.mode ?? null
}

// Cambia el directorio de trabajo del launcher. Devuelve el motivo del
// fallo (o null si se guardó bien). Requiere reiniciar para aplicarse.
export async function setDirectoryMode(mode: string, customPath: string): Promise<string | null> {
  try {
    await SystemBindings.SetDirectoryMode(mode, customPath)
    return null
  } catch (error) {
    if (error instanceof Error && error.message.trim() !== '') {
      return error.message
    }
    return 'No se pudo cambiar la carpeta del launcher.'
  }
}

// Información del launcher (nombre, versión, autor) expuesta por el backend.
// Sin backend devuelve nulo para que la UI use sus valores por defecto.
export interface LauncherVersionInfoView {
  currentVersion: string
  appName: string
  appAuthor: string
  updaterState: string
  updaterVersion: string
}

export async function getLauncherVersionInfo(): Promise<LauncherVersionInfoView | null> {
  const raw = await callSystemBinding<Record<string, unknown>>('GetLauncherVersionInfo')
  if (raw === null || typeof raw !== 'object') {
    return null
  }
  return {
    currentVersion: String(raw['currentVersion'] ?? raw['CurrentVersion'] ?? '2.7.0'),
    appName: String(raw['appName'] ?? raw['AppName'] ?? 'StepLauncher'),
    appAuthor: String(raw['appAuthor'] ?? raw['AppAuthor'] ?? 'NovaStepStudio'),
    updaterState: String(raw['updaterState'] ?? raw['UpdaterState'] ?? ''),
    updaterVersion: String(raw['updaterVersion'] ?? raw['UpdaterVersion'] ?? ''),
  }
}

// Abre una URL en el navegador por defecto del usuario (nunca dentro de
// Wails). Sin backend (navegador de desarrollo) usa pestaña nueva.
export async function openExternalLink(url: string): Promise<void> {
  const trimmed = url.trim()
  if (trimmed === '') {
    return
  }
  // Se llama por nombre (y no como SystemBindings.OpenExternalLink) porque hay
  // que distinguir "no hay binding" de "abrió bien": el binding devuelve void,
  // así que por su valor de retorno no se puede saber. Sin binding (navegador
  // de desarrollo) se abre una pestaña nueva.
  if (hasSystemBinding('OpenExternalLink')) {
    await callSystemBinding('OpenExternalLink', trimmed)
    return
  }
  if (typeof window !== 'undefined') {
    window.open(trimmed, '_blank', 'noopener')
  }
}

export function PickDirectory(): Promise<string | null> {
  return callSystemBinding<string>('PickDirectory')
}
export function ReadLocalFile(rel: string): Promise<string | null> {
  const clean = rel.trim()
  if (clean === '') {
    return Promise.resolve(null)
  }
  return tryNative(() => ReadBackendFile(clean), null)
}
export function EngineConfig(): Promise<null> {
  return callSystemBinding('EngineConfig')
}
export function UpdateEngineConfig(...args: unknown[]): Promise<void> {
  return callSystemBinding('UpdateEngineConfig', ...args).then(() => undefined)
}