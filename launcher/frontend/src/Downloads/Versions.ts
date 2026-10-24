// Catálogo oficial de versiones (manifiesto de Mojang + metas de modloaders).
// Sustituye las listas fijas: la interfaz ya pinta versiones reales sin
// tocar el sistema de descarga (sigue simulado). Todo vive en memoria
// (sin backend no hay caché durable). Cada fuente falla por separado y cae
// a su respaldo fijo para que el panel siempre muestre algo.
// Las URLs son las mismas del backend Go (internal/Game/Modloader/Provider
// y Game/Launcher.go): cuando se cablee el backend de verdad, este módulo
// se sustituye por los bindings (@wailsjs) sin tocar las plantillas.
// Identificadores en inglés; comentarios y textos en español.
import type { DownloadVersion } from './Types'

// Manifiesto oficial de Mojang (todas las versiones de Minecraft).
const MOJANG_MANIFEST_URL = 'https://piston-meta.mojang.com/mc/game/version_manifest_v2.json'
// Metas de modloaders (versiones del loader para un Minecraft concreto).
const FABRIC_META_BASE = 'https://meta.fabricmc.net/v2'
const LEGACYFABRIC_META_BASE = 'https://meta.legacyfabric.net/v2'
const QUILT_META_BASE = 'https://meta.quiltmc.org/v3'
// Forge publica un JSON global (clave = Minecraft, valor = loaders).
const FORGE_METADATA_URL = 'https://files.minecraftforge.net/net/minecraftforge/forge/maven-metadata.json'
// NeoForge publica un XML global de maven (se filtra por Minecraft).
const NEOFORGE_METADATA_URL =
  'https://maven.neoforged.net/releases/net/neoforged/neoforge/maven-metadata.xml'

// Esperas máximas por petición (sin red el panel no se queda colgado).
// El maven de Forge es gigantesco y necesita margen de sobra: un timeout
// corto lo aborta a medias y el navegador solo dice "failed to fetch".
const MANIFEST_TIMEOUT_MS = 30000
const META_TIMEOUT_MS = 30000
const FORGE_TIMEOUT_MS = 120000
const NEOFORGE_TIMEOUT_MS = 90000

// Estado de una fuente del catálogo.
export type CatalogStatus = 'idle' | 'loading' | 'ready' | 'error'

// Versiones fijas de respaldo (las que pintaba el panel antes, por si no hay red).
export const FALLBACK_VERSIONS: DownloadVersion[] = [
  { id: '1.21.5', type: 'release', url: '', time: '2025-11-25', installed: false },
  { id: '1.21.4', type: 'release', url: '', time: '2024-12-03', installed: false },
  { id: '1.21.1', type: 'release', url: '', time: '2024-08-08', installed: false },
  { id: '1.20.4', type: 'release', url: '', time: '2023-12-07', installed: false },
  { id: '1.19.4', type: 'release', url: '', time: '2023-03-14', installed: false },
  { id: '1.16.5', type: 'release', url: '', time: '2021-01-15', installed: false },
  { id: '1.12.2', type: 'release', url: '', time: '2017-09-18', installed: false },
  { id: '1.8.9', type: 'release', url: '', time: '2015-12-09', installed: false },
  { id: '25w07a', type: 'snapshot', url: '', time: '2025-02-12', installed: false },
  { id: '24w14a', type: 'snapshot', url: '', time: '2024-04-03', installed: false },
  { id: '23w35a', type: 'snapshot', url: '', time: '2023-08-30', installed: false },
  { id: 'b1.7.3', type: 'old_beta', url: '', time: '2011-07-08', installed: false },
  { id: 'a1.2.6', type: 'old_alpha', url: '', time: '2011-06-03', installed: false },
]

// Versiones fijas de modloaders por si su meta no responde.
export const FALLBACK_LOADER_VERSIONS: Record<string, string[]> = {
  forge: ['47.2.0', '47.1.3', '46.0.14'],
  fabric: ['0.16.9', '0.15.11', '0.14.24'],
  neoforge: ['21.1.209', '21.1.172', '20.6.119'],
  quilt: ['0.26.0', '0.25.0', '0.24.0'],
  legacyfabric: ['0.15.0', '0.14.0'],
}

// Petición con tiempo límite (el error lo decide quien llama).
async function fetchWithTimeout(url: string, timeoutMs: number): Promise<Response> {
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), timeoutMs)
  try {
    const response = await fetch(url, { signal: controller.signal })
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`)
    }
    return response
  } finally {
    window.clearTimeout(timer)
  }
}

// Fecha corta (YYYY-MM-DD) desde un ISO del manifiesto.
function shortDate(iso: string): string {
  return iso.slice(0, 10)
}

// Manifiesto oficial de Mojang → versiones del explorador.
// Sin backend no se sabe qué hay instalado: installed siempre false.
export async function loadManifestVersions(): Promise<DownloadVersion[]> {
  const response = await fetchWithTimeout(MOJANG_MANIFEST_URL, MANIFEST_TIMEOUT_MS)
  const data = (await response.json()) as {
    versions: { id: string; type: string; url: string; releaseTime: string }[]
  }
  return data.versions.map((entry) => ({
    id: entry.id,
    type: entry.type,
    url: entry.url,
    time: shortDate(entry.releaseTime),
    installed: false,
  }))
}

// Metas estilo Fabric (Fabric, LegacyFabric y Quilt comparten forma:
// la misma que lee el backend en AbstractFabricProvider).
async function loadMetaLoaderVersions(base: string, mcVersion: string): Promise<string[]> {
  const response = await fetchWithTimeout(
    `${base}/versions/loader/${encodeURIComponent(mcVersion)}`,
    META_TIMEOUT_MS,
  )
  const data = (await response.json()) as { loader: { version: string } }[]
  return data.map((entry) => entry.loader.version)
}

// Forge publica un JSON global (se cachea entero y se filtra por Minecraft).
let forgeMetaCache: Record<string, string[]> | null = null

async function loadForgeVersions(mcVersion: string): Promise<string[]> {
  if (forgeMetaCache === null) {
    const response = await fetchWithTimeout(FORGE_METADATA_URL, FORGE_TIMEOUT_MS)
    forgeMetaCache = (await response.json()) as Record<string, string[]>
  }
  return forgeMetaCache[mcVersion] ?? []
}

// NeoForge X.Y.Z.BUILD → Minecraft (puerto del resolver Go
// NeoForgeVersionToMcVersion: 26.2.0.57 → "26.2", 21.1.209 → "1.21.1").
export function neoForgeMcVersion(neoVersion: string): string {
  const parts = neoVersion.split('.')
  if (parts.length < 2 || !/^\d+$/.test(parts[0] ?? '')) {
    return ''
  }
  // Serie nueva (X.Y.Z.BUILD): la MC ya no lleva el prefijo "1.".
  if (parts.length >= 4) {
    let mc = `${parts[0]}.${parts[1]}`
    if (parts[2] !== '0') {
      mc += `.${parts[2]}`
    }
    return mc
  }
  // Serie antigua (X.Y.BUILD): 21.1.234 → "1.21.1".
  let mc = `1.${parts[0]}`
  if (parts[1] !== '0') {
    mc += `.${parts[1]}`
  }
  return mc
}

// NeoForge publica un XML global de maven (se cachea y filtra por Minecraft).
let neoForgeXmlCache: string | null = null

async function loadNeoForgeVersions(mcVersion: string): Promise<string[]> {
  if (neoForgeXmlCache === null) {
    const response = await fetchWithTimeout(NEOFORGE_METADATA_URL, NEOFORGE_TIMEOUT_MS)
    neoForgeXmlCache = await response.text()
  }
  const doc = new DOMParser().parseFromString(neoForgeXmlCache, 'application/xml')
  const found: string[] = []
  doc.querySelectorAll('versioning > versions > version').forEach((node) => {
    const version = node.textContent?.trim() ?? ''
    if (version !== '' && neoForgeMcVersion(version) === mcVersion) {
      found.push(version)
    }
  })
  return found
}

// Ficha de una versión de Minecraft (desde su JSON oficial).
export interface VersionDetail {
  // Java que pide (p. ej. "Java 21 · java-runtime-gamma", vacío si no dice).
  java: string
}

// Ficha de una versión (su JSON trae el javaVersion oficial).
const versionDetailCache = new Map<string, VersionDetail>()

export async function loadVersionDetail(versionUrl: string): Promise<VersionDetail> {
  const cached = versionDetailCache.get(versionUrl)
  if (cached !== undefined) {
    return cached
  }
  const response = await fetchWithTimeout(versionUrl, META_TIMEOUT_MS)
  const data = (await response.json()) as {
    javaVersion?: { component?: string; majorVersion?: number }
  }
  const major = data.javaVersion?.majorVersion ?? 0
  const component = data.javaVersion?.component?.trim() ?? ''
  const detail: VersionDetail =
    major > 0 ? { java: component !== '' ? `Java ${major} · ${component}` : `Java ${major}` } : { java: '' }
  versionDetailCache.set(versionUrl, detail)
  return detail
}

// Versiones oficiales de un modloader para un Minecraft (vacío = sin soporte).
export async function loadLoaderVersions(loaderId: string, mcVersion: string): Promise<string[]> {
  switch (loaderId) {
    case 'fabric':
      return loadMetaLoaderVersions(FABRIC_META_BASE, mcVersion)
    case 'legacyfabric':
      return loadMetaLoaderVersions(LEGACYFABRIC_META_BASE, mcVersion)
    case 'quilt':
      return loadMetaLoaderVersions(QUILT_META_BASE, mcVersion)
    case 'forge':
      return loadForgeVersions(mcVersion)
    case 'neoforge':
      return loadNeoForgeVersions(mcVersion)
    default:
      return []
  }
}
