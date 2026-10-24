// Puente de noticias de Mojang (backend Go con caché y caducidad).
// Intenta los bindings de Wails (SystemService: GetFeaturedMojangNews y
// compañía) y devuelve nulo si no hay backend o los bindings aún no existen:
// el widget hace entonces fetch directo al feed oficial.
// Todo acceso a @wailsjs vive aquí; el resto importa desde el barrel.
import type { JavaPatchEntry, MojangNewsEntry } from '@/Widgets/Types'
// La llamada por nombre vive en System.ts (import estático del módulo de
// bindings): aquí no se replica, para no volver a tener dos copias que se
// desincronicen.
import { callSystemBinding, hasSystemBinding } from './System'

// Destacada tal como la sirve el backend (ver internal/System/News).
export interface BackendFeaturedNews {
  entry: MojangNewsEntry
  fromCache: boolean
  fetchedAt: string
  expiresAt: string
}

// Feed completo tal como lo sirve el backend (GetMojangNews).
export interface BackendMojangNews {
  entries: MojangNewsEntry[]
  total: number
  fromCache: boolean
  fetchedAt: string
  expiresAt: string
}

// Llama un binding por nombre sin romper el type-check aunque los bindings
// generados aún no traigan la función nueva (devuelve nulo en ese caso).
// Es la misma función de System.ts (import estático del módulo de bindings),
// no una copia: así no hay dos versiones que se desincronicen.
function callBinding<T>(name: string, ...args: unknown[]): Promise<T | null> {
  return callSystemBinding<T>(name, ...args)
}

// Pide la primera noticia al backend (caché en cache/mojang con caducidad).
// Nulo = sin backend: el widget usa fetch directo.
export async function getFeaturedMojangNews(force: boolean): Promise<BackendFeaturedNews | null> {
  const payload = await callBinding<{
    entry?: MojangNewsEntry | null
    fromCache?: boolean
    fetchedAt?: string
    expiresAt?: string
  }>('GetFeaturedMojangNews', force)
  if (payload?.entry === undefined || payload.entry === null) {
    return null
  }
  return {
    entry: payload.entry,
    fromCache: payload.fromCache ?? false,
    fetchedAt: payload.fetchedAt ?? '',
    expiresAt: payload.expiresAt ?? '',
  }
}

// Pide el feed completo al backend (para el panel de noticias).
// Nulo = sin backend: el panel usa fetch directo.
export async function getMojangNews(force: boolean): Promise<BackendMojangNews | null> {
  const payload = await callBinding<{
    entries?: MojangNewsEntry[] | null
    total?: number
    fromCache?: boolean
    fetchedAt?: string
    expiresAt?: string
  }>('GetMojangNews', force)
  if (payload?.entries === undefined || payload.entries === null) {
    return null
  }
  return {
    entries: payload.entries,
    total: payload.total ?? payload.entries.length,
    fromCache: payload.fromCache ?? false,
    fetchedAt: payload.fetchedAt ?? '',
    expiresAt: payload.expiresAt ?? '',
  }
}

// Feed de parches tal como lo sirve el backend (GetJavaPatchNotes).
export interface BackendJavaPatch {
  entries: JavaPatchEntry[]
  total: number
  fromCache: boolean
  fetchedAt: string
  expiresAt: string
}
// Lee una imagen cacheada del backend (ruta "cache/mojang/images/...") y la
// devuelve como data URL para <img>. Nulo = sin backend o ilegible (el widget
// usa entonces la imagen remota de Mojang).
export async function readMojangImageAsDataUrl(relPath: string): Promise<string | null> {
  if (relPath.trim() === '') {
    return null
  }
  if (!hasSystemBinding('ReadLocalFile')) {
    return null
  }
  const payload = await callBinding<string | null>('ReadLocalFile', relPath)
  if (payload === null || payload === '' || payload === undefined) {
    return null
  }
  if (payload.startsWith('data:')) {
    return payload
  }
  const ext = relPath.split('.').pop()?.toLowerCase() ?? 'jpg'
  const mime =
    ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : ext === 'gif' ? 'image/gif' : 'image/jpeg'
  return `data:${mime};base64,${payload}`
}

// Pide las notas de parche de Java al backend (para el panel de noticias).
// Nulo = sin backend: el panel usa fetch directo.
export async function getJavaPatchNotes(force: boolean): Promise<BackendJavaPatch | null> {
  const payload = await callBinding<{
    entries?: JavaPatchEntry[] | null
    total?: number
    fromCache?: boolean
    fetchedAt?: string
    expiresAt?: string
  }>('GetJavaPatchNotes', force)
  if (payload?.entries === undefined || payload.entries === null) {
    return null
  }
  return {
    entries: payload.entries,
    total: payload.total ?? payload.entries.length,
    fromCache: payload.fromCache ?? false,
    fetchedAt: payload.fetchedAt ?? '',
    expiresAt: payload.expiresAt ?? '',
  }
}

// Refresca la caché de ambos feeds en segundo plano (respeta force).
export async function refreshMojangCache(force: boolean): Promise<void> {
  await callBinding('RefreshMojangCache', force)
}
